package com.ssafy.loom.tryon;

import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;

import com.ssafy.loom.global.security.AuthUser;
import com.ssafy.loom.global.security.JwtProvider;
import com.ssafy.loom.user.entity.User;
import com.ssafy.loom.user.repository.UserRepository;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.WebSocket;
import java.time.Duration;
import java.util.Optional;
import java.util.concurrent.CompletableFuture;
import java.util.concurrent.Executors;
import org.junit.jupiter.api.Test;
import org.springframework.web.socket.CloseStatus;
import org.springframework.web.socket.TextMessage;
import org.springframework.web.socket.WebSocketSession;

class TryOnSignalHandlerTest {
    /** 기본은 상한에 걸리지 않는 limiter. 사용량 상한 테스트는 아래에서 결과를 바꾼다 */
    private final TryOnUsageLimiter limiter = mock(TryOnUsageLimiter.class);

    {
        when(limiter.admit(any(), any())).thenReturn(TryOnUsageLimiter.Admission.OK);
    }

    @Test
    void rejectsInsecureRemoteWebSocketEndpoint() {
        var timer = Executors.newScheduledThreadPool(1);
        var executor = Executors.newSingleThreadExecutor();
        try {
            assertThrows(
                    IllegalArgumentException.class,
                    () ->
                            new TryOnSignalHandler(
                                    mock(JwtProvider.class),
                                    mock(UserRepository.class),
                                    mock(DecartTokenClient.class),
                                    limiter,
                                    false,
                                    mock(HttpClient.class),
                                    timer,
                                    executor,
                                    "ws://example.com/v1/stream",
                                    Duration.ofSeconds(120)));
        } finally {
            timer.shutdownNow();
            executor.shutdownNow();
        }
    }

    @Test
    void closesBothSocketsAtDeadline() throws Exception {
        var jwt = mock(JwtProvider.class);
        var users = mock(UserRepository.class);
        var user = mock(User.class);
        var http = mock(HttpClient.class);
        var builder = mock(WebSocket.Builder.class);
        var upstream = mock(WebSocket.class);
        var downstream = mock(WebSocketSession.class);
        var tokenClient = mock(DecartTokenClient.class);
        when(tokenClient.issue())
                .thenReturn(new DecartTokenClient.TokenResponse("short-lived", 29));
        when(jwt.parse("valid")).thenReturn(Optional.of(new AuthUser(1, "USER")));
        when(users.findByIdAndDeletedAtIsNull(1)).thenReturn(Optional.of(user));
        when(user.isOnboardingCompleted()).thenReturn(true);
        when(downstream.getId()).thenReturn("session");
        when(downstream.isOpen()).thenReturn(true);
        when(http.newWebSocketBuilder()).thenReturn(builder);
        when(builder.connectTimeout(any())).thenReturn(builder);
        when(builder.buildAsync(any(), any()))
                .thenReturn(CompletableFuture.completedFuture(upstream));
        var handler =
                new TryOnSignalHandler(
                        jwt,
                        users,
                        tokenClient,
                        limiter,
                        true,
                        http,
                        Executors.newScheduledThreadPool(1),
                        Executors.newSingleThreadExecutor(),
                        "ws://127.0.0.1:1234/v1/stream",
                        Duration.ofMillis(100));
        try {
            handler.afterConnectionEstablished(downstream);
            handler.handleTextMessage(
                    downstream, new TextMessage("{\"type\":\"authenticate\",\"token\":\"valid\"}"));
            verify(downstream, timeout(1000)).close(CloseStatus.NORMAL);
            verify(upstream, timeout(1000)).abort();
        } finally {
            handler.shutdown();
        }
    }

