package com.ssafy.loom.auth.controller;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.ssafy.loom.auth.client.VerificationMailClient;
import com.ssafy.loom.auth.client.oauth.KakaoOAuthClient;
import com.ssafy.loom.auth.client.oauth.OAuthUserInfo;
import com.ssafy.loom.auth.service.OAuthSignupTokenStore;
import com.ssafy.loom.auth.service.OAuthSignupTokenStore.SignupClaim;
import com.ssafy.loom.global.exception.BusinessException;
import com.ssafy.loom.global.exception.ErrorCode;
import com.ssafy.loom.global.security.AuthUser;
import com.ssafy.loom.global.security.JwtProvider;
import com.ssafy.loom.global.type.Enums.AuthProvider;
import com.ssafy.loom.user.service.UserService;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.time.LocalDateTime;
import java.util.HashMap;
import java.util.HexFormat;
import java.util.Map;
import java.util.Set;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;
import org.springframework.test.web.servlet.ResultMatcher;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;
import org.springframework.test.web.servlet.request.MockMvcRequestBuilders;
import tools.jackson.databind.json.JsonMapper;

/**
 * AUTH-09 소셜 첫 가입과 소셜 회원 비밀번호 차단 (#86: AUTH-01 · 04 · 05 · USER-04), USER-01 provider 를 HTTP → DB ·
 * 테스트 Redis 까지.
 */
@SpringBootTest
@AutoConfigureMockMvc
class OAuthSignupApiTest {

    private static final String EMAIL = "rumi@signup.test";

    @Autowired MockMvc mockMvc;
    @Autowired JdbcTemplate jdbc;
    @Autowired JwtProvider jwtProvider;
    @Autowired StringRedisTemplate redis;
    @Autowired OAuthSignupTokenStore signupTokens;
    @Autowired UserService userService;
    @MockitoBean KakaoOAuthClient kakao;
    @MockitoBean VerificationMailClient mailClient;

    private final JsonMapper json = JsonMapper.builder().build();

    @BeforeEach
    void setUp() {
        jdbc.update("DELETE FROM email_verifications WHERE email LIKE '%@signup.test'");
        jdbc.update(
                "DELETE FROM user_information WHERE user_id IN"
                        + " (SELECT user_id FROM users WHERE email LIKE '%@signup.test')");
        jdbc.update("DELETE FROM users WHERE email LIKE '%@signup.test'");
        Set<String> keys = redis.keys("oauth-signup*");
        if (keys != null && !keys.isEmpty()) redis.delete(keys);
        when(kakao.provider()).thenReturn(AuthProvider.KAKAO);
    }

    // ── AUTH-09 ──────────────────────────────────────────

    @Test
    void 번호표로_가입하면_201_비밀번호_없는_소셜_회원_바로_로그인() throws Exception {
        String token = issue("su-kk-1");

        String accessToken =
                json.readTree(
                                signup(Map.of("signupToken", token))
                                        .andExpect(status().isCreated())
                                        .andExpect(jsonPath("$.data.expiresIn").value(1800))
                                        .andExpect(
                                                jsonPath("$.data.onboardingCompleted").value(false))
                                        .andReturn()
                                        .getResponse()
                                        .getContentAsString())
                        .at("/data/accessToken")
                        .asString();

        Map<String, Object> user = jdbc.queryForMap("SELECT * FROM users WHERE email = ?", EMAIL);
        assertThat(user.get("provider")).isEqualTo("KAKAO");
        assertThat(user.get("provider_user_id")).isEqualTo("su-kk-1");
        assertThat(user.get("password_hash")).isNull();
        assertThat(user.get("username")).isEqualTo("루미");
        assertThat(user.get("email_verified_at")).isNotNull();
        Map<String, Object> info =
                jdbc.queryForMap(
                        "SELECT gender, age_group FROM user_information WHERE user_id = ?",
                        user.get("user_id"));
        assertThat(info)
                .containsEntry("gender", "FEMALE")
                .containsEntry("age_group", "EARLY_TWENTIES");
        assertThat(jwtProvider.parse(accessToken))
                .contains(new AuthUser((Integer) user.get("user_id"), "USER"));
        // 번호표는 1회용 — 꺼내면서 지웠다
        assertThat(redis.keys("oauth-signup*")).isEmpty();
    }

