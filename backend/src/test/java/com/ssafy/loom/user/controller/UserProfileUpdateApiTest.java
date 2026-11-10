package com.ssafy.loom.user.controller;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.ssafy.loom.global.security.JwtProvider;
import com.ssafy.loom.user.OnboardingLookFixture;
import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Map;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;

/** USER-03 개인정보 부분 수정 · USER-04 비밀번호 변경을 HTTP → DB 까지. */
@SpringBootTest
@AutoConfigureMockMvc
class UserProfileUpdateApiTest {

    private static final LocalDateTime JOINED = LocalDateTime.of(2026, 10, 29, 3, 0);
    private static final String PASSWORD = "loom1234";

    @Autowired MockMvc mockMvc;
    @Autowired JdbcTemplate jdbc;
    @Autowired JwtProvider jwtProvider;
    @Autowired PasswordEncoder passwordEncoder;

    int userId;

    @BeforeEach
    void setUp() {
        OnboardingLookFixture.clear(jdbc);
        String mine = " IN (SELECT user_id FROM users WHERE email LIKE '%@profile.test')";
        jdbc.update("DELETE FROM user_information WHERE user_id" + mine);
        jdbc.update("DELETE FROM users WHERE email LIKE '%@profile.test'");
        for (String[] tone :
                new String[][] {{"SUMMER_COOL", "SUMMER"}, {"AUTUMN_WARM", "AUTUMN"}}) {
            jdbc.update(
                    "INSERT INTO personal_color (code, season, name_ko) VALUES (?, ?, ?)"
                            + " ON CONFLICT (code) DO NOTHING",
                    tone[0],
                    tone[1],
                    tone[0]);
        }
        userId = insertUser("me@profile.test", JOINED.plusMinutes(5), null);
        jdbc.update(
                "INSERT INTO user_information (user_id, gender, age_group, height_cm, personal_fit,"
                        + " personal_color_id, style) VALUES (?, 'FEMALE', 'EARLY_TWENTIES', 162.5,"
                        + " 'STANDARD', (SELECT personal_color_id FROM personal_color WHERE code ="
                        + " 'SUMMER_COOL'), '{\"OTHER\": 1.0}'::jsonb)",
                userId);
    }

    @Test
    void 보낸_항목만_바뀌고_나머지는_그대로() throws Exception {
        patchProfile(userId, "{\"username\": \"  새이름 \", \"personalColor\": \"AUTUMN_WARM\"}")
                .andExpect(status().isNoContent());

        Map<String, Object> row = profile(userId);
        assertThat(row.get("username")).isEqualTo("새이름");
        assertThat(row.get("code")).isEqualTo("AUTUMN_WARM");
        assertThat(row.get("age_group")).isEqualTo("EARLY_TWENTIES");
        assertThat(row.get("gender")).isEqualTo("FEMALE");
        assertThat(row.get("personal_fit")).isEqualTo("STANDARD");
        assertThat(otherStyle(userId)).isEqualTo(1.0);
    }

    @Test
    void 키_몸무게_핏을_보낸_것만_바꾼다() throws Exception {
        // S15P31A104-156: USER-03 허용 키 확장
        patchProfile(userId, "{\"heightCm\": 158.5, \"personalFit\": \"OVER\"}")
                .andExpect(status().isNoContent());

        Map<String, Object> row = profile(userId);
        assertThat((BigDecimal) row.get("height_cm")).isEqualByComparingTo("158.5");
        assertThat(row.get("weight_kg")).isNull();
        assertThat(row.get("personal_fit")).isEqualTo("OVER");
        assertThat(row.get("code")).isEqualTo("SUMMER_COOL");
        assertThat(otherStyle(userId)).isEqualTo(1.0);

        patchProfile(userId, "{\"weightKg\": 48.25}").andExpect(status().isNoContent());
        assertThat((BigDecimal) profile(userId).get("weight_kg")).isEqualByComparingTo("48.25");
    }

