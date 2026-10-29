package com.ssafy.loom.auth.controller;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.clearInvocations;
import static org.mockito.Mockito.timeout;
import static org.mockito.Mockito.verify;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.ssafy.loom.auth.client.VerificationMailClient;
import com.ssafy.loom.global.security.AuthUser;
import com.ssafy.loom.global.security.JwtProvider;
import com.ssafy.loom.global.type.Enums.VerificationPurpose;
import java.time.LocalDateTime;
import java.util.HashMap;
import java.util.Map;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;
import org.springframework.test.web.servlet.ResultMatcher;
import org.springframework.test.web.servlet.request.MockMvcRequestBuilders;
import tools.jackson.databind.json.JsonMapper;

/** AUTH-03 회원가입 · AUTH-04 로그인을 이메일 인증부터 이어서 HTTP → DB 까지. */
@SpringBootTest
@AutoConfigureMockMvc
class AuthApiTest {

    private static final String EMAIL = "signup@verify.test";
    private static final String PASSWORD = "loom1234!";

    @Autowired MockMvc mockMvc;
    @Autowired JdbcTemplate jdbc;
    @Autowired PasswordEncoder passwordEncoder;
    @Autowired JwtProvider jwtProvider;
    @MockitoBean VerificationMailClient mailClient;

    private final JsonMapper json = JsonMapper.builder().build();

    @BeforeEach
    void cleanUp() {
        jdbc.update("DELETE FROM email_verifications");
        jdbc.update(
                "DELETE FROM user_information WHERE user_id IN"
                        + " (SELECT user_id FROM users WHERE email LIKE '%@verify.test')");
        jdbc.update("DELETE FROM users WHERE email LIKE '%@verify.test'");
        clearInvocations(mailClient);
    }

    // ── AUTH-03 ──────────────────────────────────────────

    @Test
    void 인증_후_가입하면_201_BCrypt_저장_토큰은_사용_처리() throws Exception {
        String token = verifiedToken(EMAIL);

        int userId =
                json.readTree(
                                signup(Map.of("verificationToken", token))
                                        .andExpect(status().isCreated())
                                        .andExpect(jsonPath("$.data.accessToken").doesNotExist())
                                        .andReturn()
                                        .getResponse()
                                        .getContentAsString())
                        .at("/data/userId")
                        .asInt();

        Map<String, Object> user =
                jdbc.queryForMap("SELECT * FROM users WHERE user_id = ?", userId);
        assertThat(user.get("email")).isEqualTo(EMAIL);
        assertThat(user.get("username")).isEqualTo("지수");
        assertThat(user.get("role")).isEqualTo("USER");
        assertThat(user.get("email_verified_at")).isNotNull();
        assertThat(user.get("onboarding_completed_at")).isNull();
        String hash = (String) user.get("password_hash");
        assertThat(hash).isNotEqualTo(PASSWORD).startsWith("$2");
        assertThat(passwordEncoder.matches(PASSWORD, hash)).isTrue();

        Map<String, Object> info =
                jdbc.queryForMap("SELECT * FROM user_information WHERE user_id = ?", userId);
        assertThat(info.get("gender")).isEqualTo("FEMALE");
        assertThat(info.get("age_group")).isEqualTo("EARLY_TWENTIES");
        assertThat(info.get("height_cm")).isNull();

        assertThat(
                        jdbc.queryForObject(
                                "SELECT consumed_at FROM email_verifications WHERE email = ?",
                                LocalDateTime.class,
                                EMAIL))
                .isNotNull();
    }

    @Test
    void 같은_토큰으로_다시_가입하면_400() throws Exception {
        String token = verifiedToken(EMAIL);
        signup(Map.of("verificationToken", token)).andExpect(status().isCreated());

        signup(Map.of("verificationToken", token)).andExpect(error(400, "VERIFICATION_FAILED"));
    }

    @Test
    void 토큰이_틀리거나_없거나_다른_이메일_것이면_400() throws Exception {
        String othersToken = verifiedToken("other@verify.test");
        verifiedToken(EMAIL);

        signup(Map.of("verificationToken", "not-the-token"))
                .andExpect(error(400, "VERIFICATION_FAILED"));
        signup(Map.of("verificationToken", othersToken))
                .andExpect(error(400, "VERIFICATION_FAILED"));
        signup(Map.of("email", "nobody@verify.test", "verificationToken", othersToken))
                .andExpect(error(400, "VERIFICATION_FAILED"));
        assertThat(userCount()).isZero();
    }

    @Test
    void 토큰이_10분_지났으면_400() throws Exception {
        String token = verifiedToken(EMAIL);
        jdbc.update(
                "UPDATE email_verifications SET expires_at = expires_at - interval '601 seconds'");

        signup(Map.of("verificationToken", token)).andExpect(error(400, "VERIFICATION_FAILED"));
    }

    @Test
    void 인증_뒤_같은_이메일이_먼저_가입됐으면_409_토큰은_되살아난다() throws Exception {
        String token = verifiedToken(EMAIL);
        insertUser(EMAIL, null);

        signup(Map.of("verificationToken", token)).andExpect(error(409, "EMAIL_ALREADY_EXISTS"));
        // 가입이 실패했으니 토큰 사용 처리도 되돌려졌다
        assertThat(
                        jdbc.queryForObject(
                                "SELECT consumed_at FROM email_verifications WHERE email = ?",
                                LocalDateTime.class,
                                EMAIL))
                .isNull();
    }

