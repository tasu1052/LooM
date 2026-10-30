package com.ssafy.loom.tryon;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

import com.ssafy.loom.global.exception.BusinessException;
import com.ssafy.loom.global.exception.ErrorCode;
import com.ssafy.loom.user.entity.User;
import com.ssafy.loom.user.repository.UserRepository;
import com.sun.net.httpserver.HttpServer;
import java.net.InetSocketAddress;
import java.nio.charset.StandardCharsets;
import java.time.Clock;
import java.time.Instant;
import java.time.ZoneOffset;
import java.util.Optional;
import java.util.concurrent.atomic.AtomicReference;
import org.junit.jupiter.api.Test;

class TryOnControllerTest {
    @Test
    void mapsProviderApiKeyAndRemainingLifetime() throws Exception {
        AtomicReference<String> requestBody = new AtomicReference<>();
        AtomicReference<String> requestMethod = new AtomicReference<>();
        AtomicReference<String> expiresAt = new AtomicReference<>("2026-10-30T00:00:30Z");
        HttpServer server = HttpServer.create(new InetSocketAddress("127.0.0.1", 0), 0);
        server.createContext(
                "/v1/client/tokens",
                exchange -> {
                    requestMethod.set(exchange.getRequestMethod());
                    requestBody.set(
                            new String(
                                    exchange.getRequestBody().readAllBytes(),
                                    StandardCharsets.UTF_8));
                    byte[] body =
                            ("{\"apiKey\":\"fake-short-key\",\"expiresAt\":\""
                                            + expiresAt.get()
                                            + "\"}")
                                    .getBytes(StandardCharsets.UTF_8);
                    exchange.getResponseHeaders().add("Content-Type", "application/json");
                    exchange.sendResponseHeaders(200, body.length);
                    try (var output = exchange.getResponseBody()) {
                        output.write(body);
                    }
                });
        server.start();
        try {
            var clock = Clock.fixed(Instant.parse("2026-10-30T00:00:10Z"), ZoneOffset.UTC);
            var client =
                    new DecartTokenClient(
                            "http://127.0.0.1:" + server.getAddress().getPort(),
                            "fake-server-key",
                            clock);
            var result = client.issue();
            assertEquals("fake-short-key", result.token());
            assertEquals(20, result.expiresIn());
            assertEquals("POST", requestMethod.get());
            assertTrue(requestBody.get().matches("(?s).*\\\"expiresIn\\\"\\s*:\\s*30\\s*[,}].*"));
            expiresAt.set("2026-10-30T00:01:00Z");
            assertEquals(30, client.issue().expiresIn());
        } finally {
            server.stop(0);
        }
    }

    @Test
    void unonboardedUserDoesNotCallProvider() {
        UserRepository users = mock(UserRepository.class);
        DecartTokenClient client = mock(DecartTokenClient.class);
        User user = mock(User.class);
        when(users.findByIdAndDeletedAtIsNull(1)).thenReturn(Optional.of(user));
        BusinessException error =
                assertThrows(
                        BusinessException.class, () -> new TryOnController(users, client).issue(1));
        assertEquals(ErrorCode.ONBOARDING_REQUIRED, error.getErrorCode());
        verifyNoInteractions(client);
    }

    @Test
    void missingKeyFailsWithoutCallingProvider() {
        DecartTokenClient client =
                new DecartTokenClient("http://localhost:1", "", java.time.Clock.systemUTC());
        BusinessException error = assertThrows(BusinessException.class, client::issue);
        assertEquals(ErrorCode.TRYON_PROVIDER_UNAVAILABLE, error.getErrorCode());
    }
}