    @Test
    void 가입한_뒤_같은_카카오_계정으로_오면_AUTH_08_은_LOGIN() throws Exception {
        signup(Map.of("signupToken", issue("su-kk-1"))).andExpect(status().isCreated());
        when(kakao.fetchUser(any(), any()))
                .thenReturn(new OAuthUserInfo("su-kk-1", EMAIL, true, "루미"));

        post("/api/auth/oauth/kakao", Map.of("code", "c"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.status").value("LOGIN"));
    }

    @Test
    void 같은_번호표를_두_번_쓰거나_없는_번호표면_400() throws Exception {
        String token = issue("su-kk-1");
        signup(Map.of("signupToken", token)).andExpect(status().isCreated());

        signup(Map.of("signupToken", token)).andExpect(error(400, "OAUTH_SIGNUP_TOKEN_INVALID"));
        signup(Map.of("signupToken", "nope")).andExpect(error(400, "OAUTH_SIGNUP_TOKEN_INVALID"));
    }

    @Test
    void 입력값이_틀리면_400_번호표는_남아_다시_쓸_수_있다() throws Exception {
        String token = issue("su-kk-1");

        signup(Map.of("signupToken", token, "termsAgreed", false))
                .andExpect(error(400, "VALIDATION_ERROR"))
                .andExpect(jsonPath("$.error.fields[0].field").value("termsAgreed"));
        signup(Map.of("signupToken", token, "username", "   "))
                .andExpect(error(400, "VALIDATION_ERROR"));

        assertThat(redis.hasKey("oauth-signup:" + sha256(token))).isTrue();
        signup(Map.of("signupToken", token)).andExpect(status().isCreated());
    }

    @Test
    void 번호표_발급_뒤_같은_이메일이_먼저_가입했으면_409() throws Exception {
        String token = issue("su-kk-1");
        insertEmailUser(EMAIL);

        signup(Map.of("signupToken", token)).andExpect(error(409, "EMAIL_ALREADY_EXISTS"));
        assertThat(
                        jdbc.queryForObject(
                                "SELECT count(*) FROM users WHERE email = ?", Integer.class, EMAIL))
                .isEqualTo(1);
    }

    // ── 소셜 회원 비밀번호 차단 (#86) ───────────────────────

    @Test
    void 소셜_회원은_이메일_로그인_401() throws Exception {
        signup(Map.of("signupToken", issue("su-kk-1"))).andExpect(status().isCreated());

        post("/api/auth/login", Map.of("email", EMAIL, "password", "loom1234!"))
                .andExpect(error(401, "UNAUTHORIZED"));
    }

    @Test
    void 소셜_회원의_비밀번호_찾기_메일은_409_보내지_않는다() throws Exception {
        signup(Map.of("signupToken", issue("su-kk-1"))).andExpect(status().isCreated());

        post("/api/auth/email-verifications", Map.of("email", EMAIL, "purpose", "PASSWORD_RESET"))
                .andExpect(error(409, "SOCIAL_ACCOUNT"))
                .andExpect(
                        jsonPath("$.error.message")
                                .value("카카오로 가입한 계정이라 비밀번호가 없어요. 카카오로 로그인해주세요."));
        assertThat(
                        jdbc.queryForObject(
                                "SELECT count(*) FROM email_verifications WHERE email = ?",
                                Integer.class,
                                EMAIL))
                .isZero();
        verifyNoInteractions(mailClient);
    }

    @Test
    void 소셜_회원의_비밀번호_재설정은_409() throws Exception {
        signup(Map.of("signupToken", issue("su-kk-1"))).andExpect(status().isCreated());

        assertThatThrownBy(() -> userService.resetPassword(EMAIL, "hash", LocalDateTime.now()))
                .isInstanceOf(BusinessException.class)
                .extracting(e -> ((BusinessException) e).getErrorCode())
                .isEqualTo(ErrorCode.SOCIAL_ACCOUNT);
        assertThat(
                        jdbc.queryForObject(
                                "SELECT password_hash FROM users WHERE email = ?",
                                String.class,
                                EMAIL))
                .isNull();
    }

    @Test
    void 소셜_회원의_비밀번호_변경은_409() throws Exception {
        String accessToken = accessTokenOf(signup(Map.of("signupToken", issue("su-kk-1"))));

        mockMvc.perform(
                        authorized(MockMvcRequestBuilders.put("/api/users/password"), accessToken)
                                .content(
                                        json.writeValueAsString(
                                                Map.of(
                                                        "currentPassword", "loom1234!",
                                                        "newPassword", "newpass123"))))
                .andExpect(error(409, "SOCIAL_ACCOUNT"));
    }

    @Test
    void 내_정보에_가입_방식이_나온다() throws Exception {
        String accessToken = accessTokenOf(signup(Map.of("signupToken", issue("su-kk-1"))));

        mockMvc.perform(authorized(MockMvcRequestBuilders.get("/api/users"), accessToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.provider").value("KAKAO"))
                .andExpect(jsonPath("$.data.email").value(EMAIL));
    }

    // ── helpers ──────────────────────────────────────────

    private String issue(String providerUserId) {
        return signupTokens.issue(
                new SignupClaim(AuthProvider.KAKAO, providerUserId, EMAIL, "카카오닉"));
    }

    private ResultActions signup(Map<String, ?> overrides) throws Exception {
        Map<String, Object> body = new HashMap<>();
        body.put("username", "루미");
        body.put("gender", "FEMALE");
        body.put("ageGroup", "EARLY_TWENTIES");
        body.put("termsAgreed", true);
        body.putAll(overrides);
        return post("/api/auth/oauth/signup", body);
    }

    private String accessTokenOf(ResultActions result) throws Exception {
        return json.readTree(result.andReturn().getResponse().getContentAsString())
                .at("/data/accessToken")
                .asString();
    }

    private ResultActions post(String uri, Map<String, ?> body) throws Exception {
        return mockMvc.perform(
                MockMvcRequestBuilders.post(uri)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(json.writeValueAsString(body)));
    }

    private static MockHttpServletRequestBuilder authorized(
            MockHttpServletRequestBuilder request, String accessToken) {
        return request.header(HttpHeaders.AUTHORIZATION, "Bearer " + accessToken)
                .contentType(MediaType.APPLICATION_JSON);
    }

    private void insertEmailUser(String email) {
        jdbc.update(
                "INSERT INTO users (email, password_hash, username) VALUES (?, 'hash', '지수')",
                email);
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
