package com.ssafy.loom.global.monitoring;

import static org.assertj.core.api.Assertions.assertThat;

import java.io.IOException;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import org.junit.jupiter.api.Test;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.context.SpringBootTest.WebEnvironment;
import org.springframework.boot.test.web.server.LocalManagementPort;
import org.springframework.boot.test.web.server.LocalServerPort;

/**
 * 실제 서버를 띄워 actuator 가 management 포트에만 열리는지 확인한다 (S15P31A104-105). 운영 Nginx 는 API 포트만 프록시하므로 API
 * 포트에 메트릭이 보이면 외부에 노출된다.
 */
@SpringBootTest(
        webEnvironment = WebEnvironment.RANDOM_PORT,
        properties = "management.server.port=0")
class ActuatorEndpointsTest {

    private final HttpClient http = HttpClient.newHttpClient();

    @LocalServerPort int serverPort;
    @LocalManagementPort int managementPort;

    @Test
    void management_포트는_API_포트와_다르다() {
        assertThat(managementPort).isNotEqualTo(serverPort);
    }

    @Test
    void management_포트의_prometheus_에_기본_메트릭이_있다() throws Exception {
        // http_server_requests 는 요청이 한 번 있어야 생긴다
        get(serverPort, "/api/auth/refresh");

        HttpResponse<String> response = get(managementPort, "/actuator/prometheus");

        assertThat(response.statusCode()).isEqualTo(200);
        assertThat(response.body())
                .contains("application=\"loom-backend\"")
                .contains("jvm_memory_used_bytes")
                .contains("http_server_requests_seconds_bucket")
                .contains("hikaricp_connections_active")
                .contains("executor_active_threads");
    }

    @Test
    void management_포트의_health_는_UP() throws Exception {
        HttpResponse<String> response = get(managementPort, "/actuator/health");

        assertThat(response.statusCode()).isEqualTo(200);
        assertThat(response.body()).contains("\"status\":\"UP\"");
    }

    @Test
    void API_포트에는_actuator_가_없다() throws Exception {
        assertThat(get(serverPort, "/actuator/prometheus").statusCode()).isIn(401, 404);
        assertThat(get(serverPort, "/actuator/health").statusCode()).isIn(401, 404);
    }

    private HttpResponse<String> get(int port, String path)
            throws IOException, InterruptedException {
        HttpRequest request =
                HttpRequest.newBuilder(URI.create("http://localhost:" + port + path)).GET().build();
        return http.send(request, HttpResponse.BodyHandlers.ofString());
    }
}
