package com.ssafy.loom.user.controller;

import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.contains;
import static org.hamcrest.Matchers.empty;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.ssafy.loom.global.security.JwtProvider;
import com.ssafy.loom.user.OnboardingLookFixture;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.HttpHeaders;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;

/** USER-06 온보딩 코디 사진 목록 (#91). */
@SpringBootTest
@AutoConfigureMockMvc
class OnboardingLooksApiTest {

    private static final String VECTOR = "{\"CASUAL_BASIC\": 1.0}";

    @Autowired MockMvc mockMvc;
    @Autowired JdbcTemplate jdbc;
    @Autowired JwtProvider jwtProvider;

    int userId;

    @BeforeEach
    void setUp() {
        OnboardingLookFixture.clear(jdbc);
        String mine = " IN (SELECT user_id FROM users WHERE email LIKE '%@looks.test')";
        jdbc.update("DELETE FROM user_information WHERE user_id" + mine);
        jdbc.update("DELETE FROM users WHERE email LIKE '%@looks.test'");
        userId = insertUser("me@looks.test", false);
        jdbc.update(
                "INSERT INTO user_information (user_id, gender, age_group) VALUES (?, 'FEMALE',"
                        + " 'EARLY_TWENTIES')",
                userId);
    }

    @Test
    void 내_성별의_활성_사진만_sort_order_순서로_준다() throws Exception {
        int second = OnboardingLookFixture.insert(jdbc, "f2", "FEMALE", VECTOR, 2);
        int first = OnboardingLookFixture.insert(jdbc, "f1", "FEMALE", VECTOR, 1);
        OnboardingLookFixture.insert(jdbc, "m1", "MALE", VECTOR, 1);
        int inactive = OnboardingLookFixture.insert(jdbc, "off", "FEMALE", VECTOR, 3);
        int deleted = OnboardingLookFixture.insert(jdbc, "gone", "FEMALE", VECTOR, 4);
        jdbc.update(
                "UPDATE onboarding_looks SET is_active = false WHERE onboarding_look_id = ?",
                inactive);
        jdbc.update(
                "UPDATE onboarding_looks SET deleted_at = CURRENT_TIMESTAMP"
                        + " WHERE onboarding_look_id = ?",
                deleted);

        looks(userId)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data[*].lookId", contains(first, second)))
                .andExpect(jsonPath("$.data[0].imageUrl").value("http://img/f1"));
    }

    @Test
    void 응답에_스타일_판단값과_원본_주소를_내려주지_않는다() throws Exception {
        OnboardingLookFixture.insert(jdbc, "f1", "FEMALE", VECTOR, 1);

        String body = looks(userId).andReturn().getResponse().getContentAsString();

        assertThat(body).doesNotContain("style", "probabilities", "original", "confidence");
    }

    @Test
    void 사진이_없거나_가입_성별을_모르면_빈_배열() throws Exception {
        int noInfo = insertUser("noinfo@looks.test", false);

        looks(userId).andExpect(status().isOk()).andExpect(jsonPath("$.data", empty()));
        looks(noInfo).andExpect(status().isOk()).andExpect(jsonPath("$.data", empty()));
    }

    @Test
    void 토큰이_없거나_탈퇴_회원이면_401() throws Exception {
        int left = insertUser("left@looks.test", true);

        mockMvc.perform(get("/api/users/onboarding/looks")).andExpect(status().isUnauthorized());
        looks(left).andExpect(status().isUnauthorized());
    }

    private ResultActions looks(int userId) throws Exception {
        return mockMvc.perform(
                get("/api/users/onboarding/looks")
                        .header(
                                HttpHeaders.AUTHORIZATION,
                                "Bearer " + jwtProvider.issue(userId, "USER").value()));
    }

    private int insertUser(String email, boolean deleted) {
        return jdbc.queryForObject(
                "INSERT INTO users (email, password_hash, username, deleted_at) VALUES (?, 'hash',"
                        + " '루미', "
                        + (deleted ? "CURRENT_TIMESTAMP" : "NULL")
                        + ") RETURNING user_id",
                Integer.class,
                email);
    }
}
