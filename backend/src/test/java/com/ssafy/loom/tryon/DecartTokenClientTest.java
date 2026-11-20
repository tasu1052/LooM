package com.ssafy.loom.tryon;

import static org.junit.jupiter.api.Assertions.*;

import com.ssafy.loom.global.exception.BusinessException;
import com.sun.net.httpserver.HttpServer;
import java.net.InetSocketAddress;
import java.nio.charset.StandardCharsets;
import java.time.Clock;
import java.time.Instant;
import java.time.ZoneOffset;
import java.util.concurrent.atomic.AtomicReference;
import org.junit.jupiter.api.Test;
import tools.jackson.databind.ObjectMapper;

class DecartTokenClientTest {
    @Test
    void requestsProviderLimitAndFailsClosedWhenNotConfirmed() throws Exception {
        var request = new AtomicReference<String>();
        var limit = new AtomicReference<String>("120");
        var server = HttpServer.create(new InetSocketAddress("127.0.0.1", 0), 0);
        server.createContext(
                "/v1/client/tokens",
                exchange -> {
                    request.set(
                            new String(
                                    exchange.getRequestBody().readAllBytes(),
                                    StandardCharsets.UTF_8));
                    byte[] data =
                            ("{\"apiKey\":\"short-key\",\"expiresAt\":\"2026-10-30T00:00:30Z\",\"constraints\":{\"realtime\":{\"maxSessionDuration\":"
                                            + limit.get()
                                            + "}}}")
                                    .getBytes(StandardCharsets.UTF_8);
                    exchange.getResponseHeaders().add("Content-Type", "application/json");
                    exchange.sendResponseHeaders(200, data.length);
                    try (var out = exchange.getResponseBody()) {
                        out.write(data);
                    }
                });
        server.start();
        try {
            var client =
                    new DecartTokenClient(
                            "http://127.0.0.1:" + server.getAddress().getPort(),
                            "fake",
                            Clock.fixed(Instant.parse("2026-10-30T00:00:10Z"), ZoneOffset.UTC));
            assertEquals("short-key", client.issue().token());
            var json = new ObjectMapper().readTree(request.get());
            assertEquals(30, json.path("expiresIn").asInt());
            assertEquals(
                    120,
                    json.path("constraints").path("realtime").path("maxSessionDuration").asInt());
            limit.set("30");
            assertThrows(BusinessException.class, client::issue);
        } finally {
            server.stop(0);
        }
    }
}
