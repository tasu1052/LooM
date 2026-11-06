package com.ssafy.loom.auth.controller;

import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.containsString;
import static org.hamcrest.Matchers.startsWith;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.ssafy.loom.auth.client.oauth.KakaoOAuthClient;
import com.ssafy.loom.auth.client.oauth.OAuthUserInfo;
import com.ssafy.loom.auth.service.OAuthSignupTokenStore;
import com.ssafy.loom.auth.service.OAuthSignupTokenStore.SignupClaim;
import com.ssafy.loom.global.security.AuthUser;
import com.ssafy.loom.global.security.JwtProvider;
import com.ssafy.loom.global.type.Enums.AuthProvider;
import jakarta.servlet.http.Cookie;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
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
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;
import org.springframework.test.web.servlet.ResultActions;
import org.springframework.test.web.servlet.ResultMatcher;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;
import org.springframework.test.web.servlet.request.MockMvcRequestBuilders;
import tools.jackson.databind.json.JsonMapper;

/** AUTH-06 refresh 재발급 · 로그인 쿠키 발급 · 비밀번호 변경 시 전체 폐기를 HTTP → DB · 테스트 Redis 까지 (#87). */
@SpringBootTest
@AutoConfigureMockMvc
class RefreshApiTest {

    private static final String EMAIL = "me@refresh.test";
    private static final String PASSWORD = "loom1234!";

    @Autowired MockMvc mockMvc;
    @Autowired JdbcTemplate jdbc;
    @Autowired JwtProvider jwtProvider;
    @Autowired StringRedisTemplate redis;
    @Autowired PasswordEncoder passwordEncoder;
    @Autowired OAuthSignupTokenStore signupTokens;
    @MockitoBean KakaoOAuthClient kakao;

    private final JsonMapper json = JsonMapper.builder().build();

    @BeforeEach
    void setUp() {
        jdbc.update(
                "DELETE FROM user_information WHERE user_id IN"
                        + " (SELECT user_id FROM users WHERE email LIKE '%@refresh.test')");
        jdbc.update("DELETE FROM users WHERE email LIKE '%@refresh.test'");
        for (String pattern : new String[] {"refresh*", "user-families*", "oauth-signup*"}) {
            Set<String> keys = redis.keys(pattern);
            if (keys != null && !keys.isEmpty()) redis.delete(keys);
        }
        when(kakao.provider()).thenReturn(AuthProvider.KAKAO);
    }

    // ── 쿠키 발급 ─────────────────────────────────────────

    @Test
    void 이메일_로그인하면_HttpOnly_refresh_쿠키_14일() throws Exception {
        int userId = insertEmailUser();

        MvcResult result = login(true).andExpect(status().isOk()).andReturn();

        String setCookie = result.getResponse().getHeader(HttpHeaders.SET_COOKIE);
        assertThat(setCookie)
                .startsWith("loom_refresh=")
                .contains(
                        "Path=/api/auth",
                        "Max-Age=1209600",
                        "HttpOnly",
                        "Secure",
                        "SameSite=Strict");
        String token = cookieValue(result);
        // 원문이 아니라 해시만 키로 둔다
        assertThat(redis.hasKey("refresh:" + sha256(token))).isTrue();
        assertThat(redis.keys("*" + token + "*")).isEmpty();
        assertThat(redis.getExpire("refresh:" + sha256(token))).isBetween(1209500L, 1209600L);
        assertThat(redis.opsForSet().size("user-families:" + userId)).isEqualTo(1);
        // access 는 지금처럼 body
        assertThat(result.getResponse().getContentAsString()).contains("accessToken");
    }

    @Test
    void 소셜_로그인_LOGIN_과_소셜_가입도_refresh_쿠키를_준다() throws Exception {
        String signupToken =
                signupTokens.issue(
                        new SignupClaim(AuthProvider.KAKAO, "rf-kk-1", "kk@refresh.test", "루미"));
        Map<String, Object> body =
                Map.of(
                        "signupToken", signupToken,
                        "username", "루미",
                        "gender", "FEMALE",
                        "ageGroup", "EARLY_TWENTIES",
                        "termsAgreed", true);
        post("/api/auth/oauth/signup", body)
                .andExpect(status().isCreated())
                .andExpect(header().string(HttpHeaders.SET_COOKIE, startsWith("loom_refresh=")));

        when(kakao.fetchUser(any(), any()))
                .thenReturn(new OAuthUserInfo("rf-kk-1", "kk@refresh.test", true, "루미"));
        post("/api/auth/oauth/kakao", Map.of("code", "c"))
                .andExpect(jsonPath("$.data.status").value("LOGIN"))
                .andExpect(header().string(HttpHeaders.SET_COOKIE, startsWith("loom_refresh=")));
    }