    @Test
    void 연령대와_사진을_바꾸면_취향을_다시_계산한다() throws Exception {
        int a = OnboardingLookFixture.insert(jdbc, "a", "FEMALE", "{\"STREET_HIPHOP\": 1.0}", 1);
        int b = OnboardingLookFixture.insert(jdbc, "b", "FEMALE", "{\"STREET_HIPHOP\": 1.0}", 2);
        int c = OnboardingLookFixture.insert(jdbc, "c", "FEMALE", "{\"STREET_HIPHOP\": 1.0}", 3);
        patchProfile(
                        userId,
                        "{\"ageGroup\": \"LATE_TWENTIES\", \"lookIds\": [%d, %d, %d]}"
                                .formatted(a, b, c))
                .andExpect(status().isNoContent());

        assertThat(profile(userId).get("age_group")).isEqualTo("LATE_TWENTIES");
        assertThat(otherStyle(userId)).isZero();
        assertThat(
                        jdbc.queryForObject(
                                "SELECT (style ->> 'STREET_HIPHOP')::float FROM user_information"
                                        + " WHERE user_id = ?",
                                Double.class,
                                userId))
                .isEqualTo(1.0);
    }

    @Test
    void 상황은_보내도_저장하지_않는다() throws Exception {
        // FE 마이페이지가 아직 보낼 수 있다. 상황은 추천 요청마다 고른다
        patchProfile(userId, "{\"username\": \"루미\", \"situations\": [\"WORK\"]}")
                .andExpect(status().isNoContent());
        patchProfile(userId, "{\"situations\": [\"DATE\"]}").andExpect(status().isNoContent());

        assertThat(otherStyle(userId)).isEqualTo(1.0);
    }

    @Test
    void 잘못된_입력이면_400_과_필드별_사유() throws Exception {
        Map<String, String> cases =
                Map.of(
                        "{}", "body",
                        "{\"gender\": \"MALE\"}", "gender",
                        "{\"heightCm\": 99}", "heightCm",
                        "{\"username\": null}", "username",
                        "{\"username\": \"   \"}", "username",
                        "{\"ageGroup\": \"FORTIES\"}", "ageGroup",
                        "{\"styles\": [\"CASUAL_DAILY\"]}", "styles",
                        "{\"lookIds\": [1, 2]}", "lookIds",
                        "{\"lookIds\": [1, 1, 2]}", "lookIds",
                        "{\"personalColor\": \"SUMMER_DARK\"}", "personalColor");
        for (Map.Entry<String, String> c : cases.entrySet()) {
            patchProfile(userId, c.getKey())
                    .andExpect(status().isBadRequest())
                    .andExpect(jsonPath("$.error.code").value("VALIDATION_ERROR"))
                    .andExpect(jsonPath("$.error.fields[0].field").value(c.getValue()));
        }
        patchProfile(userId, "{\"lookIds\": [999990, 999991, 999992]}")
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.error.fields[0].field").value("lookIds"));
        // 키 · 몸무게는 USER-02 와 같은 범위(100~250 · 30~200) · 소수 둘째 자리까지 · 숫자만
        for (String body :
                List.of(
                        "{\"weightKg\": 200.01}",
                        "{\"heightCm\": 170.555}",
                        "{\"heightCm\": \"170\"}",
                        "{\"personalFit\": \"BAGGY\"}")) {
            patchProfile(userId, body)
                    .andExpect(status().isBadRequest())
                    .andExpect(jsonPath("$.error.code").value("VALIDATION_ERROR"));
        }
        patchProfile(userId, "[1, 2]").andExpect(status().isBadRequest());
        patchProfile(userId, "not json").andExpect(status().isBadRequest());

        assertThat(profile(userId).get("username")).isEqualTo("지수");
    }

    @Test
    void 온보딩_전이면_403() throws Exception {
        int fresh = insertUser("fresh@profile.test", null, null);

        patchProfile(fresh, "{\"username\": \"루미\"}")
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.error.code").value("ONBOARDING_REQUIRED"));
    }

