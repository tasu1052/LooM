package com.ssafy.loom.auth.controller;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.clearInvocations;
import static org.mockito.Mockito.doThrow;
import static org.mockito.Mockito.reset;
import static org.mockito.Mockito.timeout;
import static org.mockito.Mockito.verify;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.ssafy.loom.auth.client.VerificationMailClient;
import com.ssafy.loom.auth.service.VerificationHasher;
import com.ssafy.loom.global.type.Enums.VerificationPurpose;
import io.micrometer.core.instrument.Counter;
import io.micrometer.core.instrument.MeterRegistry;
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
import org.springframework.mail.MailSendException;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;
import org.springframework.test.web.servlet.ResultMatcher;
import org.springframework.test.web.servlet.request.MockMvcRequestBuilders;
import tools.jackson.databind.json.JsonMapper;

/** AUTH-01 · 02 를 HTTP 부터 DB(테스트 PostgreSQL)까지. 메일 클라이언트만 mock 으로 바꿔 보낸 코드를 꺼낸다. */
@SpringBootTest
@AutoConfigureMockMvc
class EmailVerificationApiTest {

    private static final String REQUEST_URI = "/api/auth/email-verifications";
    private static final String CONFIRM_URI = "/api/auth/email-verifications/confirm";
    private static final String EMAIL = "new@verify.test";

    @Autowired MockMvc mockMvc;
    @Autowired JdbcTemplate jdbc;
    @Autowired VerificationHasher hasher;
    @MockitoBean VerificationMailClient mailClient;
    @Autowired MeterRegistry meterRegistry;

    private final JsonMapper json = JsonMapper.builder().build();

    @BeforeEach
    void cleanUp() {
        jdbc.update("DELETE FROM email_verifications");
        jdbc.update("DELETE FROM users WHERE email LIKE '%@verify.test'");
        reset(mailClient);
    }

    // ── AUTH-01 ──────────────────────────────────────────

    @Test
    void 코드_요청_202_DB_에는_HMAC_만_있다() throws Exception {
        double sentBefore = mailCount("SIGNUP", "SUCCESS");

        requestCode(EMAIL, "SIGNUP")
                .andExpect(status().isAccepted())
                .andExpect(jsonPath("$.data.expiresIn").value(300));

        String code = sentCode(EMAIL, VerificationPurpose.SIGNUP);
        Map<String, Object> row = onlyRow(EMAIL);
        assertThat(row.get("purpose")).isEqualTo("SIGNUP");
        assertThat(row.get("secret_hash")).isEqualTo(hasher.hash(code)).isNotEqualTo(code);
        assertThat(row.get("attempt_count")).isEqualTo(0);
        assertThat(awaitMailCount("SIGNUP", "SUCCESS", sentBefore + 1)).isEqualTo(sentBefore + 1);
    }

    @Test
    void 이메일은_공백_제거_소문자로_저장한다() throws Exception {
        requestCode("  New@Verify.TEST ", "SIGNUP").andExpect(status().isAccepted());

        assertThat(onlyRow(EMAIL).get("email")).isEqualTo(EMAIL);
    }

    @Test
    void 가입된_회원이면_PASSWORD_RESET_202() throws Exception {
        insertUser("member@verify.test", null);

        requestCode("member@verify.test", "PASSWORD_RESET").andExpect(status().isAccepted());
        sentCode("member@verify.test", VerificationPurpose.PASSWORD_RESET);
    }

    @Test
    void 잘못된_입력은_400_VALIDATION_ERROR() throws Exception {
        requestCode("not-an-email", "SIGNUP").andExpect(validationError());
        post(REQUEST_URI, Map.of("email", EMAIL)).andExpect(validationError());
        requestCode(EMAIL, "UNKNOWN").andExpect(validationError());
        requestCode("a".repeat(250) + "@x.io", "SIGNUP").andExpect(validationError());
    }

    @Test
    void SIGNUP_인데_가입된_이메일이면_409_탈퇴_회원도() throws Exception {
        insertUser("member@verify.test", null);
        insertUser("left@verify.test", LocalDateTime.now());

        requestCode("Member@verify.test", "SIGNUP")
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.error.code").value("EMAIL_ALREADY_EXISTS"));
        requestCode("left@verify.test", "SIGNUP").andExpect(status().isConflict());
    }