    @Test
    void SIGNUP_REQUIRED_에는_쿠키가_없다() throws Exception {
        when(kakao.fetchUser(any(), any()))
                .thenReturn(new OAuthUserInfo("rf-new", "new@refresh.test", true, null));

        post("/api/auth/oauth/kakao", Map.of("code", "c"))
                .andExpect(jsonPath("$.data.status").value("SIGNUP_REQUIRED"))
                .andExpect(header().doesNotExist(HttpHeaders.SET_COOKIE));
    }

    // ── AUTH-06 ──────────────────────────────────────────

    @Test
    void 재발급하면_새_access_와_새_쿠키_이전_쿠키는_회전됨() throws Exception {
        int userId = insertEmailUser();
        String first = cookieValue(login().andReturn());

        MvcResult result =
                refresh(first)
                        .andExpect(status().isOk())
                        .andExpect(jsonPath("$.data.expiresIn").value(1800))
                        .andExpect(jsonPath("$.data.onboardingCompleted").value(false))
                        .andReturn();

        String second = cookieValue(result);
        assertThat(second).isNotEqualTo(first);
        String access =
                json.readTree(result.getResponse().getContentAsString())
                        .at("/data/accessToken")
                        .asString();
        assertThat(jwtProvider.parse(access)).contains(new AuthUser(userId, "USER"));
        assertThat(redis.opsForHash().get("refresh:" + sha256(first), "rotatedAt")).isNotNull();
        // 새 쿠키로 다시 재발급된다
        refresh(second).andExpect(status().isOk());
    }

    @Test
    void 회전_10초_안에_이전_쿠키가_오면_401_쿠키는_건드리지_않고_family_유지() throws Exception {
        insertEmailUser();
        String first = cookieValue(login().andReturn());
        String second = cookieValue(refresh(first).andReturn());

        refresh(first)
                .andExpect(error(401, "UNAUTHORIZED"))
                .andExpect(header().doesNotExist(HttpHeaders.SET_COOKIE));
        refresh(second).andExpect(status().isOk());
    }

    @Test
    void 회전_10초_뒤에_이전_쿠키가_오면_탈취로_보고_family_전체_폐기() throws Exception {
        insertEmailUser();
        String first = cookieValue(login().andReturn());
        String second = cookieValue(refresh(first).andReturn());
        // 회전 시각을 11초 전으로 돌린다
        redis.opsForHash()
                .put(
                        "refresh:" + sha256(first),
                        "rotatedAt",
                        String.valueOf(System.currentTimeMillis() - 11_000));

        refresh(first)
                .andExpect(error(401, "UNAUTHORIZED"))
                .andExpect(header().string(HttpHeaders.SET_COOKIE, containsString("Max-Age=0")));
        // 같은 family 의 새 쿠키도 죽었다
        refresh(second).andExpect(error(401, "UNAUTHORIZED"));
    }

    @Test
    void 헤더_쿠키가_없거나_모르는_쿠키면_401() throws Exception {
        insertEmailUser();
        String token = cookieValue(login().andReturn());

        mockMvc.perform(
                        MockMvcRequestBuilders.post("/api/auth/refresh")
                                .cookie(new Cookie("loom_refresh", token)))
                .andExpect(error(401, "UNAUTHORIZED"));
        mockMvc.perform(
                        MockMvcRequestBuilders.post("/api/auth/refresh")
                                .header("X-Loom-Client", "web"))
                .andExpect(error(401, "UNAUTHORIZED"));
        refresh("not-a-token")
                .andExpect(error(401, "UNAUTHORIZED"))
                .andExpect(header().string(HttpHeaders.SET_COOKIE, containsString("Max-Age=0")));
        // 헤더 없는 요청은 토큰을 소모하지 않았다
        refresh(token).andExpect(status().isOk());
    }