    @Test
    void 비밀번호를_바꾸면_새_비밀번호만_맞는다() throws Exception {
        changePassword(userId, PASSWORD, "newpass99").andExpect(status().isNoContent());

        String hash = passwordHash(userId);
        assertThat(passwordEncoder.matches("newpass99", hash)).isTrue();
        assertThat(passwordEncoder.matches(PASSWORD, hash)).isFalse();
        // 같은 요청을 다시 보내면 현재 비밀번호가 이미 바뀌었으므로 401
        changePassword(userId, PASSWORD, "newpass99").andExpect(status().isUnauthorized());
    }

    @Test
    void 현재_비밀번호가_틀리면_401_이고_바뀌지_않는다() throws Exception {
        String before = passwordHash(userId);

        changePassword(userId, "wrong1234", "newpass99")
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.error.code").value("UNAUTHORIZED"));

        assertThat(passwordHash(userId)).isEqualTo(before);
    }

    @Test
    void 새_비밀번호_형식이_틀리거나_누락이면_400() throws Exception {
        for (String body :
                List.of(
                        "{\"currentPassword\": \"loom1234\", \"newPassword\": \"short1\"}",
                        "{\"currentPassword\": \"loom1234\", \"newPassword\": \"onlyletters\"}",
                        "{\"currentPassword\": \"loom1234\"}",
                        "{\"newPassword\": \"newpass99\"}")) {
            putPassword(userId, body)
                    .andExpect(status().isBadRequest())
                    .andExpect(jsonPath("$.error.code").value("VALIDATION_ERROR"));
        }
    }

    @Test
    void 토큰이_없거나_탈퇴_회원이면_401() throws Exception {
        int left = insertUser("left@profile.test", JOINED, LocalDateTime.now());

        mockMvc.perform(
                        patch("/api/users")
                                .contentType(MediaType.APPLICATION_JSON)
                                .content("{\"username\": \"루미\"}"))
                .andExpect(status().isUnauthorized());
        patchProfile(left, "{\"username\": \"루미\"}").andExpect(status().isUnauthorized());
        changePassword(left, PASSWORD, "newpass99").andExpect(status().isUnauthorized());
    }

    private ResultActions patchProfile(int userId, String body) throws Exception {
        return mockMvc.perform(
                patch("/api/users")
                        .header(HttpHeaders.AUTHORIZATION, bearer(userId))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(body));
    }

    private ResultActions changePassword(int userId, String current, String next) throws Exception {
        return putPassword(
                userId,
                "{\"currentPassword\": \"" + current + "\", \"newPassword\": \"" + next + "\"}");
    }

    private ResultActions putPassword(int userId, String body) throws Exception {
        return mockMvc.perform(
                put("/api/users/password")
                        .header(HttpHeaders.AUTHORIZATION, bearer(userId))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(body));
    }

    private String bearer(int userId) {
        return "Bearer " + jwtProvider.issue(userId, "USER").value();
    }

    private Map<String, Object> profile(int userId) {
        return jdbc.queryForMap(
                "SELECT u.username, i.gender, i.age_group, i.height_cm, i.weight_kg,"
                        + " i.personal_fit, c.code FROM users u"
                        + " JOIN user_information i USING (user_id) LEFT JOIN personal_color c ON"
                        + " c.personal_color_id = i.personal_color_id WHERE u.user_id = ?",
                userId);
    }

    private Double otherStyle(int userId) {
        return jdbc.queryForObject(
                "SELECT COALESCE((style ->> 'OTHER')::float, 0) FROM user_information"
                        + " WHERE user_id = ?",
                Double.class,
                userId);
    }

    private String passwordHash(int userId) {
        return jdbc.queryForObject(
                "SELECT password_hash FROM users WHERE user_id = ?", String.class, userId);
    }

    private int insertUser(
            String email, LocalDateTime onboardingCompletedAt, LocalDateTime deletedAt) {
        return jdbc.queryForObject(
                "INSERT INTO users (email, password_hash, username, created_at, updated_at,"
                        + " onboarding_completed_at, deleted_at) VALUES (?, ?, '지수', ?, ?, ?, ?)"
                        + " RETURNING user_id",
                Integer.class,
                email,
                passwordEncoder.encode(PASSWORD),
                JOINED,
                JOINED,
                onboardingCompletedAt,
                deletedAt);
    }
}
