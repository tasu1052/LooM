package com.ssafy.loom.user.controller;

import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.empty;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.doAnswer;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.ssafy.loom.color.entity.PersonalColor;
import com.ssafy.loom.color.repository.PersonalColorRepository;
import com.ssafy.loom.global.security.JwtProvider;
import com.ssafy.loom.user.OnboardingLookFixture;
import jakarta.persistence.EntityManager;
import java.time.LocalDateTime;
import org.hamcrest.CustomTypeSafeMatcher;
import org.hamcrest.Matcher;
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

    private static final String TEMPLATE =
            """
            {"heightCm": 172.5, "weightKg": null, "personalFit": "STANDARD",
             "lookIds": LOOKS,
             "personalColor": "SUMMER_COOL"}
            """;

    @Autowired MockMvc mockMvc;
    @Autowired JdbcTemplate jdbc;
    @Autowired JwtProvider jwtProvider;
    @Autowired EntityManager entityManager;
    @MockitoSpyBean PersonalColorRepository personalColorRepository;

    int userId;
    int look1;
    int look2;
    int look3;
    String lookIds;
    String body;

    @BeforeEach
    void setUp() {
        OnboardingLookFixture.clear(jdbc);
        look1 = OnboardingLookFixture.insert(jdbc, "a", "FEMALE", "{\"MINIMAL_MODERN\": 1.0}", 1);
        look2 =
                OnboardingLookFixture.insert(
                        jdbc, "b", "FEMALE", "{\"CASUAL_BASIC\": 0.5, \"OTHER\": 0.5}", 2);
        look3 = OnboardingLookFixture.insert(jdbc, "c", "FEMALE", "{\"CASUAL_BASIC\": 1.0}", 3);
        lookIds = "[" + look1 + ", " + look2 + ", " + look3 + "]";
        body = TEMPLATE.replace("LOOKS", lookIds);
        String mine = " IN (SELECT user_id FROM users WHERE email LIKE '%@onboarding.test')";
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
        saveOnboarding(userId, body)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.information.gender").value("FEMALE"))
                .andExpect(jsonPath("$.data.information.ageGroup").value("EARLY_TWENTIES"))
                .andExpect(jsonPath("$.data.information.heightCm").value(172.5))
                .andExpect(jsonPath("$.data.information.weightKg").isEmpty())
                .andExpect(jsonPath("$.data.information.personalFit").value("STANDARD"))
                .andExpect(jsonPath("$.data.information.personalColor").value("SUMMER_COOL"))
                // 세 사진의 평균. 키는 항상 10개
                .andExpect(jsonPath("$.data.styles.length()").value(10))
                .andExpect(jsonPath("$.data.styles.MINIMAL_MODERN", near(1.0 / 3)))
                .andExpect(jsonPath("$.data.styles.CASUAL_BASIC", near(0.5)))
                .andExpect(jsonPath("$.data.styles.OTHER", near(1.0 / 6)))
                .andExpect(jsonPath("$.data.styles.STREET_HIPHOP", near(0)))
                .andExpect(jsonPath("$.data.situations", empty()))
                .andExpect(jsonPath("$.data.onboardingCompleted").value(true));

        assertThat(completedAt(userId)).isNotNull();
        assertThat(
                        jdbc.queryForObject(
                                "SELECT onboarding_look_ids::text FROM user_information"
                                        + " WHERE user_id = ?",
                                String.class,
                                userId))
                .isEqualTo(lookIds);
    }

    @Test
    void 다시_저장하면_전체_교체되고_완료_시각은_유지된다() throws Exception {
        saveOnboarding(userId, body).andExpect(status().isOk());
        LocalDateTime first = completedAt(userId);

        int only = OnboardingLookFixture.insert(jdbc, "d", "FEMALE", "{\"OTHER\": 1.0}", 4);
        saveOnboarding(
                        userId,
                        """
                        {"heightCm": null, "weightKg": 50, "personalFit": "OVER",
                         "lookIds": [%d, %d, %d],
                         "personalColor": "WINTER_DEEP"}
                        """
                                .formatted(look2, look3, only))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.information.heightCm").isEmpty())
                .andExpect(jsonPath("$.data.information.weightKg").value(50))
                .andExpect(jsonPath("$.data.information.personalFit").value("OVER"))
                .andExpect(jsonPath("$.data.information.personalColor").value("WINTER_DEEP"))
                .andExpect(jsonPath("$.data.styles.MINIMAL_MODERN", near(0)));

        assertThat(completedAt(userId)).isEqualTo(first);
    }

    @Test
    void 상황은_온보딩에서_저장하지_않는다() throws Exception {
        // 상황은 추천 요청(RECOM-01)마다 고른다. 보내도 저장하지 않는다
        saveOnboarding(userId, body.replace("{", "{\"situations\": [\"WORK\"], "))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.situations", empty()));

        // 취향은 10키 객체로 저장된다 (#92)
        assertThat(
                        jdbc.queryForObject(
                                "SELECT jsonb_typeof(style) FROM user_information WHERE user_id = ?",
                                String.class,
                                userId))
                .isEqualTo("object");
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

        saveOnboarding(userId, body).andExpect(status().isOk());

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
        saveOnboarding(userId, body.replace("SUMMER_COOL", "SUMMER_DARK"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.error.fields[0].field").value("personalColor"));
    }

    @Test
    void 잘못된_입력이면_400() throws Exception {
        int maleLook = OnboardingLookFixture.insert(jdbc, "m", "MALE", "{\"OTHER\": 1.0}", 1);
        int inactiveLook = OnboardingLookFixture.insert(jdbc, "x", "FEMALE", "{\"OTHER\": 1.0}", 1);
        jdbc.update(
                "UPDATE onboarding_looks SET is_active = false WHERE onboarding_look_id = ?",
                inactiveLook);
        String[] bodies = {
            // 3장 미만
            body.replace(lookIds, "[" + look1 + ", " + look2 + "]"),
            // 중복
            body.replace(lookIds, "[" + look1 + ", " + look1 + ", " + look2 + "]"),
            // 없는 사진
            body.replace(lookIds, "[" + look1 + ", " + look2 + ", 999999]"),
            // 다른 성별 사진
            body.replace(lookIds, "[" + look1 + ", " + look2 + ", " + maleLook + "]"),
            // 비활성 사진
            body.replace(lookIds, "[" + look1 + ", " + look2 + ", " + inactiveLook + "]"),
            // 사진 누락
            body.replace("\"lookIds\": " + lookIds + ",", ""),
            // 구 styles 는 받지 않는다 (#92)
            body.replace("{", "{\"styles\": [\"CASUAL_DAILY\"], "),
            // enum 밖 값
            body.replace("\"STANDARD\"", "\"BAGGY\""),
            // 범위 밖
            body.replace("172.5", "99"),
            body.replace("172.5", "172.555"),
            // 핏 누락
            body.replace("\"personalFit\": \"STANDARD\",", ""),
            // 없는 퍼스널 컬러
            body.replace("SUMMER_COOL", "SUMMER_DARK"),
            // 가입 필드는 받지 않는다 (#73)
            body.replace("{", "{\"gender\": \"MALE\", "),
            body.replace("{", "{\"ageGroup\": \"TWENTIES\", "),
        };
        for (String invalid : bodies) {
            saveOnboarding(userId, invalid)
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
                                .content(body))
                .andExpect(status().isUnauthorized());
        saveOnboarding(leftId, body)
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.error.code").value("UNAUTHORIZED"));
    }

    /** JSON 숫자가 Double 또는 BigDecimal 로 온다. */
    private static Matcher<Number> near(double expected) {
        return new CustomTypeSafeMatcher<>("약 " + expected) {
            @Override
            protected boolean matchesSafely(Number actual) {
                return Math.abs(actual.doubleValue() - expected) < 1e-9;
            }
        };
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