    @Test
    void 탈퇴한_회원이면_401_과_쿠키_삭제() throws Exception {
        int userId = insertEmailUser();
        String token = cookieValue(login().andReturn());
        jdbc.update("UPDATE users SET deleted_at = now() WHERE user_id = ?", userId);

        refresh(token)
                .andExpect(error(401, "UNAUTHORIZED"))
                .andExpect(header().string(HttpHeaders.SET_COOKIE, containsString("Max-Age=0")));
    }

    @Test
    void 비밀번호를_바꾸면_모든_기기의_refresh_가_폐기된다() throws Exception {
        insertEmailUser();
        MvcResult laptop = login().andReturn();
        String phone = cookieValue(login().andReturn());
        String access =
                json.readTree(laptop.getResponse().getContentAsString())
                        .at("/data/accessToken")
                        .asString();

        mockMvc.perform(
                        MockMvcRequestBuilders.put("/api/users/password")
                                .header(HttpHeaders.AUTHORIZATION, "Bearer " + access)
                                .contentType(MediaType.APPLICATION_JSON)
                                .content(
                                        json.writeValueAsString(
                                                Map.of(
                                                        "currentPassword",
                                                        PASSWORD,
                                                        "newPassword",
                                                        "newpass123"))))
                .andExpect(status().isNoContent());

        refresh(cookieValue(laptop)).andExpect(error(401, "UNAUTHORIZED"));
        refresh(phone).andExpect(error(401, "UNAUTHORIZED"));
    }

    // ── AUTH-07 로그아웃 ──────────────────────────────────

    @Test
    void 로그아웃하면_204_쿠키_삭제_family_폐기_이후_재발급_401() throws Exception {
        insertEmailUser();
        String token = cookieValue(login().andReturn());
        String family = familyOf(token);

        logout(token, true)
                .andExpect(status().isNoContent())
                .andExpect(header().string(HttpHeaders.SET_COOKIE, containsString("Max-Age=0")));

        assertThat(redis.hasKey("refresh-family:" + family)).isFalse();
        refresh(token).andExpect(error(401, "UNAUTHORIZED"));
    }

    @Test
    void 로그아웃해도_다른_기기는_유지된다() throws Exception {
        insertEmailUser();
        String laptop = cookieValue(login().andReturn());
        String phone = cookieValue(login().andReturn());

        logout(laptop, true).andExpect(status().isNoContent());

        refresh(laptop).andExpect(error(401, "UNAUTHORIZED"));
        refresh(phone).andExpect(status().isOk());
    }

    @Test
    void 쿠키가_없거나_모르는_토큰이어도_204_두_번째_요청도_204() throws Exception {
        insertEmailUser();
        String token = cookieValue(login().andReturn());

        logout(null, true).andExpect(status().isNoContent());
        logout("broken-token", true).andExpect(status().isNoContent());
        logout(token, true).andExpect(status().isNoContent());
        logout(token, true).andExpect(status().isNoContent());
    }

    @Test
    void 헤더가_없으면_쿠키만_지우고_family_는_유지한다() throws Exception {
        insertEmailUser();
        String token = cookieValue(login().andReturn());

        logout(token, false)
                .andExpect(status().isNoContent())
                .andExpect(header().string(HttpHeaders.SET_COOKIE, containsString("Max-Age=0")));

        assertThat(redis.hasKey("refresh-family:" + familyOf(token))).isTrue();
    }

    // ── 로그인 유지 (#90) ─────────────────────────────────

    @Test
    void 로그인_유지를_안_하면_세션_쿠키라_Max_Age_가_없다() throws Exception {
        insertEmailUser();

        String setCookie = login().andReturn().getResponse().getHeader(HttpHeaders.SET_COOKIE);

        assertThat(setCookie).contains("HttpOnly", "Path=/api/auth").doesNotContain("Max-Age");
    }

    @Test
    void 재발급해도_로그인_유지_선택을_이어받는다() throws Exception {
        insertEmailUser();
        String session = cookieValue(login().andReturn());
        String remembered = cookieValue(login(true).andReturn());

        MvcResult sessionResult = refresh(session).andExpect(status().isOk()).andReturn();
        MvcResult rememberedResult = refresh(remembered).andExpect(status().isOk()).andReturn();

        assertThat(sessionResult.getResponse().getHeader(HttpHeaders.SET_COOKIE))
                .doesNotContain("Max-Age");
        assertThat(rememberedResult.getResponse().getHeader(HttpHeaders.SET_COOKIE))
                .contains("Max-Age=1209600");
        // 두 번째 회전까지 이어진다
        MvcResult second =
                refresh(cookieValue(sessionResult)).andExpect(status().isOk()).andReturn();
        assertThat(second.getResponse().getHeader(HttpHeaders.SET_COOKIE))
                .doesNotContain("Max-Age");
    }