    @Test
    void unauthenticatedSocketNeverConnectsToProvider() throws Exception {
        var jwt = mock(JwtProvider.class);
        var users = mock(UserRepository.class);
        var http = mock(HttpClient.class);
        var socket = mock(WebSocketSession.class);
        var tokenClient = mock(DecartTokenClient.class);
        when(socket.getId()).thenReturn("bad");
        when(socket.isOpen()).thenReturn(true);
        when(jwt.parse("bad")).thenReturn(Optional.empty());
        var handler =
                new TryOnSignalHandler(
                        jwt,
                        users,
                        tokenClient,
                        limiter,
                        true,
                        http,
                        Executors.newScheduledThreadPool(1),
                        Executors.newSingleThreadExecutor(),
                        "ws://127.0.0.1:1234/v1/stream",
                        Duration.ofSeconds(120));
        try {
            handler.afterConnectionEstablished(socket);
            handler.handleTextMessage(
                    socket, new TextMessage("{\"type\":\"authenticate\",\"token\":\"bad\"}"));
            verify(socket).close(CloseStatus.POLICY_VIOLATION);
            verifyNoInteractions(http, users, tokenClient);
        } finally {
            handler.shutdown();
        }
    }

    @Test
    void lateUpstreamConnectionIsAbortedAfterClientDisconnect() {
        var jwt = mock(JwtProvider.class);
        var users = mock(UserRepository.class);
        var user = mock(User.class);
        var http = mock(HttpClient.class);
        var builder = mock(WebSocket.Builder.class);
        var upstream = mock(WebSocket.class);
        var socket = mock(WebSocketSession.class);
        var future = new CompletableFuture<WebSocket>();
        var tokenClient = mock(DecartTokenClient.class);
        when(tokenClient.issue())
                .thenReturn(new DecartTokenClient.TokenResponse("short-lived", 29));
        when(jwt.parse("valid")).thenReturn(Optional.of(new AuthUser(1, "USER")));
        when(users.findByIdAndDeletedAtIsNull(1)).thenReturn(Optional.of(user));
        when(user.isOnboardingCompleted()).thenReturn(true);
        when(socket.getId()).thenReturn("late");
        when(http.newWebSocketBuilder()).thenReturn(builder);
        when(builder.connectTimeout(any())).thenReturn(builder);
        when(builder.buildAsync(any(), any())).thenReturn(future);
        var handler =
                new TryOnSignalHandler(
                        jwt,
                        users,
                        tokenClient,
                        limiter,
                        true,
                        http,
                        Executors.newScheduledThreadPool(1),
                        Executors.newSingleThreadExecutor(),
                        "ws://127.0.0.1:1234/v1/stream",
                        Duration.ofSeconds(120));
        try {
            handler.afterConnectionEstablished(socket);
            handler.handleTextMessage(
                    socket, new TextMessage("{\"type\":\"authenticate\",\"token\":\"valid\"}"));
            verify(builder, timeout(1000))
                    .buildAsync(
                            argThat(
                                    uri ->
                                            uri.toString()
                                                    .equals(
                                                            "ws://127.0.0.1:1234/v1/stream?model=lucy-vton-latest&api_key=short-lived")),
                            any());
            handler.afterConnectionClosed(socket, CloseStatus.NORMAL);
            future.complete(upstream);
            verify(upstream).abort();
        } finally {
            handler.shutdown();
        }
    }

