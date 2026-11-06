package com.ssafy.loom.color.controller;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.BDDMockito.given;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.multipart;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.jayway.jsonpath.JsonPath;
import com.ssafy.loom.color.client.PersonalColorDiagnoser;
import com.ssafy.loom.color.client.PersonalColorDiagnoser.Result;
import com.ssafy.loom.global.exception.BusinessException;
import com.ssafy.loom.global.exception.ErrorCode;
import com.ssafy.loom.global.security.JwtProvider;
import io.micrometer.core.instrument.Counter;
import io.micrometer.core.instrument.MeterRegistry;
import io.micrometer.core.instrument.Timer;
import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.Map;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.HttpHeaders;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;

/** COLOR-01 접수 → 비동기 진단 → COLOR-02 폴링을 HTTP → DB 까지. AI 호출(진단기)은 목으로 바꿔 끼운다. */
@SpringBootTest
@AutoConfigureMockMvc
class PersonalColorDiagnosisApiTest {

    private static final MockMultipartFile FACE =
            new MockMultipartFile("image", "face.jpg", "image/jpeg", new byte[] {1, 2, 3});

    @Autowired MockMvc mockMvc;
    @Autowired JdbcTemplate jdbc;
    @Autowired JwtProvider jwtProvider;
    @Autowired MeterRegistry meterRegistry;
    @MockitoBean PersonalColorDiagnoser diagnoser;

    int userId;

    @BeforeEach
    void setUp() {
        String mine = " IN (SELECT user_id FROM users WHERE email LIKE '%@color.test')";
        jdbc.update("DELETE FROM personal_color_diagnoses WHERE user_id" + mine);
        jdbc.update("DELETE FROM users WHERE email LIKE '%@color.test'");
        jdbc.update(
                "INSERT INTO personal_color (code, season, name_ko) VALUES ('SUMMER_COOL',"
                        + " 'SUMMER', '여름 쿨 트루') ON CONFLICT (code) DO NOTHING");
        userId = insertUser("me@color.test");
    }

    @Test
    void 접수하면_202_이고_진단이_끝나면_결과가_나온다() throws Exception {
        given(diagnoser.diagnose(any(), anyString()))
                .willReturn(Result.completed("SUMMER_COOL", new BigDecimal("0.8215"), "v1"));
        double completedBefore = diagnosisCount("COMPLETED", "NONE");
        long aiCallsBefore = aiCallCount("COMPLETED");

        int id = request(userId, FACE);

        poll(userId, id)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.diagnosisId").value(id))
                .andExpect(jsonPath("$.data.status").value("COMPLETED"))
                .andExpect(jsonPath("$.data.personalColor").value("SUMMER_COOL"))
                .andExpect(jsonPath("$.data.confidence").value(0.8215))
                .andExpect(jsonPath("$.data.failureReason").isEmpty());

        Map<String, Object> row = row(id);
        assertThat(row.get("model_version")).isEqualTo("v1");
        assertThat(row.get("completed_at")).isNotNull();
        assertThat(diagnosisCount("COMPLETED", "NONE")).isEqualTo(completedBefore + 1);
        assertThat(aiCallCount("COMPLETED")).isEqualTo(aiCallsBefore + 1);
    }

    @Test
    void 얼굴을_못_찾으면_FAILED_와_사용자용_사유() throws Exception {
        given(diagnoser.diagnose(any(), anyString()))
                .willReturn(Result.failed("FACE_NOT_FOUND", "v1"));
        double before = diagnosisCount("FAILED", "FACE_NOT_FOUND");

        int id = request(userId, FACE);

        poll(userId, id)
                .andExpect(jsonPath("$.data.status").value("FAILED"))
                .andExpect(jsonPath("$.data.personalColor").isEmpty())
                .andExpect(jsonPath("$.data.confidence").isEmpty())
                .andExpect(
                        jsonPath("$.data.failureReason")
                                .value("얼굴을 찾지 못했어요. 정면이 잘 보이게 다시 촬영해주세요."));
        assertThat(row(id).get("failure_code")).isEqualTo("FACE_NOT_FOUND");
        assertThat(diagnosisCount("FAILED", "FACE_NOT_FOUND")).isEqualTo(before + 1);
    }