    @Test
    void 필드_도입_전에_발급한_토큰은_14일_쿠키로_재발급한다() throws Exception {
        insertEmailUser();
        String token = cookieValue(login(true).andReturn());
        redis.opsForHash().delete("refresh:" + sha256(token), "remember");

        refresh(token)
                .andExpect(status().isOk())
                .andExpect(
                        header().string(HttpHeaders.SET_COOKIE, containsString("Max-Age=1209600")));
    }

    @Test
    void 소셜_로그인과_소셜_가입도_rememberMe_를_따른다() throws Exception {
        String signupToken =
                signupTokens.issue(
                        new SignupClaim(AuthProvider.KAKAO, "rf-kk-2", "rm@refresh.test", "루미"));
        MvcResult signup =
                post(
                                "/api/auth/oauth/signup",
                                Map.of(
                                        "signupToken",
                                        signupToken,
                                        "username",
                                        "루미",
                                        "gender",
                                        "FEMALE",
                                        "ageGroup",
                                        "EARLY_TWENTIES",
                                        "termsAgreed",
                                        true,
                                        "rememberMe",
                                        true))
                        .andExpect(status().isCreated())
                        .andReturn();
        assertThat(signup.getResponse().getHeader(HttpHeaders.SET_COOKIE))
                .contains("Max-Age=1209600");

        when(kakao.fetchUser(any(), any()))
                .thenReturn(new OAuthUserInfo("rf-kk-2", "rm@refresh.test", true, "루미"));
        MvcResult noRemember = post("/api/auth/oauth/kakao", Map.of("code", "c")).andReturn();
        MvcResult remember =
                post("/api/auth/oauth/kakao", Map.of("code", "c", "rememberMe", true)).andReturn();
        assertThat(noRemember.getResponse().getHeader(HttpHeaders.SET_COOKIE))
                .doesNotContain("Max-Age");
        assertThat(remember.getResponse().getHeader(HttpHeaders.SET_COOKIE))
                .contains("Max-Age=1209600");
    }

    // ── helpers ──────────────────────────────────────────

    private int insertEmailUser() {
        return jdbc.queryForObject(
                "INSERT INTO users (email, password_hash, username) VALUES (?, ?, '지수') RETURNING user_id",
                Integer.class,
                EMAIL,
                passwordEncoder.encode(PASSWORD));
    }

    private ResultActions login() throws Exception {
        return login(false);
    }

    private ResultActions login(boolean rememberMe) throws Exception {
        return post(
                "/api/auth/login",
                Map.of("email", EMAIL, "password", PASSWORD, "rememberMe", rememberMe));
    }

    private ResultActions refresh(String token) throws Exception {
        MockHttpServletRequestBuilder request =
                MockMvcRequestBuilders.post("/api/auth/refresh")
                        .header("X-Loom-Client", "web")
                        .cookie(new Cookie("loom_refresh", token));
        return mockMvc.perform(request);
    }

    private ResultActions logout(String token, boolean withHeader) throws Exception {
        MockHttpServletRequestBuilder request = MockMvcRequestBuilders.post("/api/auth/logout");
        if (withHeader) request.header("X-Loom-Client", "web");
        if (token != null) request.cookie(new Cookie("loom_refresh", token));
        return mockMvc.perform(request);
    }

    private String familyOf(String token) throws Exception {
        return (String) redis.opsForHash().get("refresh:" + sha256(token), "familyId");
    }

    private ResultActions post(String uri, Map<String, ?> body) throws Exception {
        return mockMvc.perform(
                MockMvcRequestBuilders.post(uri)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(json.writeValueAsString(body)));
    }

    private static String cookieValue(MvcResult result) {
        String setCookie = result.getResponse().getHeader(HttpHeaders.SET_COOKIE);
        assertThat(setCookie).isNotNull().startsWith("loom_refresh=");
        return setCookie.substring("loom_refresh=".length(), setCookie.indexOf(';'));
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