    @Test
    void PASSWORD_RESET_인데_미가입_또는_탈퇴면_404() throws Exception {
        insertUser("left@verify.test", LocalDateTime.now());

        requestCode(EMAIL, "PASSWORD_RESET")
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.error.code").value("RESOURCE_NOT_FOUND"));
        requestCode("left@verify.test", "PASSWORD_RESET").andExpect(status().isNotFound());
    }

    @Test
    void 육십초_안_재요청은_429_지나면_202_이전_코드는_무효() throws Exception {
        requestCode(EMAIL, "SIGNUP").andExpect(status().isAccepted());
        String oldCode = sentCode(EMAIL, VerificationPurpose.SIGNUP);

        requestCode(EMAIL, "SIGNUP")
                .andExpect(status().isTooManyRequests())
                .andExpect(jsonPath("$.error.code").value("RATE_LIMITED"));
        assertThat(rowCount(EMAIL)).isEqualTo(1);

        passTime(61);
        clearInvocations(mailClient);
        requestCode(EMAIL, "SIGNUP").andExpect(status().isAccepted());
        String newCode = sentCode(EMAIL, VerificationPurpose.SIGNUP);

        assertThat(rowCount(EMAIL)).isEqualTo(2);
        if (!oldCode.equals(newCode)) {
            confirm(EMAIL, "SIGNUP", oldCode).andExpect(verificationFailed());
        }
        confirm(EMAIL, "SIGNUP", newCode).andExpect(status().isOk());
    }

    @Test
    void 메일_발송이_실패해도_202() throws Exception {
        doThrow(new MailSendException("smtp down"))
                .when(mailClient)
                .send(anyString(), any(), anyString());
        double failedBefore = mailCount("SIGNUP", "FAILURE");

        requestCode(EMAIL, "SIGNUP").andExpect(status().isAccepted());

        verify(mailClient, timeout(3000)).send(eq(EMAIL), eq(VerificationPurpose.SIGNUP), any());
        assertThat(rowCount(EMAIL)).isEqualTo(1);
        // 사용자에게는 202 라 실패가 보이지 않는다 — 메트릭으로만 알 수 있어야 한다
        assertThat(awaitMailCount("SIGNUP", "FAILURE", failedBefore + 1))
                .isEqualTo(failedBefore + 1);
    }

    // ── AUTH-02 ──────────────────────────────────────────

    @Test
    void 코드가_맞으면_200_토큰은_HMAC_으로만_저장() throws Exception {
        String code = issueCode(EMAIL);

        String body =
                confirm(EMAIL, "SIGNUP", code)
                        .andExpect(status().isOk())
                        .andExpect(jsonPath("$.data.expiresIn").value(600))
                        .andReturn()
                        .getResponse()
                        .getContentAsString();
        String token = json.readTree(body).at("/data/verificationToken").asString();

        Map<String, Object> row = onlyRow(EMAIL);
        assertThat(token).hasSize(43);
        assertThat(row.get("verified_at")).isNotNull();
        assertThat(row.get("secret_hash"))
                .isEqualTo(hasher.hash(token))
                .isNotEqualTo(token)
                .isNotEqualTo(hasher.hash(code));
    }

    @Test
    void 다른_이메일이나_purpose_로는_확인할_수_없다() throws Exception {
        String code = issueCode(EMAIL);

        confirm("other@verify.test", "SIGNUP", code).andExpect(verificationFailed());
        confirm(EMAIL, "PASSWORD_RESET", code).andExpect(verificationFailed());
    }

    @Test
    void 코드_형식이_틀리면_400_VALIDATION_ERROR() throws Exception {
        confirm(EMAIL, "SIGNUP", "12345").andExpect(validationError());
        confirm(EMAIL, "SIGNUP", "12345a").andExpect(validationError());
        post(CONFIRM_URI, Map.of("email", EMAIL, "purpose", "SIGNUP")).andExpect(validationError());
    }

    @Test
    void 요청_기록이_없으면_400() throws Exception {
        confirm(EMAIL, "SIGNUP", "123456").andExpect(verificationFailed());
    }

