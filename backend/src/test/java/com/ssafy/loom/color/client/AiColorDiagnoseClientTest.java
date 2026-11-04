package com.ssafy.loom.color.client;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.ssafy.loom.color.client.PersonalColorDiagnoser.Result;
import com.ssafy.loom.global.exception.BusinessException;
import com.ssafy.loom.global.exception.ErrorCode;
import com.sun.net.httpserver.HttpExchange;
import com.sun.net.httpserver.HttpServer;
import java.io.IOException;
import java.io.OutputStream;
import java.math.BigDecimal;
import java.net.InetSocketAddress;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.util.concurrent.atomic.AtomicReference;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

/** 로컬 HTTP 서버를 FastAPI 대신 띄워 multipart 요청 · 응답 해석 · 타임아웃을 실제 소켓으로 확인한다. */
class AiColorDiagnoseClientTest {

    private static final byte[] PHOTO = {(byte) 0xFF, (byte) 0xD8, 1, 2, 3};

    private HttpServer server;
    private final AtomicReference<Responder> responder = new AtomicReference<>();
    private final AtomicReference<String> receivedContentType = new AtomicReference<>();
    private final AtomicReference<String> receivedBody = new AtomicReference<>();

    @FunctionalInterface
    interface Responder {
        void respond(HttpExchange exchange) throws Exception;
    }

    @BeforeEach
    void startServer() throws IOException {
        server = HttpServer.create(new InetSocketAddress("127.0.0.1", 0), 0);
        server.createContext(
                "/color/diagnose",
                exchange -> {
                    receivedContentType.set(exchange.getRequestHeaders().getFirst("Content-Type"));
                    receivedBody.set(
                            new String(
                                    exchange.getRequestBody().readAllBytes(),
                                    StandardCharsets.ISO_8859_1));
                    try {
                        responder.get().respond(exchange);
                    } catch (Exception e) {
                        // 타임아웃 테스트에서 클라이언트가 먼저 끊는 경우
                    } finally {
                        exchange.close();
                    }
                });
        server.start();
    }

    @AfterEach
    void stopServer() {
        server.stop(0);
    }

    @Test
    void COMPLETED_면_톤_신뢰도_모델버전을_돌려준다() {
        respond(
                200,
                """
                {"status":"COMPLETED","personalColor":"WINTER_BRIGHT","confidence":0.6393,
                 "modelVersion":"convnext_base_20261028_v1","elapsedMs":5352}""");

        Result result = client(Duration.ofSeconds(5)).diagnose(PHOTO, "image/jpeg");

        assertThat(result.isCompleted()).isTrue();
        assertThat(result.personalColor()).isEqualTo("WINTER_BRIGHT");
        assertThat(result.confidence()).isEqualByComparingTo(new BigDecimal("0.6393"));
        assertThat(result.modelVersion()).isEqualTo("convnext_base_20261028_v1");
    }

    @Test
    void 사진은_image_파트로_보낸다() {
        respond(
                200,
                "{\"status\":\"FAILED\",\"failureCode\":\"FACE_NOT_FOUND\",\"modelVersion\":\"v1\"}");

        client(Duration.ofSeconds(5)).diagnose(PHOTO, "image/jpeg");

        assertThat(receivedContentType.get()).startsWith("multipart/form-data");
        assertThat(receivedBody.get())
                .contains("name=\"image\"")
                .contains("filename=\"image\"")
                .contains("Content-Type: image/jpeg")
                .contains(new String(PHOTO, StandardCharsets.ISO_8859_1));
    }

    @Test
    void FAILED_면_실패코드를_돌려준다() {
        respond(
                200,
                """
                {"status":"FAILED","failureCode":"FACE_NOT_FOUND","failureMessage":"얼굴을 찾지 못했습니다.",
                 "modelVersion":"convnext_base_20261028_v1","elapsedMs":85}""");

        Result result = client(Duration.ofSeconds(5)).diagnose(PHOTO, "image/jpeg");

        assertThat(result.isCompleted()).isFalse();
        assertThat(result.failureCode()).isEqualTo("FACE_NOT_FOUND");
        assertThat(result.modelVersion()).isEqualTo("convnext_base_20261028_v1");
    }

    @Test
    void 모델_로드_실패_503_이면_AI_SERVICE_UNAVAILABLE() {
        respond(503, "{\"detail\":\"진단 모델 로드 실패\"}");

        assertThatThrownBy(() -> client(Duration.ofSeconds(5)).diagnose(PHOTO, "image/jpeg"))
                .isInstanceOfSatisfying(
                        BusinessException.class,
                        e ->
                                assertThat(e.getErrorCode())
                                        .isEqualTo(ErrorCode.AI_SERVICE_UNAVAILABLE));
    }

    @Test
    void 읽기_타임아웃이면_AI_SERVICE_UNAVAILABLE() {
        responder.set(
                exchange -> {
                    Thread.sleep(1_500);
                    send(exchange, 200, "{}");
                });

        assertThatThrownBy(() -> client(Duration.ofMillis(300)).diagnose(PHOTO, "image/jpeg"))
                .isInstanceOfSatisfying(
                        BusinessException.class,
                        e ->
                                assertThat(e.getErrorCode())
                                        .isEqualTo(ErrorCode.AI_SERVICE_UNAVAILABLE));
    }

    @Test
    void 서버가_없으면_AI_SERVICE_UNAVAILABLE() {
        int port = server.getAddress().getPort();
        server.stop(0);

        AiColorDiagnoseClient client =
                new AiColorDiagnoseClient("http://127.0.0.1:" + port, Duration.ofSeconds(1));

        assertThatThrownBy(() -> client.diagnose(PHOTO, "image/jpeg"))
                .isInstanceOfSatisfying(
                        BusinessException.class,
                        e ->
                                assertThat(e.getErrorCode())
                                        .isEqualTo(ErrorCode.AI_SERVICE_UNAVAILABLE));
    }

    @Test
    void 요청_형식_오류_422_는_BE_버그라_AI_장애로_감추지_않는다() {
        respond(422, "{\"detail\":[{\"loc\":[\"body\",\"image\"],\"msg\":\"Field required\"}]}");

        assertThatThrownBy(() -> client(Duration.ofSeconds(5)).diagnose(PHOTO, "image/jpeg"))
                .isInstanceOf(IllegalStateException.class)
                .isNotInstanceOf(BusinessException.class)
                .hasMessageContaining("422");
    }

    @Test
    void 알_수_없는_응답이면_예외() {
        respond(200, "{\"status\":\"COMPLETED\",\"modelVersion\":\"v1\"}");

        assertThatThrownBy(() -> client(Duration.ofSeconds(5)).diagnose(PHOTO, "image/jpeg"))
                .isInstanceOf(IllegalStateException.class);
    }

    private AiColorDiagnoseClient client(Duration readTimeout) {
        return new AiColorDiagnoseClient(
                "http://127.0.0.1:" + server.getAddress().getPort(), readTimeout);
    }

    private void respond(int status, String json) {
        responder.set(exchange -> send(exchange, status, json));
    }

    private static void send(HttpExchange exchange, int status, String json) throws IOException {
        byte[] bytes = json.getBytes(StandardCharsets.UTF_8);
        exchange.getResponseHeaders().set("Content-Type", "application/json");
        exchange.sendResponseHeaders(status, bytes.length);
        try (OutputStream out = exchange.getResponseBody()) {
            out.write(bytes);
        }
    }
}