    @Test
    void 형식이_틀리면_400_VALIDATION_ERROR() throws Exception {
        String token = verifiedToken(EMAIL);

        for (String password : new String[] {"short1a", "onlyletters", "12345678", "has space1"}) {
            signup(Map.of("password", password, "verificationToken", token))
                    .andExpect(error(400, "VALIDATION_ERROR"))
                    .andExpect(jsonPath("$.error.fields[0].field").value("password"));
        }
        signup(Map.of("username", "   ", "verificationToken", token))
                .andExpect(error(400, "VALIDATION_ERROR"));
        signup(Map.of("username", "가".repeat(51), "verificationToken", token))
                .andExpect(error(400, "VALIDATION_ERROR"));
        signup(Map.of("termsAgreed", false, "verificationToken", token))
                .andExpect(error(400, "VALIDATION_ERROR"));
        signup(Map.of("ageGroup", "TWENTIES", "verificationToken", token))
                .andExpect(error(400, "VALIDATION_ERROR"));
        // 형식 오류에는 토큰을 쓰지 않는다 → 고쳐서 다시 보내면 가입된다
        signup(Map.of("verificationToken", token)).andExpect(status().isCreated());
    }

    // ── AUTH-04 ──────────────────────────────────────────

    @Test
    void 가입한_계정으로_로그인하면_200_토큰_sub_는_userId() throws Exception {
        signup(Map.of("verificationToken", verifiedToken(EMAIL))).andExpect(status().isCreated());
        Integer userId =
                jdbc.queryForObject(
                        "SELECT user_id FROM users WHERE email = ?", Integer.class, EMAIL);

        String body =
                login(" Signup@Verify.TEST ", PASSWORD)
                        .andExpect(status().isOk())
                        .andExpect(jsonPath("$.data.expiresIn").value(1800))
                        .andExpect(jsonPath("$.data.onboardingCompleted").value(false))
                        .andReturn()
                        .getResponse()
                        .getContentAsString();

        String accessToken = json.readTree(body).at("/data/accessToken").asString();
        assertThat(jwtProvider.parse(accessToken)).contains(new AuthUser(userId, "USER"));
    }

    @Test
    void 비밀번호_불일치_없는_이메일_탈퇴_회원은_모두_같은_401() throws Exception {
        insertUser(EMAIL, null);
        insertUser("left@verify.test", LocalDateTime.now());

        String wrongPassword =
                login(EMAIL, "wrong1234")
                        .andExpect(error(401, "UNAUTHORIZED"))
                        .andReturn()
                        .getResponse()
                        .getContentAsString();
        String unknown =
                login("nobody@verify.test", PASSWORD)
                        .andExpect(error(401, "UNAUTHORIZED"))
                        .andReturn()
                        .getResponse()
                        .getContentAsString();
        login("left@verify.test", PASSWORD).andExpect(error(401, "UNAUTHORIZED"));

        assertThat(json.readTree(wrongPassword).at("/error/message"))
                .isEqualTo(json.readTree(unknown).at("/error/message"));
    }

    @Test
    void 로그인_필드가_비면_400() throws Exception {
        post("/api/auth/login", Map.of("email", EMAIL)).andExpect(error(400, "VALIDATION_ERROR"));
        login("not-an-email", PASSWORD).andExpect(error(400, "VALIDATION_ERROR"));
    }

    // ── helpers ──────────────────────────────────────────

    /** AUTH-01 → 메일로 간 코드 → AUTH-02 로 verificationToken 받기 */
    private String verifiedToken(String email) throws Exception {
        post("/api/auth/email-verifications", Map.of("email", email, "purpose", "SIGNUP"))
                .andExpect(status().isAccepted());
        ArgumentCaptor<String> code = ArgumentCaptor.forClass(String.class);
        verify(mailClient, timeout(3000))
                .send(eq(email), eq(VerificationPurpose.SIGNUP), code.capture());
        String body =
                post(
                                "/api/auth/email-verifications/confirm",
                                Map.of(
                                        "email",
                                        email,
                                        "purpose",
                                        "SIGNUP",
                                        "code",
                                        code.getValue()))
                        .andExpect(status().isOk())
                        .andReturn()
                        .getResponse()
                        .getContentAsString();
        return json.readTree(body).at("/data/verificationToken").asString();
    }

    /** 기본 가입 본문에 overrides 를 덮어써서 보낸다 */
    private ResultActions signup(Map<String, Object> overrides) throws Exception {
        Map<String, Object> body = new HashMap<>();
        body.put("email", EMAIL);
        body.put("password", PASSWORD);
        body.put("username", "  지수 ");
        body.put("gender", "FEMALE");
        body.put("ageGroup", "EARLY_TWENTIES");
        body.put("termsAgreed", true);
        body.putAll(overrides);
        return post("/api/auth/signup", body);
    }

    private ResultActions login(String email, String password) throws Exception {
        return post("/api/auth/login", Map.of("email", email, "password", password));
    }

    private ResultActions post(String uri, Map<String, ?> body) throws Exception {
        return mockMvc.perform(
                MockMvcRequestBuilders.post(uri)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(json.writeValueAsString(body)));
    }

    private void insertUser(String email, LocalDateTime deletedAt) {
        jdbc.update(
                "INSERT INTO users (email, password_hash, username, deleted_at) VALUES (?, ?, ?, ?)",
                email,
                passwordEncoder.encode(PASSWORD),
                "tester",
                deletedAt);
    }

    private int userCount() {
        return jdbc.queryForObject(
                "SELECT count(*) FROM users WHERE email LIKE '%@verify.test'", Integer.class);
    }

    private static ResultMatcher error(int httpStatus, String code) {
        return result -> {
            status().is(httpStatus).match(result);
            jsonPath("$.error.code").value(code).match(result);
        };
    }
}