    @Test
    void 확인된_코드를_다시_쓰면_400() throws Exception {
        String code = issueCode(EMAIL);
        confirm(EMAIL, "SIGNUP", code).andExpect(status().isOk());

        confirm(EMAIL, "SIGNUP", code).andExpect(verificationFailed());
    }

    @Test
    void 다섯_번_틀리면_맞는_코드도_400_시도_횟수는_저장된다() throws Exception {
        String code = issueCode(EMAIL);
        String wrong = code.equals("000000") ? "111111" : "000000";
        for (int i = 0; i < 5; i++) {
            confirm(EMAIL, "SIGNUP", wrong).andExpect(verificationFailed());
        }

        confirm(EMAIL, "SIGNUP", code).andExpect(verificationFailed());
        assertThat(onlyRow(EMAIL).get("attempt_count")).isEqualTo(5);
    }

    @Test
    void 오분_지난_코드는_400() throws Exception {
        String code = issueCode(EMAIL);
        passTime(5 * 60);

        confirm(EMAIL, "SIGNUP", code).andExpect(verificationFailed());
    }

    // ── helpers ──────────────────────────────────────────

    private String issueCode(String email) throws Exception {
        requestCode(email, "SIGNUP").andExpect(status().isAccepted());
        return sentCode(email, VerificationPurpose.SIGNUP);
    }

    /** 메일은 커밋 후 다른 스레드에서 나가므로 잠깐 기다렸다가 받은 코드를 꺼낸다. */
    private double mailCount(String purpose, String result) {
        Counter counter =
                meterRegistry
                        .find("loom.auth.mail")
                        .tag("purpose", purpose)
                        .tag("result", result)
                        .counter();
        return counter == null ? 0 : counter.count();
    }

    /** 발송 결과는 메일 클라이언트 호출 뒤 별도 스레드에서 센다. 기대값에 닿을 때까지(최대 3초) 기다린다 */
    private double awaitMailCount(String purpose, String result, double expected)
            throws InterruptedException {
        long deadline = System.currentTimeMillis() + 3_000;
        while (mailCount(purpose, result) < expected && System.currentTimeMillis() < deadline) {
            Thread.sleep(20);
        }
        return mailCount(purpose, result);
    }

    private String sentCode(String email, VerificationPurpose purpose) {
        ArgumentCaptor<String> code = ArgumentCaptor.forClass(String.class);
        verify(mailClient, timeout(3000)).send(eq(email), eq(purpose), code.capture());
        return code.getValue();
    }

    private ResultActions requestCode(String email, String purpose) throws Exception {
        return post(REQUEST_URI, Map.of("email", email, "purpose", purpose));
    }

    private ResultActions confirm(String email, String purpose, String code) throws Exception {
        return post(CONFIRM_URI, Map.of("email", email, "purpose", purpose, "code", code));
    }

    private ResultActions post(String uri, Map<String, String> body) throws Exception {
        return mockMvc.perform(
                MockMvcRequestBuilders.post(uri)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(json.writeValueAsString(body)));
    }

    /** 시계를 돌리는 대신 저장된 시각을 과거로 민다. */
    private void passTime(int seconds) {
        jdbc.update(
                "UPDATE email_verifications SET created_at = created_at - make_interval(secs => ?),"
                        + " expires_at = expires_at - make_interval(secs => ?)",
                seconds,
                seconds);
    }

    private void insertUser(String email, LocalDateTime deletedAt) {
        jdbc.update(
                "INSERT INTO users (email, password_hash, username, deleted_at) VALUES (?, ?, ?, ?)",
                email,
                "{bcrypt}not-used",
                "tester",
                deletedAt);
    }

    private Map<String, Object> onlyRow(String email) {
        return jdbc.queryForMap("SELECT * FROM email_verifications WHERE email = ?", email);
    }

    private int rowCount(String email) {
        return jdbc.queryForObject(
                "SELECT count(*) FROM email_verifications WHERE email = ?", Integer.class, email);
    }

    private static ResultMatcher validationError() {
        return badRequest("VALIDATION_ERROR");
    }

    private static ResultMatcher verificationFailed() {
        return badRequest("VERIFICATION_FAILED");
    }

    private static ResultMatcher badRequest(String code) {
        return result -> {
            status().isBadRequest().match(result);
            jsonPath("$.error.code").value(code).match(result);
        };
    }
}
