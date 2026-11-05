package com.ssafy.loom.auth.controller;

import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.nullValue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.doThrow;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.ssafy.loom.auth.client.oauth.GoogleOAuthClient;
import com.ssafy.loom.auth.client.oauth.KakaoOAuthClient;
import com.ssafy.loom.auth.client.oauth.NaverOAuthClient;
import com.ssafy.loom.auth.client.oauth.OAuthUserInfo;
import com.ssafy.loom.global.exception.BusinessException;
import com.ssafy.loom.global.exception.ErrorCode;
import com.ssafy.loom.global.security.AuthUser;
import com.ssafy.loom.global.security.JwtProvider;
import com.ssafy.loom.global.type.Enums.AuthProvider;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.time.LocalDateTime;
import java.util.HexFormat;
import java.util.Map;
import java.util.Set;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;
import org.springframework.test.web.servlet.ResultMatcher;
import org.springframework.test.web.servlet.request.MockMvcRequestBuilders;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

/** AUTH-08 소셜 로그인을 HTTP → DB · 테스트 Redis 까지. 제공자 호출만 목으로 바꾼다 (클라이언트 자체는 OAuthClientTest). */
@SpringBootTest
@AutoConfigureMockMvc
class OAuthLoginApiTest {

    private static final String EMAIL = "rumi@social.test";

    @Autowired MockMvc mockMvc;
    @Autowired JdbcTemplate jdbc;
    @Autowired JwtProvider jwtProvider;
    @Autowired StringRedisTemplate redis;
    @MockitoBean KakaoOAuthClient kakao;
    @MockitoBean GoogleOAuthClient google;
    @MockitoBean NaverOAuthClient naver;

    private final JsonMapper json = JsonMapper.builder().build();

    @BeforeEach
    void setUp() {
        jdbc.update(
                "DELETE FROM user_information WHERE user_id IN"
                        + " (SELECT user_id FROM users WHERE email LIKE '%@social.test')");
        jdbc.update("DELETE FROM users WHERE email LIKE '%@social.test'");
        Set<String> keys = redis.keys("oauth-signup*");
        if (keys != null && !keys.isEmpty()) redis.delete(keys);
        when(kakao.provider()).thenReturn(AuthProvider.KAKAO);
        when(google.provider()).thenReturn(AuthProvider.GOOGLE);
        when(naver.provider()).thenReturn(AuthProvider.NAVER);
    }

    // ── 기존 회원 ──────────────────────────────────────────

    @Test
    void 제공자_회원번호로_가입된_회원이면_LOGIN_과_accessToken() throws Exception {
        int userId = insertSocialUser(EMAIL, AuthProvider.KAKAO, "kk-1", null);
        jdbc.update("UPDATE users SET onboarding_completed_at = now() WHERE user_id = ?", userId);
        kakaoReturns(new OAuthUserInfo("kk-1", "changed@social.test", true, "루미"));

        JsonNode data =
                body(
                        oauth("kakao", "the-code")
                                .andExpect(status().isOk())
                                .andExpect(jsonPath("$.data.status").value("LOGIN"))
                                .andExpect(jsonPath("$.data.expiresIn").value(1800))
                                .andExpect(jsonPath("$.data.onboardingCompleted").value(true))
                                .andExpect(jsonPath("$.data.signupToken").doesNotExist()));

        // 이메일이 바뀌어도 회원번호로 찾는다 (#84)
        assertThat(jwtProvider.parse(data.path("accessToken").asString()))
                .contains(new AuthUser(userId, "USER"));
    }

    @Test
    void 탈퇴한_소셜_회원은_401() throws Exception {
        insertSocialUser(EMAIL, AuthProvider.GOOGLE, "gg-1", LocalDateTime.now());
        when(google.fetchUser(any(), any()))
                .thenReturn(new OAuthUserInfo("gg-1", EMAIL, true, "루미"));

        oauth("google", "c").andExpect(error(401, "UNAUTHORIZED"));
    }

    // ── 처음 온 사용자 ─────────────────────────────────────

    @Test
    void 처음_오면_SIGNUP_REQUIRED_와_10분짜리_번호표() throws Exception {
        kakaoReturns(new OAuthUserInfo("kk-9", " Rumi@Social.TEST ", true, "루미"));

        JsonNode data =
                body(
                        oauth("kakao", "c")
                                .andExpect(status().isOk())
                                .andExpect(jsonPath("$.data.status").value("SIGNUP_REQUIRED"))
                                .andExpect(jsonPath("$.data.email").value(EMAIL))
                                .andExpect(jsonPath("$.data.suggestedUsername").value("루미"))
                                .andExpect(jsonPath("$.data.accessToken").doesNotExist()));

        String token = data.path("signupToken").asString();
        String key = "oauth-signup:" + sha256(token);
        JsonNode claim = json.readTree(redis.opsForValue().get(key));
        assertThat(claim.path("provider").asString()).isEqualTo("KAKAO");
        assertThat(claim.path("providerUserId").asString()).isEqualTo("kk-9");
        assertThat(claim.path("email").asString()).isEqualTo(EMAIL);
        assertThat(redis.getExpire(key)).isBetween(590L, 600L);
        // 원문은 Redis 어디에도 없다
        assertThat(redis.keys("*" + token + "*")).isEmpty();
        // 회원은 아직 만들지 않는다 (AUTH-09 에서)
        assertThat(
                        jdbc.queryForObject(
                                "SELECT count(*) FROM users WHERE email = ?", Integer.class, EMAIL))
                .isZero();
    }