    @Test
    void rejectsMessagesSentBeforeReady() throws Exception {
        var jwt = mock(JwtProvider.class);
        var users = mock(UserRepository.class);
        var user = mock(User.class);
        var http = mock(HttpClient.class);
        var builder = mock(WebSocket.Builder.class);
        var tokenClient = mock(DecartTokenClient.class);
        var socket = mock(WebSocketSession.class);
        var pending = new CompletableFuture<WebSocket>();
        when(tokenClient.issue())
                .thenReturn(new DecartTokenClient.TokenResponse("short-lived", 29));
        when(jwt.parse("valid")).thenReturn(Optional.of(new AuthUser(1, "USER")));
        when(users.findByIdAndDeletedAtIsNull(1)).thenReturn(Optional.of(user));
        when(user.isOnboardingCompleted()).thenReturn(true);
        when(socket.getId()).thenReturn("early");
        when(socket.isOpen()).thenReturn(true);
        when(http.newWebSocketBuilder()).thenReturn(builder);
        when(builder.connectTimeout(any())).thenReturn(builder);
        when(builder.buildAsync(any(URI.class), any())).thenReturn(pending);
        var handler =
                new TryOnSignalHandler(
                        jwt,
                        users,
                        tokenClient,
                        limiter,
                        true,
                        http,
                        Executors.newScheduledThreadPool(1),
                        Executors.newSingleThreadExecutor(),
                        "ws://127.0.0.1:1234/v1/stream",
                        Duration.ofSeconds(120));
        try {
            handler.afterConnectionEstablished(socket);
            handler.handleTextMessage(
                    socket, new TextMessage("{\"type\":\"authenticate\",\"token\":\"valid\"}"));
            verify(builder, timeout(1000)).buildAsync(any(), any());
            handler.handleTextMessage(socket, new TextMessage("{\"type\":\"livekit_join\"}"));
            verify(socket).close(CloseStatus.POLICY_VIOLATION);
        } finally {
            handler.shutdown();
        }
    }

    @Test
    void unverifiedProviderLimitDisablesPaidSessions() throws Exception {
        var jwt = mock(JwtProvider.class);
        var users = mock(UserRepository.class);
        var user = mock(User.class);
        var http = mock(HttpClient.class);
        var tokenClient = mock(DecartTokenClient.class);
        var socket = mock(WebSocketSession.class);
        when(jwt.parse("valid")).thenReturn(Optional.of(new AuthUser(1, "USER")));
        when(users.findByIdAndDeletedAtIsNull(1)).thenReturn(Optional.of(user));
        when(user.isOnboardingCompleted()).thenReturn(true);
        when(socket.getId()).thenReturn("disabled");
        when(socket.isOpen()).thenReturn(true);
        var handler =
                new TryOnSignalHandler(
                        jwt,
                        users,
                        tokenClient,
                        limiter,
                        false,
                        http,
                        Executors.newScheduledThreadPool(1),
                        Executors.newSingleThreadExecutor(),
                        "ws://127.0.0.1:1234/v1/stream",
                        Duration.ofSeconds(120));
        try {
            handler.afterConnectionEstablished(socket);
            handler.handleTextMessage(
                    socket, new TextMessage("{\"type\":\"authenticate\",\"token\":\"valid\"}"));
            verify(socket).close(CloseStatus.POLICY_VIOLATION);
            verifyNoInteractions(tokenClient, http);
        } finally {
            handler.shutdown();
        }
    }

    // --- 사용량 상한 (S15P31A104-130) ---

    private final JwtProvider validJwt = mock(JwtProvider.class);
    private final UserRepository onboardedUsers = mock(UserRepository.class);
    private final DecartTokenClient issuingClient = mock(DecartTokenClient.class);
    private final HttpClient pendingHttp = mock(HttpClient.class);

    {
        var user = mock(User.class);
        var builder = mock(WebSocket.Builder.class);
        when(validJwt.parse("valid")).thenReturn(Optional.of(new AuthUser(1, "USER")));
        when(onboardedUsers.findByIdAndDeletedAtIsNull(1)).thenReturn(Optional.of(user));
        when(user.isOnboardingCompleted()).thenReturn(true);
        when(issuingClient.issue())
                .thenReturn(new DecartTokenClient.TokenResponse("short-lived", 29));
        when(pendingHttp.newWebSocketBuilder()).thenReturn(builder);
        when(builder.connectTimeout(any())).thenReturn(builder);
        when(builder.buildAsync(any(), any())).thenReturn(new CompletableFuture<>());
    }

    private TryOnSignalHandler limitedHandler() {
        return new TryOnSignalHandler(
                validJwt,
                onboardedUsers,
                issuingClient,
                limiter,
                true,
                pendingHttp,
                Executors.newScheduledThreadPool(1),
                Executors.newSingleThreadExecutor(),
                "ws://127.0.0.1:1234/v1/stream",
                Duration.ofSeconds(120));
    }