    @Test
    void 사진_품질이_낮으면_FAILED_와_재촬영_안내() throws Exception {
        given(diagnoser.diagnose(any(), anyString()))
                .willReturn(Result.failed("LOW_QUALITY", "v1"));

        int id = request(userId, FACE);

        poll(userId, id)
                .andExpect(jsonPath("$.data.status").value("FAILED"))
                .andExpect(
                        jsonPath("$.data.failureReason")
                                .value("얼굴이 너무 작거나 사진 비율이 맞지 않아요. 얼굴이 크게 나오게 다시 촬영해주세요."));
        assertThat(row(id).get("failure_code")).isEqualTo("LOW_QUALITY");
    }

    @Test
    void AI_서버_장애면_FAILED() throws Exception {
        given(diagnoser.diagnose(any(), anyString()))
                .willThrow(new BusinessException(ErrorCode.AI_SERVICE_UNAVAILABLE));
        double before = diagnosisCount("FAILED", "AI_UNAVAILABLE");
        long aiCallsBefore = aiCallCount("UNAVAILABLE");

        int id = request(userId, FACE);

        poll(userId, id)
                .andExpect(jsonPath("$.data.status").value("FAILED"))
                .andExpect(
                        jsonPath("$.data.failureReason")
                                .value("진단 서버에 일시적인 문제가 있어요. 잠시 후 다시 시도해주세요."));
        assertThat(row(id).get("failure_code")).isEqualTo("AI_UNAVAILABLE");
        assertThat(diagnosisCount("FAILED", "AI_UNAVAILABLE")).isEqualTo(before + 1);
        assertThat(aiCallCount("UNAVAILABLE")).isEqualTo(aiCallsBefore + 1);
    }

    @Test
    void AI_가_새_실패_코드를_주면_메트릭_라벨은_OTHER() throws Exception {
        given(diagnoser.diagnose(any(), anyString()))
                .willReturn(Result.failed("BRAND_NEW_CODE", "v1"));
        double before = diagnosisCount("FAILED", "OTHER");

        int id = request(userId, FACE);

        poll(userId, id).andExpect(jsonPath("$.data.status").value("FAILED"));
        assertThat(row(id).get("failure_code")).isEqualTo("BRAND_NEW_CODE");
        assertThat(diagnosisCount("FAILED", "OTHER")).isEqualTo(before + 1);
        assertThat(
                        meterRegistry
                                .find("loom.color.diagnosis")
                                .tag("reason", "BRAND_NEW_CODE")
                                .counter())
                .isNull();
    }

    @Test
    void AI_가_모르는_톤을_주면_FAILED() throws Exception {
        given(diagnoser.diagnose(any(), anyString()))
                .willReturn(Result.completed("SUMMER_DARK", new BigDecimal("0.9"), "v1"));

        int id = request(userId, FACE);

        poll(userId, id).andExpect(jsonPath("$.data.status").value("FAILED"));
        assertThat(row(id).get("failure_code")).isEqualTo("UNKNOWN_RESULT");
    }

    @Test
    void 진행_중이면_결과_필드는_null() throws Exception {
        Integer id =
                jdbc.queryForObject(
                        "INSERT INTO personal_color_diagnoses (user_id, status) VALUES (?,"
                                + " 'PROCESSING') RETURNING diagnosis_id",
                        Integer.class,
                        userId);

        getDiagnosis(userId, id)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.status").value("PROCESSING"))
                .andExpect(jsonPath("$.data.personalColor").isEmpty())
                .andExpect(jsonPath("$.data.confidence").isEmpty())
                .andExpect(jsonPath("$.data.failureReason").isEmpty());
    }