    @Test
    void 같은_계정이_다시_오면_앞_번호표는_무효() throws Exception {
        kakaoReturns(new OAuthUserInfo("kk-9", EMAIL, true, "루미"));

        String first = body(oauth("kakao", "c1")).path("signupToken").asString();
        String second = body(oauth("kakao", "c2")).path("signupToken").asString();

        assertThat(second).isNotEqualTo(first);
        assertThat(redis.hasKey("oauth-signup:" + sha256(first))).isFalse();
        assertThat(redis.hasKey("oauth-signup:" + sha256(second))).isTrue();
    }

    @Test
    void 닉네임이_없으면_suggestedUsername_은_null() throws Exception {
        when(naver.fetchUser(any(), any()))
                .thenReturn(new OAuthUserInfo("nv-1", EMAIL, true, null));

        oauth("naver", "c", "state-1")
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.suggestedUsername").value(nullValue()));
    }

    @Test
    void 이메일이_없거나_인증되지_않았으면_400() throws Exception {
        kakaoReturns(new OAuthUserInfo("kk-1", null, false, "루미"));
        oauth("kakao", "c").andExpect(error(400, "OAUTH_EMAIL_REQUIRED"));

        kakaoReturns(new OAuthUserInfo("kk-1", EMAIL, false, "루미"));
        oauth("kakao", "c").andExpect(error(400, "OAUTH_EMAIL_REQUIRED"));

        assertThat(redis.keys("oauth-signup*")).isEmpty();
    }

    // ── 계정 연결 없음 (#84) ───────────────────────────────

    @Test
    void 같은_이메일이_이메일_가입이면_409_와_가입_방식_안내() throws Exception {
        jdbc.update(
                "INSERT INTO users (email, password_hash, username) VALUES (?, 'hash', '지수')",
                EMAIL);
        kakaoReturns(new OAuthUserInfo("kk-1", EMAIL, true, "루미"));

        oauth("kakao", "c")
                .andExpect(error(409, "EMAIL_ALREADY_EXISTS"))
                .andExpect(jsonPath("$.error.message").value("이미 이메일로 가입된 이메일이에요. 이메일로 로그인해주세요."));
        assertThat(redis.keys("oauth-signup*")).isEmpty();
    }

    @Test
    void 같은_이메일이_다른_제공자_가입이면_409_와_그_제공자_안내() throws Exception {
        insertSocialUser(EMAIL, AuthProvider.NAVER, "nv-1", null);
        when(google.fetchUser(any(), any()))
                .thenReturn(new OAuthUserInfo("gg-1", EMAIL, true, "루미"));

        oauth("google", "c")
                .andExpect(error(409, "EMAIL_ALREADY_EXISTS"))
                .andExpect(jsonPath("$.error.message").value("이미 네이버로 가입된 이메일이에요. 네이버로 로그인해주세요."));
    }

    // ── 입력 · 제공자 오류 ─────────────────────────────────

    @Test
    void 지원하지_않는_provider_는_404_제공자를_부르지_않는다() throws Exception {
        oauth("apple", "c").andExpect(error(404, "RESOURCE_NOT_FOUND"));
        oauth("email", "c").andExpect(error(404, "RESOURCE_NOT_FOUND"));
    }

    @Test
    void code_가_없으면_400() throws Exception {
        post("/api/auth/oauth/kakao", Map.of("state", "s"))
                .andExpect(error(400, "VALIDATION_ERROR"))
                .andExpect(jsonPath("$.error.fields[0].field").value("code"));
        verifyNoInteractions(kakao);
    }

    @Test
    void 제공자_오류는_그대로_전달된다() throws Exception {
        when(kakao.fetchUser(any(), any()))
                .thenThrow(new BusinessException(ErrorCode.OAUTH_CODE_INVALID));
        oauth("kakao", "c").andExpect(error(400, "OAUTH_CODE_INVALID"));

        doThrow(new BusinessException(ErrorCode.OAUTH_PROVIDER_UNAVAILABLE))
                .when(kakao)
                .fetchUser(any(), any());
        oauth("kakao", "c").andExpect(error(503, "OAUTH_PROVIDER_UNAVAILABLE"));
    }

    // ── helpers ──────────────────────────────────────────

    private void kakaoReturns(OAuthUserInfo info) {
        when(kakao.fetchUser(any(), any())).thenReturn(info);
    }

    private ResultActions oauth(String provider, String code) throws Exception {
        return post("/api/auth/oauth/" + provider, Map.of("code", code));
    }

    private ResultActions oauth(String provider, String code, String state) throws Exception {
        return post("/api/auth/oauth/" + provider, Map.of("code", code, "state", state));
    }

    private ResultActions post(String uri, Map<String, ?> body) throws Exception {
        return mockMvc.perform(
                MockMvcRequestBuilders.post(uri)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(json.writeValueAsString(body)));
    }

    private JsonNode body(ResultActions result) throws Exception {
        return json.readTree(result.andReturn().getResponse().getContentAsString()).path("data");
    }

    private int insertSocialUser(
            String email, AuthProvider provider, String providerUserId, LocalDateTime deletedAt) {
        return jdbc.queryForObject(
                "INSERT INTO users (email, password_hash, username, provider, provider_user_id,"
                        + " deleted_at) VALUES (?, NULL, '루미', ?, ?, ?) RETURNING user_id",
                Integer.class,
                email,
                provider.name(),
                providerUserId,
                deletedAt);
    }

    private static String sha256(String raw) throws Exception {
        return HexFormat.of()
                .formatHex(
                        MessageDigest.getInstance("SHA-256")
                                .digest(raw.getBytes(StandardCharsets.UTF_8)));
    }

    private static ResultMatcher error(int httpStatus, String code) {
        return result -> {
            status().is(httpStatus).match(result);
            jsonPath("$.error.code").value(code).match(result);
        };
    }
}
