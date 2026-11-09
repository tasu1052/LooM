package com.ssafy.loom.user.controller;

import static org.hamcrest.Matchers.empty;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.ssafy.loom.global.security.JwtProvider;
import java.time.LocalDateTime;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.HttpHeaders;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;

/** USER-01 내 정보 조회를 HTTP → DB 까지. */
@SpringBootTest
@AutoConfigureMockMvc
class UserApiTest {

    private static final String EMAIL = "me@user.test";
    private static final LocalDateTime JOINED = LocalDateTime.of(2026, 10, 29, 3, 0);

    @Autowired MockMvc mockMvc;
    @Autowired JdbcTemplate jdbc;
    @Autowired JwtProvider jwtProvider;

    @BeforeEach
    void cleanUp() {
        String mine = " IN (SELECT user_id FROM users WHERE email LIKE '%@user.test')";
        jdbc.update("DELETE FROM user_information WHERE user_id" + mine);
        jdbc.update("DELETE FROM users WHERE email LIKE '%@user.test'");
    }

    @Test
    void 가입_직후면_성별_연령대만_있고_나머지는_null_빈_배열() throws Exception {
        int userId = insertUser(EMAIL, null, null);
        jdbc.update(
                "INSERT INTO user_information (user_id, gender, age_group) VALUES (?, ?, ?)",
                userId,
                "FEMALE",
                "EARLY_TWENTIES");

        getMyInfo(userId)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.email").value(EMAIL))
                .andExpect(jsonPath("$.data.username").value("지수"))
                .andExpect(jsonPath("$.data.createdAt").value("2026-10-29T03:00:00Z"))
                .andExpect(jsonPath("$.data.information.gender").value("FEMALE"))
                .andExpect(jsonPath("$.data.information.ageGroup").value("EARLY_TWENTIES"))
                .andExpect(jsonPath("$.data.information.heightCm").isEmpty())
                .andExpect(jsonPath("$.data.information.weightKg").isEmpty())
                .andExpect(jsonPath("$.data.information.personalFit").isEmpty())
                .andExpect(jsonPath("$.data.information.personalColor").isEmpty())
                .andExpect(jsonPath("$.data.styles").isEmpty())
                .andExpect(jsonPath("$.data.situations", empty()))
                .andExpect(jsonPath("$.data.onboardingCompleted").value(false));
    }

    @Test
    void 온보딩을_마쳤으면_모든_항목과_퍼스널_컬러_코드() throws Exception {
        int userId = insertUser(EMAIL, JOINED.plusMinutes(5), null);
        jdbc.update(
                "INSERT INTO personal_color (code, season, name_ko) VALUES ('SPRING_LIGHT',"
                        + " 'SPRING', '봄 라이트') ON CONFLICT (code) DO NOTHING");
        Integer colorId =
                jdbc.queryForObject(
                        "SELECT personal_color_id FROM personal_color WHERE code = 'SPRING_LIGHT'",
                        Integer.class);
        jdbc.update(
                "INSERT INTO user_information (user_id, gender, age_group, height_cm, weight_kg,"
                        + " personal_fit, personal_color_id, style) VALUES (?, 'MALE',"
                        + " 'THIRTIES_PLUS', 175.5, 70, 'OVER', ?,"
                        + " '{\"STREET_HIPHOP\": 0.75, \"CASUAL_BASIC\": 0.25}'::jsonb)",
                userId,
                colorId);

        getMyInfo(userId)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.information.gender").value("MALE"))
                .andExpect(jsonPath("$.data.information.ageGroup").value("THIRTIES_PLUS"))
                .andExpect(jsonPath("$.data.information.heightCm").value(175.5))
                .andExpect(jsonPath("$.data.information.weightKg").value(70))
                .andExpect(jsonPath("$.data.information.personalFit").value("OVER"))
                .andExpect(jsonPath("$.data.information.personalColor").value("SPRING_LIGHT"))
                // 취향은 항상 10키. 상황은 저장하지 않아 항상 [] (FE 호환 필드)
                .andExpect(jsonPath("$.data.styles.length()").value(10))
                .andExpect(jsonPath("$.data.styles.STREET_HIPHOP").value(0.75))
                .andExpect(jsonPath("$.data.situations", empty()))
                .andExpect(jsonPath("$.data.onboardingCompleted").value(true));
    }

    @Test
    void 구_배열_취향이_남아_있어도_오류_없이_styles_는_null() throws Exception {
        int userId = insertUser(EMAIL, JOINED.plusMinutes(5), null);
        jdbc.update(
                "INSERT INTO user_information (user_id, gender, age_group, style) VALUES (?,"
                        + " 'MALE', 'THIRTIES_PLUS', '[\"CASUAL_DAILY\"]'::jsonb)",
                userId);

        getMyInfo(userId).andExpect(status().isOk()).andExpect(jsonPath("$.data.styles").isEmpty());
    }

    @Test
    void user_information_행이_없으면_information_은_전부_null() throws Exception {
        int userId = insertUser(EMAIL, null, null);

        getMyInfo(userId)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.information.gender").isEmpty())
                .andExpect(jsonPath("$.data.information.ageGroup").isEmpty())
                .andExpect(jsonPath("$.data.information.personalColor").isEmpty());
    }

    @Test
    void 토큰이_없거나_탈퇴_회원이면_401() throws Exception {
        int leftId = insertUser("left@user.test", null, LocalDateTime.now());

        mockMvc.perform(get("/api/users"))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.error.code").value("UNAUTHORIZED"));
        getMyInfo(leftId)
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.error.code").value("UNAUTHORIZED"));
    }

    private ResultActions getMyInfo(int userId) throws Exception {
        String token = jwtProvider.issue(userId, "USER").value();
        return mockMvc.perform(
                get("/api/users").header(HttpHeaders.AUTHORIZATION, "Bearer " + token));
    }

    private int insertUser(
            String email, LocalDateTime onboardingCompletedAt, LocalDateTime deletedAt) {
        return jdbc.queryForObject(
                "INSERT INTO users (email, password_hash, username, created_at, updated_at,"
                        + " onboarding_completed_at, deleted_at) VALUES (?, 'hash', '지수', ?, ?, ?,"
                        + " ?) RETURNING user_id",
                Integer.class,
                email,
                JOINED,
                JOINED,
                onboardingCompletedAt,
                deletedAt);
    }
}
