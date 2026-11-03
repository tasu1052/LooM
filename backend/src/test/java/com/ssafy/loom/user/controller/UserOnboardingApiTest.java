package com.ssafy.loom.user.controller;

import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.contains;
import static org.hamcrest.Matchers.empty;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.doAnswer;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.ssafy.loom.color.entity.PersonalColor;
import com.ssafy.loom.color.repository.PersonalColorRepository;
import com.ssafy.loom.global.security.JwtProvider;
import jakarta.persistence.EntityManager;
import java.time.LocalDateTime;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.bean.override.mockito.MockitoSpyBean;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;

/** USER-02 온보딩 저장을 HTTP → DB 까지. */
@SpringBootTest
@AutoConfigureMockMvc
class UserOnboardingApiTest {

    private static final LocalDateTime JOINED = LocalDateTime.of(2026, 10, 29, 3, 0);

    private static final String BODY =
            """
            {"heightCm": 172.5, "weightKg": null, "personalFit": "STANDARD",
             "styles": ["CASUAL_DAILY", "STREET_HIPHOP"],
             "personalColor": "SUMMER_COOL"}
            """;

    @Autowired MockMvc mockMvc;
    @Autowired JdbcTemplate jdbc;
    @Autowired JwtProvider jwtProvider;
    @Autowired EntityManager entityManager;
    @MockitoSpyBean PersonalColorRepository personalColorRepository;

    int userId;

    @BeforeEach
    void setUp() {
        String mine = " IN (SELECT user_id FROM users WHERE email LIKE '%@onboarding.test')";
        jdbc.update("DELETE FROM user_styles WHERE user_id" + mine);
        jdbc.update("DELETE FROM user_situations WHERE user_id" + mine);
        jdbc.update("DELETE FROM user_information WHERE user_id" + mine);
        jdbc.update("DELETE FROM users WHERE email LIKE '%@onboarding.test'");
        // 운영 DB 에는 12톤이 들어 있다. 빈 테스트 DB 에는 쓰는 톤만 넣는다
        for (String[] tone :
                new String[][] {{"SUMMER_COOL", "SUMMER"}, {"WINTER_DEEP", "WINTER"}}) {
            jdbc.update(
                    "INSERT INTO personal_color (code, season, name_ko) VALUES (?, ?, ?)"
                            + " ON CONFLICT (code) DO NOTHING",
                    tone[0],
                    tone[1],
                    tone[0]);
        }
        userId = insertUser("me@onboarding.test", null);
        jdbc.update(
                "INSERT INTO user_information (user_id, gender, age_group) VALUES (?, 'FEMALE',"
                        + " 'EARLY_TWENTIES')",
                userId);
    }

    @Test
    void 저장하면_프로필을_돌려주고_가입_성별_연령대는_유지된다() throws Exception {
        saveOnboarding(userId, BODY)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.information.gender").value("FEMALE"))
                .andExpect(jsonPath("$.data.information.ageGroup").value("EARLY_TWENTIES"))
                .andExpect(jsonPath("$.data.information.heightCm").value(172.5))
                .andExpect(jsonPath("$.data.information.weightKg").isEmpty())
                .andExpect(jsonPath("$.data.information.personalFit").value("STANDARD"))
                .andExpect(jsonPath("$.data.information.personalColor").value("SUMMER_COOL"))
                .andExpect(jsonPath("$.data.styles", contains("CASUAL_DAILY", "STREET_HIPHOP")))
                .andExpect(jsonPath("$.data.situations", empty()))
                .andExpect(jsonPath("$.data.onboardingCompleted").value(true));

        assertThat(completedAt(userId)).isNotNull();
    }

    @Test
    void 다시_저장하면_전체_교체되고_완료_시각은_유지된다() throws Exception {
        saveOnboarding(userId, BODY).andExpect(status().isOk());
        LocalDateTime first = completedAt(userId);

        saveOnboarding(
                        userId,
                        """
                        {"heightCm": null, "weightKg": 50, "personalFit": "OVER",
                         "styles": ["FORMAL_CLASSIC"],
                         "personalColor": "WINTER_DEEP"}
                        """)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.information.heightCm").isEmpty())
                .andExpect(jsonPath("$.data.information.weightKg").value(50))
                .andExpect(jsonPath("$.data.information.personalFit").value("OVER"))
                .andExpect(jsonPath("$.data.information.personalColor").value("WINTER_DEEP"))
                .andExpect(jsonPath("$.data.styles", contains("FORMAL_CLASSIC")));

        assertThat(completedAt(userId)).isEqualTo(first);
    }

