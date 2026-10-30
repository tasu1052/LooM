package com.ssafy.loom.auth.controller;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.clearInvocations;
import static org.mockito.Mockito.timeout;
import static org.mockito.Mockito.verify;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.ssafy.loom.auth.client.VerificationMailClient;
import com.ssafy.loom.global.type.Enums.VerificationPurpose;
import java.time.LocalDateTime;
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

/** AUTH-05 비밀번호 재설정을 이메일 인증(purpose=PASSWORD_RESET)부터 이어서 HTTP → DB 까지. */
@SpringBootTest
@AutoConfigureMockMvc
class PasswordResetApiTest {

    private static final String EMAIL = "reset@verify.test";
    private static final String OLD_PASSWORD = "loom1234!";
    private static final String NEW_PASSWORD = "newloom5678";

    @Autowired MockMvc mockMvc;
    @Autowired JdbcTemplate jdbc;
    @Autowired PasswordEncoder passwordEncoder;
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

    @Test
    void 인증_후_재설정하면_204_새_비밀번호로만_로그인된다() throws Exception {
        insertUser(EMAIL);
        String token = verifiedToken(EMAIL, VerificationPurpose.PASSWORD_RESET);

        reset(" Reset@Verify.TEST ", NEW_PASSWORD, token)
                .andExpect(status().isNoContent())
                .andExpect(content().string(""));

        login(EMAIL, NEW_PASSWORD).andExpect(status().isOk());
        login(EMAIL, OLD_PASSWORD).andExpect(error(401, "UNAUTHORIZED"));
        assertThat(consumedAt(EMAIL)).isNotNull();
    }

    @Test
    void 같은_토큰으로_다시_재설정하면_400() throws Exception {
        insertUser(EMAIL);
        String token = verifiedToken(EMAIL, VerificationPurpose.PASSWORD_RESET);
        reset(EMAIL, NEW_PASSWORD, token).andExpect(status().isNoContent());

        reset(EMAIL, "another123", token).andExpect(error(400, "VERIFICATION_FAILED"));
        login(EMAIL, NEW_PASSWORD).andExpect(status().isOk());
    }

    @Test
    void 가입용_토큰_틀린_토큰_다른_이메일_토큰은_400() throws Exception {
        // SIGNUP 인증은 미가입일 때만 되므로 토큰을 먼저 받고 가입시킨다
        String signupToken = verifiedToken(EMAIL, VerificationPurpose.SIGNUP);
        insertUser(EMAIL);
        insertUser("other@verify.test");
        String othersToken = verifiedToken("other@verify.test", VerificationPurpose.PASSWORD_RESET);

        reset(EMAIL, NEW_PASSWORD, signupToken).andExpect(error(400, "VERIFICATION_FAILED"));
        reset(EMAIL, NEW_PASSWORD, "not-the-token").andExpect(error(400, "VERIFICATION_FAILED"));
        reset(EMAIL, NEW_PASSWORD, othersToken).andExpect(error(400, "VERIFICATION_FAILED"));
        login(EMAIL, OLD_PASSWORD).andExpect(status().isOk());
    }

    @Test
    void 새_비밀번호_형식이_틀리면_400_토큰은_그대로() throws Exception {
        insertUser(EMAIL);
        String token = verifiedToken(EMAIL, VerificationPurpose.PASSWORD_RESET);

        for (String password : new String[] {"short1a", "onlyletters", "12345678", "has space1"}) {
            reset(EMAIL, password, token)
                    .andExpect(error(400, "VALIDATION_ERROR"))
                    .andExpect(jsonPath("$.error.fields[0].field").value("newPassword"));
        }
        assertThat(consumedAt(EMAIL)).isNull();
        reset(EMAIL, NEW_PASSWORD, token).andExpect(status().isNoContent());
    }

    @Test
    void 인증_뒤_탈퇴했으면_404_토큰_사용은_되돌린다() throws Exception {
        insertUser(EMAIL);
        String token = verifiedToken(EMAIL, VerificationPurpose.PASSWORD_RESET);
        jdbc.update("UPDATE users SET deleted_at = now() WHERE email = ?", EMAIL);

        reset(EMAIL, NEW_PASSWORD, token).andExpect(error(404, "RESOURCE_NOT_FOUND"));
        assertThat(consumedAt(EMAIL)).isNull();
    }

    // ── helpers ──────────────────────────────────────────

    /** AUTH-01 → 메일로 간 코드 → AUTH-02 로 verificationToken 받기 */
    private String verifiedToken(String email, VerificationPurpose purpose) throws Exception {
        post("/api/auth/email-verifications", Map.of("email", email, "purpose", purpose.name()))
                .andExpect(status().isAccepted());
        ArgumentCaptor<String> code = ArgumentCaptor.forClass(String.class);
        verify(mailClient, timeout(3000)).send(eq(email), eq(purpose), code.capture());
        clearInvocations(mailClient);
        String body =
                post(
                                "/api/auth/email-verifications/confirm",
                                Map.of(
                                        "email",
                                        email,
                                        "purpose",
                                        purpose.name(),
                                        "code",
                                        code.getValue()))
                        .andExpect(status().isOk())
                        .andReturn()
                        .getResponse()
                        .getContentAsString();
        return json.readTree(body).at("/data/verificationToken").asString();
    }

    private ResultActions reset(String email, String newPassword, String token) throws Exception {
        return post(
                "/api/auth/password-reset",
                Map.of("email", email, "newPassword", newPassword, "verificationToken", token));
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

    private void insertUser(String email) {
        jdbc.update(
                "INSERT INTO users (email, password_hash, username) VALUES (?, ?, ?)",
                email,
                passwordEncoder.encode(OLD_PASSWORD),
                "tester");
    }

    private LocalDateTime consumedAt(String email) {
        return jdbc.queryForObject(
                "SELECT consumed_at FROM email_verifications WHERE email = ? AND verified_at IS NOT"
                        + " NULL ORDER BY created_at DESC LIMIT 1",
                LocalDateTime.class,
                email);
    }

    private static ResultMatcher error(int httpStatus, String code) {
        return result -> {
            status().is(httpStatus).match(result);
            jsonPath("$.error.code").value(code).match(result);
        };
    }
}
