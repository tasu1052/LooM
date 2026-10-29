package com.ssafy.loom.global.security;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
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
@TestPropertySource(properties = "spring.docker.compose.enabled=false")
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
    }
}