    private WebSocketSession openSocket(TryOnSignalHandler handler, String id) throws Exception {
        var socket = mock(WebSocketSession.class);
        when(socket.getId()).thenReturn(id);
        when(socket.isOpen()).thenReturn(true);
        handler.afterConnectionEstablished(socket);
        handler.handleTextMessage(
                socket, new TextMessage("{\"type\":\"authenticate\",\"token\":\"valid\"}"));
        return socket;
    }

    private void assertRejectedWith(TryOnUsageLimiter.Admission admission, CloseStatus expected)
            throws Exception {
        when(limiter.admit(1, "limited")).thenReturn(admission);
        var handler = limitedHandler();
        try {
            var socket = openSocket(handler, "limited");
            verify(socket).close(expected);
            verifyNoInteractions(issuingClient, pendingHttp);
            verify(limiter, never()).release(any(), any());
        } finally {
            handler.shutdown();
        }
    }

    @Test
    void 진행_중인_세션이_있으면_4409() throws Exception {
        assertRejectedWith(
                TryOnUsageLimiter.Admission.ALREADY_ACTIVE, TryOnSignalHandler.ALREADY_ACTIVE);
    }

    @Test
    void 하루_횟수를_다_쓰면_4429() throws Exception {
        assertRejectedWith(TryOnUsageLimiter.Admission.DAILY_LIMIT, TryOnSignalHandler.DAILY_LIMIT);
    }

    @Test
    void 전체_동시_상한이면_4503() throws Exception {
        assertRejectedWith(TryOnUsageLimiter.Admission.BUSY, TryOnSignalHandler.BUSY);
    }

    @Test
    void Redis_장애면_1011_로_막고_토큰을_받지_않는다() throws Exception {
        when(limiter.admit(any(), any()))
                .thenThrow(
                        new org.springframework.data.redis.RedisConnectionFailureException("down"));
        var handler = limitedHandler();
        try {
            var socket = openSocket(handler, "redis-down");
            verify(socket).close(CloseStatus.SERVER_ERROR);
            verifyNoInteractions(issuingClient, pendingHttp);
        } finally {
            handler.shutdown();
        }
    }

    @Test
    void 토큰_발급에_성공하면_횟수를_세고_닫힐_때_자리를_돌려준다() throws Exception {
        var handler = limitedHandler();
        try {
            var socket = openSocket(handler, "counted");
            verify(pendingHttp, timeout(1000)).newWebSocketBuilder();
            verify(limiter).countIssued(1);

            handler.afterConnectionClosed(socket, CloseStatus.NORMAL);
            handler.afterConnectionClosed(socket, CloseStatus.NORMAL);

            verify(limiter, times(1)).release(1, "counted");
        } finally {
            handler.shutdown();
        }
    }

    @Test
    void 토큰_발급이_실패하면_횟수를_세지_않고_자리를_돌려준다() throws Exception {
        when(issuingClient.issue()).thenThrow(new IllegalStateException("decart down"));
        var handler = limitedHandler();
        try {
            var socket = openSocket(handler, "failed");
            verify(socket, timeout(1000)).close(CloseStatus.SERVER_ERROR);
            verify(limiter, never()).countIssued(any());
            verify(limiter).release(1, "failed");
        } finally {
            handler.shutdown();
        }
    }

    @Test
    void 횟수_기록이_실패하면_Decart_에_연결하지_않는다() throws Exception {
        doThrow(new org.springframework.data.redis.RedisConnectionFailureException("down"))
                .when(limiter)
                .countIssued(1);
        var handler = limitedHandler();
        try {
            var socket = openSocket(handler, "count-failed");
            verify(socket, timeout(1000)).close(CloseStatus.SERVER_ERROR);
            verify(pendingHttp, never()).newWebSocketBuilder();
            verify(limiter).release(1, "count-failed");
        } finally {
            handler.shutdown();
        }
    }
}
