package com.ssafy.loom.tryon;

import com.ssafy.loom.global.security.JwtProvider;
import com.ssafy.loom.tryon.TryOnUsageLimiter.Admission;
import com.ssafy.loom.user.repository.UserRepository;
import jakarta.annotation.PreDestroy;
import java.net.URI;
import java.net.URLEncoder;
import java.net.http.HttpClient;
import java.net.http.WebSocket;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.util.concurrent.ArrayBlockingQueue;
import java.util.concurrent.CompletableFuture;
import java.util.concurrent.CompletionStage;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.ScheduledExecutorService;
import java.util.concurrent.ScheduledFuture;
import java.util.concurrent.ThreadPoolExecutor;
import java.util.concurrent.TimeUnit;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;
import org.springframework.web.socket.CloseStatus;
import org.springframework.web.socket.TextMessage;
import org.springframework.web.socket.WebSocketSession;
import org.springframework.web.socket.handler.TextWebSocketHandler;
import tools.jackson.databind.ObjectMapper;

/** Proxies control messages only. Media is exchanged directly between browser and Decart. */
@Component
public class TryOnSignalHandler extends TextWebSocketHandler {
    private static final int MAX_TEXT_BYTES = 14 * 1024 * 1024;

    /** 사용량 상한 종료 코드 (S15P31A104-130). FE 가 코드로 안내 문구를 고른다 */
    static final CloseStatus ALREADY_ACTIVE = new CloseStatus(4409, "TRYON_ALREADY_ACTIVE");

    static final CloseStatus DAILY_LIMIT = new CloseStatus(4429, "TRYON_DAILY_LIMIT");
    static final CloseStatus BUSY = new CloseStatus(4503, "TRYON_BUSY");

    private final JwtProvider jwt;
    private final UserRepository users;
    private final DecartTokenClient tokenClient;
    private final TryOnUsageLimiter limiter;
    private final boolean providerLimitVerified;
    private final ObjectMapper mapper = new ObjectMapper();
    private final HttpClient http;
    private final ScheduledExecutorService timer;
    private final ExecutorService tokenExecutor;
    private final URI wsEndpoint;
    private final Duration sessionDuration;
    private final ConcurrentHashMap<String, Session> sessions = new ConcurrentHashMap<>();

    @Autowired
    public TryOnSignalHandler(
            JwtProvider jwt,
            UserRepository users,
            DecartTokenClient tokenClient,
            TryOnUsageLimiter limiter,
            @Value("${loom.decart.session-limit-verified:false}") boolean providerLimitVerified,
            @Value("${loom.decart.ws-url:wss://api.decart.ai/v1/stream}") String wsUrl) {
        this(
                jwt,
                users,
                tokenClient,
                limiter,
                providerLimitVerified,
                HttpClient.newBuilder().connectTimeout(Duration.ofSeconds(5)).build(),
                Executors.newScheduledThreadPool(2),
                new ThreadPoolExecutor(4, 4, 0, TimeUnit.SECONDS, new ArrayBlockingQueue<>(64)),
                wsUrl,
                Duration.ofSeconds(120));
    }

    TryOnSignalHandler(
            JwtProvider jwt,
            UserRepository users,
            DecartTokenClient tokenClient,
            TryOnUsageLimiter limiter,
            boolean providerLimitVerified,
            HttpClient http,
            ScheduledExecutorService timer,
            ExecutorService tokenExecutor,
            String wsUrl,
            Duration sessionDuration) {
        this.jwt = jwt;
        this.users = users;
        this.tokenClient = tokenClient;
        this.limiter = limiter;
        this.providerLimitVerified = providerLimitVerified;
        this.http = http;
        this.timer = timer;
        this.tokenExecutor = tokenExecutor;
        this.wsEndpoint = validateWsUrl(wsUrl);
        this.sessionDuration = sessionDuration;
    }

    @Override
    public void afterConnectionEstablished(WebSocketSession socket) {
        socket.setTextMessageSizeLimit(MAX_TEXT_BYTES);
        Session state = new Session(socket);
        synchronized (state) {
            sessions.put(socket.getId(), state);
            state.deadline =
                    timer.schedule(
                            () -> state.close(CloseStatus.POLICY_VIOLATION), 5, TimeUnit.SECONDS);
        }
    }

    @Override
    protected void handleTextMessage(WebSocketSession socket, TextMessage message) {
        Session state = sessions.get(socket.getId());
        if (state == null) return;
        synchronized (state) {
            if (state.closed) return;
            if (!state.authenticated) {
                authenticate(state, message.getPayload());
            } else if (state.upstream == null) {
                state.close(CloseStatus.POLICY_VIOLATION);
            } else {
                state.upstream
                        .sendText(message.getPayload(), true)
                        .exceptionally(
                                error -> {
                                    state.close(CloseStatus.SERVER_ERROR);
                                    return null;
                                });
            }
        }
    }

