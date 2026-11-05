package com.ssafy.loom.global.security;

import static org.hamcrest.Matchers.containsStringIgnoringCase;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.options;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.ssafy.loom.global.response.ApiResponse;
import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.time.ZoneOffset;
import java.util.Map;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.webmvc.test.autoconfigure.WebMvcTest;
import org.springframework.context.annotation.Import;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.test.context.TestPropertySource;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RestController;

@WebMvcTest(controllers = SecurityConfigTest.SampleController.class)
@Import({
    SecurityConfig.class,
    JwtProvider.class,
    RestAuthenticationEntryPoint.class,
    CurrentUserArgumentResolver.class,
    com.ssafy.loom.global.config.WebConfig.class,
    SecurityConfigTest.SampleController.class
})
// 이 테스트는 DB 가 필요 없어서 테스트용 PostgreSQL 컨테이너를 띄우지 않는다
@TestPropertySource(
        properties = {
            "spring.docker.compose.enabled=false",
            "loom.cors.allowed-origins=https://loom.ai.kr,http://localhost:5173"
        })
class SecurityConfigTest {

    private static final String SECRET = "test-only-jwt-secret-not-for-real-use-0123456789";

    @Autowired private MockMvc mockMvc;
    @Autowired private JwtProvider jwtProvider;