    @Test
    void 사진이_없거나_이미지가_아니면_400() throws Exception {
        MockMultipartFile[] bad = {
            new MockMultipartFile("image", "a.txt", "text/plain", new byte[] {1}),
            new MockMultipartFile("image", "a.jpg", "image/jpeg", new byte[0]),
            new MockMultipartFile("photo", "a.jpg", "image/jpeg", new byte[] {1}),
        };
        for (MockMultipartFile file : bad) {
            upload(userId, file)
                    .andExpect(status().isBadRequest())
                    .andExpect(jsonPath("$.error.code").value("VALIDATION_ERROR"));
        }
        assertThat(
                        jdbc.queryForObject(
                                "SELECT count(*) FROM personal_color_diagnoses WHERE user_id = ?",
                                Integer.class,
                                userId))
                .isZero();
    }

    @Test
    void 남의_진단이나_없는_진단은_404() throws Exception {
        given(diagnoser.diagnose(any(), anyString()))
                .willReturn(Result.completed("SUMMER_COOL", new BigDecimal("0.8"), "v1"));
        int othersId = request(insertUser("other@color.test"), FACE);

        getDiagnosis(userId, othersId)
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.error.code").value("RESOURCE_NOT_FOUND"));
        getDiagnosis(userId, 999_999).andExpect(status().isNotFound());
    }

    @Test
    void 토큰이_없으면_401() throws Exception {
        mockMvc.perform(multipart("/api/personal-color/diagnoses").file(FACE))
                .andExpect(status().isUnauthorized());
        mockMvc.perform(get("/api/personal-color/diagnoses/1"))
                .andExpect(status().isUnauthorized());
    }

    private int request(int userId, MockMultipartFile file) throws Exception {
        String body =
                upload(userId, file)
                        .andExpect(status().isAccepted())
                        .andReturn()
                        .getResponse()
                        .getContentAsString();
        return JsonPath.read(body, "$.data.diagnosisId");
    }

    /** 진단은 별도 스레드에서 끝난다. 끝날 때까지(최대 5초) 기다린 뒤 COLOR-02 를 부른다. */
    private ResultActions poll(int userId, int id) throws Exception {
        long deadline = System.currentTimeMillis() + 5_000;
        while (System.currentTimeMillis() < deadline) {
            String status =
                    jdbc.queryForObject(
                            "SELECT status FROM personal_color_diagnoses WHERE diagnosis_id = ?",
                            String.class,
                            id);
            if ("COMPLETED".equals(status) || "FAILED".equals(status)) {
                break;
            }
            Thread.sleep(50);
        }
        return getDiagnosis(userId, id);
    }

    private ResultActions upload(int userId, MockMultipartFile file) throws Exception {
        return mockMvc.perform(
                multipart("/api/personal-color/diagnoses")
                        .file(file)
                        .header(auth(userId)[0], auth(userId)[1]));
    }

    private ResultActions getDiagnosis(int userId, int id) throws Exception {
        return mockMvc.perform(
                get("/api/personal-color/diagnoses/" + id)
                        .header(auth(userId)[0], auth(userId)[1]));
    }

    private String[] auth(int userId) {
        return new String[] {
            HttpHeaders.AUTHORIZATION, "Bearer " + jwtProvider.issue(userId, "USER").value()
        };
    }

    private double diagnosisCount(String result, String reason) {
        Counter counter =
                meterRegistry
                        .find("loom.color.diagnosis")
                        .tag("result", result)
                        .tag("reason", reason)
                        .counter();
        return counter == null ? 0 : counter.count();
    }

    private long aiCallCount(String outcome) {
        Timer timer =
                meterRegistry.find("loom.color.diagnosis.duration").tag("outcome", outcome).timer();
        return timer == null ? 0 : timer.count();
    }

    private Map<String, Object> row(int id) {
        return jdbc.queryForMap(
                "SELECT model_version, failure_code, completed_at FROM personal_color_diagnoses"
                        + " WHERE diagnosis_id = ?",
                id);
    }

    private int insertUser(String email) {
        LocalDateTime joined = LocalDateTime.of(2026, 10, 29, 3, 0);
        return jdbc.queryForObject(
                "INSERT INTO users (email, password_hash, username, created_at, updated_at)"
                        + " VALUES (?, 'hash', '루미', ?, ?) RETURNING user_id",
                Integer.class,
                email,
                joined,
                joined);
    }
}