    private void authenticate(Session state, String text) {
        try {
            var json = mapper.readTree(text);
            if (!"authenticate".equals(json.path("type").stringValue(null))
                    || !json.path("token").isString()) {
                state.close(CloseStatus.POLICY_VIOLATION);
                return;
            }
            var principal = jwt.parse(json.path("token").stringValue()).orElse(null);
            if (principal == null
                    || users.findByIdAndDeletedAtIsNull(principal.userId())
                            .filter(user -> user.isOnboardingCompleted())
                            .isEmpty()
                    || !providerLimitVerified) {
                state.close(CloseStatus.POLICY_VIOLATION);
                return;
            }
            if (!admit(state, principal.userId())) return;
            state.authenticated = true;
            state.deadline.cancel(false);
            state.deadline =
                    timer.schedule(
                            () -> state.close(CloseStatus.NORMAL),
                            sessionDuration.toMillis(),
                            TimeUnit.MILLISECONDS);
            CompletableFuture.supplyAsync(
                            () -> {
                                synchronized (state) {
                                    if (state.closed) return null;
                                }
                                return tokenClient.issue();
                            },
                            tokenExecutor)
                    .whenComplete(
                            (token, error) -> {
                                synchronized (state) {
                                    if (state.closed) return;
                                    if (error != null || token == null || token.expiresIn() <= 0) {
                                        state.close(CloseStatus.SERVER_ERROR);
                                        return;
                                    }
                                    try {
                                        limiter.countIssued(state.userId);
                                    } catch (RuntimeException e) {
                                        state.close(CloseStatus.SERVER_ERROR);
                                        return;
                                    }
                                    connectUpstream(state, token.token());
                                }
                            });
        } catch (RuntimeException e) {
            state.close(CloseStatus.POLICY_VIOLATION);
        }
    }

    /** 사용량 상한 검사. Redis 가 안 되면 과금 보호를 위해 막는다 (1011) */
    private boolean admit(Session state, Integer userId) {
        Admission admission;
        try {
            admission = limiter.admit(userId, state.downstream.getId());
        } catch (RuntimeException e) {
            state.close(CloseStatus.SERVER_ERROR);
            return false;
        }
        switch (admission) {
            case OK -> {
                state.userId = userId;
                return true;
            }
            case ALREADY_ACTIVE -> state.close(ALREADY_ACTIVE);
            case DAILY_LIMIT -> state.close(DAILY_LIMIT);
            case BUSY -> state.close(BUSY);
        }
        return false;
    }

    private void connectUpstream(Session state, String token) {
        try {
            String encoded = URLEncoder.encode(token, StandardCharsets.UTF_8);
            URI uri = URI.create(wsEndpoint + "?model=lucy-vton-latest&api_key=" + encoded);
            http.newWebSocketBuilder()
                    .connectTimeout(Duration.ofSeconds(5))
                    .buildAsync(uri, new UpstreamListener(state))
                    .whenComplete(
                            (ws, error) -> {
                                synchronized (state) {
                                    if (error != null) {
                                        state.close(CloseStatus.SERVER_ERROR);
                                        return;
                                    }
                                    if (state.closed) {
                                        ws.abort();
                                        return;
                                    }
                                    state.upstream = ws;
                                    state.send("{\"type\":\"ready\"}");
                                }
                            });
        } catch (RuntimeException e) {
            state.close(CloseStatus.SERVER_ERROR);
        }
    }

    @Override
    public void afterConnectionClosed(WebSocketSession socket, CloseStatus status) {
        Session state = sessions.get(socket.getId());
        if (state != null) state.close(status);
    }

    @Override
    public void handleTransportError(WebSocketSession socket, Throwable error) {
        Session state = sessions.get(socket.getId());
        if (state != null) state.close(CloseStatus.SERVER_ERROR);
    }

    @PreDestroy
    public void shutdown() {
        sessions.values().forEach(state -> state.close(CloseStatus.GOING_AWAY));
        timer.shutdownNow();
        tokenExecutor.shutdownNow();
    }

    private static URI validateWsUrl(String value) {
        URI uri = URI.create(value);
        if (!("wss".equals(uri.getScheme())
                        || ("ws".equals(uri.getScheme())
                                && ("localhost".equalsIgnoreCase(uri.getHost())
                                        || "127.0.0.1".equals(uri.getHost())
                                        || "[::1]".equals(uri.getHost()))))
                || uri.getHost() == null
                || uri.getUserInfo() != null
                || uri.getRawQuery() != null
                || uri.getFragment() != null) {
            throw new IllegalArgumentException("Invalid Decart WebSocket URL");
        }
        return uri;
    }

    private final class Session {
        private final WebSocketSession downstream;
        private boolean authenticated;
        private boolean closed;

        /** 사용량 자리를 잡은 사용자. 닫힐 때 돌려준다 */
        private Integer userId;

        private WebSocket upstream;
        private ScheduledFuture<?> deadline;

        private Session(WebSocketSession downstream) {
            this.downstream = downstream;
        }

        synchronized void send(String message) {
            if (closed) return;
            try {
                downstream.sendMessage(new TextMessage(message));
            } catch (Exception e) {
                close(CloseStatus.SERVER_ERROR);
            }
        }

        synchronized void close(CloseStatus status) {
            if (closed) return;
            closed = true;
            sessions.remove(downstream.getId(), this);
            if (deadline != null) deadline.cancel(false);
            if (upstream != null) upstream.abort();
            if (userId != null) limiter.release(userId, downstream.getId());
            try {
                if (downstream.isOpen()) downstream.close(status);
            } catch (Exception ignored) {
            }
        }
    }

    private final class UpstreamListener implements WebSocket.Listener {
        private final Session state;
        private final StringBuilder fragments = new StringBuilder();

        private UpstreamListener(Session state) {
            this.state = state;
        }

        @Override
        public void onOpen(WebSocket ws) {
            ws.request(1);
        }

        @Override
        public CompletionStage<?> onText(WebSocket ws, CharSequence data, boolean last) {
            if (fragments.length() + data.length() > MAX_TEXT_BYTES) {
                state.close(CloseStatus.TOO_BIG_TO_PROCESS);
                return null;
            }
            fragments.append(data);
            if (last) {
                state.send(fragments.toString());
                fragments.setLength(0);
            }
            ws.request(1);
            return null;
        }

        @Override
        public CompletionStage<?> onClose(WebSocket ws, int code, String reason) {
            state.close(CloseStatus.NORMAL);
            return null;
        }

        @Override
        public void onError(WebSocket ws, Throwable error) {
            state.close(CloseStatus.SERVER_ERROR);
        }
    }
}