    @Test
    void 유효한_토큰이면_보호된_경로에서_로그인_사용자를_받는다() throws Exception {
        String token = jwtProvider.issue(7, "USER").value();

        mockMvc.perform(get("/api/sample/me").header(HttpHeaders.AUTHORIZATION, "Bearer " + token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.userId").value(7));
    }

    @Test
    void 토큰이_없으면_401_UNAUTHORIZED() throws Exception {
        mockMvc.perform(get("/api/sample/me"))
                .andExpect(status().isUnauthorized())
                .andExpect(content().contentTypeCompatibleWith(MediaType.APPLICATION_JSON))
                .andExpect(jsonPath("$.error.code").value("UNAUTHORIZED"))
                .andExpect(jsonPath("$.requestId").isNotEmpty());
    }

    @Test
    void 만료된_토큰이면_401() throws Exception {
        Instant longAgo = Instant.now().minus(Duration.ofHours(1));
        String expired =
                new JwtProvider(
                                new JwtProperties(SECRET, Duration.ofMinutes(30)),
                                Clock.fixed(longAgo, ZoneOffset.UTC))
                        .issue(7, "USER")
                        .value();

        mockMvc.perform(
                        get("/api/sample/me")
                                .header(HttpHeaders.AUTHORIZATION, "Bearer " + expired))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.error.code").value("UNAUTHORIZED"));
    }

    @Test
    void 위조된_토큰이면_401() throws Exception {
        String forged =
                new JwtProvider(
                                new JwtProperties(
                                        "attacker-secret-that-is-long-enough-0123456789",
                                        Duration.ofMinutes(30)),
                                Clock.systemUTC())
                        .issue(7, "ADMIN")
                        .value();

        mockMvc.perform(get("/api/sample/me").header(HttpHeaders.AUTHORIZATION, "Bearer " + forged))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.error.code").value("UNAUTHORIZED"));
    }

    @Test
    void 공개_경로는_토큰_없이도_틀린_토큰이어도_통과한다() throws Exception {
        mockMvc.perform(get("/api/auth/ping")).andExpect(status().isOk());
        mockMvc.perform(get("/api/auth/ping").header(HttpHeaders.AUTHORIZATION, "Bearer broken"))
                .andExpect(status().isOk());
    }

    @Test
    void 허용된_출처의_preflight_는_CORS_헤더와_함께_200() throws Exception {
        mockMvc.perform(
                        options("/api/auth/ping")
                                .header(HttpHeaders.ORIGIN, "https://loom.ai.kr")
                                .header(HttpHeaders.ACCESS_CONTROL_REQUEST_METHOD, "POST")
                                .header(HttpHeaders.ACCESS_CONTROL_REQUEST_HEADERS, "content-type"))
                .andExpect(status().isOk())
                .andExpect(
                        header().string(
                                        HttpHeaders.ACCESS_CONTROL_ALLOW_ORIGIN,
                                        "https://loom.ai.kr"))
                // refresh 쿠키가 교차 출처(loom.ai.kr ↔ api.loom.ai.kr)로 오가야 한다 (#87)
                .andExpect(header().string(HttpHeaders.ACCESS_CONTROL_ALLOW_CREDENTIALS, "true"));
    }

    @Test
    void refresh_preflight_는_X_Loom_Client_헤더를_허용한다() throws Exception {
        mockMvc.perform(
                        options("/api/auth/refresh")
                                .header(HttpHeaders.ORIGIN, "https://loom.ai.kr")
                                .header(HttpHeaders.ACCESS_CONTROL_REQUEST_METHOD, "POST")
                                .header(
                                        HttpHeaders.ACCESS_CONTROL_REQUEST_HEADERS,
                                        "x-loom-client"))
                .andExpect(status().isOk())
                .andExpect(
                        header().string(
                                        HttpHeaders.ACCESS_CONTROL_ALLOW_HEADERS,
                                        containsStringIgnoringCase("x-loom-client")));
    }

    @Test
    void 보호된_경로의_preflight_도_토큰_없이_통과한다() throws Exception {
        mockMvc.perform(
                        options("/api/sample/me")
                                .header(HttpHeaders.ORIGIN, "https://loom.ai.kr")
                                .header(HttpHeaders.ACCESS_CONTROL_REQUEST_METHOD, "GET")
                                .header(
                                        HttpHeaders.ACCESS_CONTROL_REQUEST_HEADERS,
                                        "authorization"))
                .andExpect(status().isOk())
                .andExpect(
                        header().string(
                                        HttpHeaders.ACCESS_CONTROL_ALLOW_ORIGIN,
                                        "https://loom.ai.kr"));
    }

    @Test
    void 허용된_출처의_실제_요청에_CORS_헤더가_붙는다() throws Exception {
        mockMvc.perform(post("/api/auth/ping").header(HttpHeaders.ORIGIN, "http://localhost:5173"))
                .andExpect(status().isOk())
                .andExpect(
                        header().string(
                                        HttpHeaders.ACCESS_CONTROL_ALLOW_ORIGIN,
                                        "http://localhost:5173"));
    }

    @Test
    void 인증_실패_401_에도_CORS_헤더가_붙어_프론트가_오류를_읽을_수_있다() throws Exception {
        mockMvc.perform(get("/api/sample/me").header(HttpHeaders.ORIGIN, "https://loom.ai.kr"))
                .andExpect(status().isUnauthorized())
                .andExpect(
                        header().string(
                                        HttpHeaders.ACCESS_CONTROL_ALLOW_ORIGIN,
                                        "https://loom.ai.kr"));
    }

    @Test
    void 허용하지_않은_출처는_403() throws Exception {
        mockMvc.perform(
                        options("/api/auth/ping")
                                .header(HttpHeaders.ORIGIN, "https://evil.example.com")
                                .header(HttpHeaders.ACCESS_CONTROL_REQUEST_METHOD, "POST"))
                .andExpect(status().isForbidden())
                .andExpect(header().doesNotExist(HttpHeaders.ACCESS_CONTROL_ALLOW_ORIGIN));
        mockMvc.perform(
                        post("/api/auth/ping")
                                .header(HttpHeaders.ORIGIN, "https://evil.example.com"))
                .andExpect(status().isForbidden());
    }

    @RestController
    static class SampleController {

        @GetMapping("/api/sample/me")
        ResponseEntity<ApiResponse<Map<String, Integer>>> me(@CurrentUser Integer userId) {
            return ResponseEntity.ok(ApiResponse.success(Map.of("userId", userId)));
        }

        @GetMapping("/api/auth/ping")
        ResponseEntity<ApiResponse<String>> ping() {
            return ResponseEntity.ok(ApiResponse.success("pong"));
        }

        @PostMapping("/api/auth/ping")
        ResponseEntity<ApiResponse<String>> pingPost() {
            return ResponseEntity.ok(ApiResponse.success("pong"));
        }
    }
}