    @Test
    void 상황은_온보딩에서_저장하지_않는다() throws Exception {
        // 상황은 추천 요청(RECOM-01)마다 고른다. 보내도 저장하지 않는다
        saveOnboarding(userId, BODY.replace("{", "{\"situations\": [\"WORK\"], "))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.situations", empty()));

        assertThat(
                        jdbc.queryForObject(
                                "SELECT count(*) FROM user_situations WHERE user_id = ?",
                                Integer.class,
                                userId))
                .isZero();
    }

    @Test
    void 저장_도중_바뀐_비밀번호를_옛_값으로_덮지_않는다() throws Exception {
        // 회원을 읽은 뒤 · 저장하기 전에 같은 계정의 비밀번호가 바뀐 상황 (USER-04 와 동시 요청)
        doAnswer(
                        invocation -> {
                            jdbc.update(
                                    "UPDATE users SET password_hash = 'changed-meanwhile' WHERE"
                                            + " user_id = ?",
                                    userId);
                            // 리포지토리는 인터페이스라 callRealMethod 를 못 쓴다. 같은 트랜잭션에서 직접 조회한다
                            return entityManager
                                    .createQuery(
                                            "SELECT p FROM PersonalColor p WHERE p.code = :code",
                                            PersonalColor.class)
                                    .setParameter("code", invocation.getArgument(0))
                                    .getResultStream()
                                    .findFirst();
                        })
                .when(personalColorRepository)
                .findByCode(anyString());

        saveOnboarding(userId, BODY).andExpect(status().isOk());

        assertThat(
                        jdbc.queryForObject(
                                "SELECT password_hash FROM users WHERE user_id = ?",
                                String.class,
                                userId))
                .isEqualTo("changed-meanwhile");
        assertThat(completedAt(userId)).isNotNull();
    }

    @Test
    void 없는_퍼스널_컬러는_400_과_필드_사유() throws Exception {
        saveOnboarding(userId, BODY.replace("SUMMER_COOL", "SUMMER_DARK"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.error.fields[0].field").value("personalColor"));
    }

    @Test
    void 잘못된_입력이면_400() throws Exception {
        String[] bodies = {
            // 빈 배열
            BODY.replace("[\"CASUAL_DAILY\", \"STREET_HIPHOP\"]", "[]"),
            // 배열 중복
            BODY.replace("\"STREET_HIPHOP\"", "\"CASUAL_DAILY\""),
            // enum 밖 값
            BODY.replace("\"STANDARD\"", "\"BAGGY\""),
            // 범위 밖
            BODY.replace("172.5", "99"),
            BODY.replace("172.5", "172.555"),
            // 핏 누락
            BODY.replace("\"personalFit\": \"STANDARD\",", ""),
            // 없는 퍼스널 컬러
            BODY.replace("SUMMER_COOL", "SUMMER_DARK"),
            // 가입 필드는 받지 않는다 (#73)
            BODY.replace("{", "{\"gender\": \"MALE\", "),
            BODY.replace("{", "{\"ageGroup\": \"TWENTIES\", "),
        };
        for (String body : bodies) {
            saveOnboarding(userId, body)
                    .andExpect(status().isBadRequest())
                    .andExpect(jsonPath("$.error.code").value("VALIDATION_ERROR"));
        }
        assertThat(completedAt(userId)).isNull();
    }

    @Test
    void 토큰이_없거나_탈퇴_회원이면_401() throws Exception {
        int leftId = insertUser("left@onboarding.test", LocalDateTime.now());

        mockMvc.perform(
                        put("/api/users/onboarding")
                                .contentType(MediaType.APPLICATION_JSON)
                                .content(BODY))
                .andExpect(status().isUnauthorized());
        saveOnboarding(leftId, BODY)
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.error.code").value("UNAUTHORIZED"));
    }

    private ResultActions saveOnboarding(int userId, String body) throws Exception {
        String token = jwtProvider.issue(userId, "USER").value();
        return mockMvc.perform(
                put("/api/users/onboarding")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(body));
    }

    private LocalDateTime completedAt(int userId) {
        return jdbc.queryForObject(
                "SELECT onboarding_completed_at FROM users WHERE user_id = ?",
                LocalDateTime.class,
                userId);
    }

    private int insertUser(String email, LocalDateTime deletedAt) {
        return jdbc.queryForObject(
                "INSERT INTO users (email, password_hash, username, created_at, updated_at,"
                        + " deleted_at) VALUES (?, 'hash', '루미', ?, ?, ?) RETURNING user_id",
                Integer.class,
                email,
                JOINED,
                JOINED,
                deletedAt);
    }
}
