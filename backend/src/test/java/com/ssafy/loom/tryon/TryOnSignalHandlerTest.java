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
                                    false,
                                    mock(HttpClient.class),
                                    timer,
                                    executor,
                                    "ws://example.com/v1/stream",
                                    Duration.ofSeconds(30)));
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
                        true,
                        http,
                        Executors.newScheduledThreadPool(1),
                        Executors.newSingleThreadExecutor(),
                        "ws://127.0.0.1:1234/v1/stream",
                        Duration.ofSeconds(30));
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
                        true,
                        http,
                        Executors.newScheduledThreadPool(1),
                        Executors.newSingleThreadExecutor(),
                        "ws://127.0.0.1:1234/v1/stream",
                        Duration.ofSeconds(30));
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
                        true,
                        http,
                        Executors.newScheduledThreadPool(1),
                        Executors.newSingleThreadExecutor(),
                        "ws://127.0.0.1:1234/v1/stream",
                        Duration.ofSeconds(30));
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
                        false,
                        http,
                        Executors.newScheduledThreadPool(1),
                        Executors.newSingleThreadExecutor(),
                        "ws://127.0.0.1:1234/v1/stream",
                        Duration.ofSeconds(30));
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
}
