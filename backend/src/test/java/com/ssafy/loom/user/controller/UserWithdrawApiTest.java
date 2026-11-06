package com.ssafy.loom.user.controller;

import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.containsString;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.ssafy.loom.auth.client.oauth.KakaoOAuthClient;
import com.ssafy.loom.auth.client.oauth.OAuthUserInfo;
import com.ssafy.loom.auth.refresh.RefreshTokenStore;
import com.ssafy.loom.global.security.JwtProvider;
import com.ssafy.loom.global.type.Enums.AuthProvider;
import com.ssafy.loom.user.service.UserService;
import jakarta.servlet.http.Cookie;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.util.HexFormat;
import java.util.List;
import java.util.Map;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;

/** USER-05 회원 탈퇴: 개인정보 덮어쓰기 · 재가입 · 세션 폐기를 HTTP → DB · 테스트 Redis 까지 (#89). */
@SpringBootTest
@AutoConfigureMockMvc
class UserWithdrawApiTest {

    private static final String EMAIL = "me@withdraw.test";
    private static final String KAKAO_ID = "wd-kk-1";
    private static final List<String> OWNED_TABLES =
            List.of(
                    "cody",
                    "closet_outfits",
                    "closet_clothes",
                    "recommendation_feedback",
                    "recommendations",
                    "personal_color_diagnoses",
                    "user_information");

    @Autowired MockMvc mockMvc;
    @Autowired JdbcTemplate jdbc;
    @Autowired JwtProvider jwtProvider;
    @Autowired StringRedisTemplate redis;
    @Autowired RefreshTokenStore refreshTokens;
    @Autowired UserService userService;
    @MockitoBean KakaoOAuthClient kakao;

    @BeforeEach
    void setUp() {
        String mine =
                " (SELECT user_id FROM users WHERE email LIKE '%@withdraw.test'"
                        + " OR email LIKE 'deleted-%@deleted.invalid')";
        OWNED_TABLES.forEach(
                table -> jdbc.update("DELETE FROM " + table + " WHERE user_id IN" + mine));
        jdbc.update("DELETE FROM clothes WHERE product_id = 'withdraw-test'");
        jdbc.update(
                "DELETE FROM users WHERE email LIKE '%@withdraw.test'"
                        + " OR email LIKE 'deleted-%@deleted.invalid'");
        jdbc.update("DELETE FROM email_verifications WHERE email LIKE '%@withdraw.test'");
        when(kakao.provider()).thenReturn(AuthProvider.KAKAO);
    }

    @Test
    void 이메일_회원이_탈퇴하면_개인정보를_덮어쓰고_쿠키를_지운다() throws Exception {
        int userId = insertEmailUser();
        insertInformation(userId);
        jdbc.update(
                "INSERT INTO email_verifications (email, purpose, secret_hash, expires_at)"
                        + " VALUES (?, 'SIGNUP', 'hash', CURRENT_TIMESTAMP)",
                EMAIL);

        withdraw(userId)
                .andExpect(status().isNoContent())
                .andExpect(header().string(HttpHeaders.SET_COOKIE, containsString("Max-Age=0")));

        Map<String, Object> row = jdbc.queryForMap("SELECT * FROM users WHERE user_id = ?", userId);
        assertThat(row.get("email")).isEqualTo("deleted-" + userId + "@deleted.invalid");
        assertThat(row.get("username")).isEqualTo("탈퇴한 사용자");
        assertThat(row.get("password_hash")).isEqualTo("WITHDRAWN");
        assertThat(row.get("deleted_at")).isNotNull();
        assertThat(count("user_information WHERE user_id = " + userId)).isZero();
        assertThat(count("email_verifications WHERE email = '" + EMAIL + "'")).isZero();
    }

    @Test
    void 탈퇴하면_그_회원의_데이터만_지우고_다른_회원_데이터는_남긴다() throws Exception {
        int userId = insertEmailUser();
        int otherId = insertUser("other@withdraw.test");
        Integer clothesId = insertClothes();
        insertOwnedData(userId, clothesId);
        insertOwnedData(otherId, clothesId);

        withdraw(userId).andExpect(status().isNoContent());

        for (String table : OWNED_TABLES) {
            assertThat(count(table + " WHERE user_id = " + userId)).as(table).isZero();
            assertThat(count(table + " WHERE user_id = " + otherId)).as(table).isEqualTo(1);
        }
        assertThat(count("clothes WHERE clothes_id = " + clothesId)).isEqualTo(1);
    }

    @Test
    void 이메일_회원은_탈퇴_뒤_같은_이메일을_다시_쓸_수_있다() throws Exception {
        int userId = insertEmailUser();
        assertThat(userService.isEmailTaken(EMAIL)).isTrue();

        withdraw(userId).andExpect(status().isNoContent());

        assertThat(userService.isEmailTaken(EMAIL)).isFalse();
    }

    @Test
    void 소셜_회원은_탈퇴_뒤_같은_계정으로_오면_첫_가입이_된다() throws Exception {
        int userId = insertKakaoUser();
        when(kakao.fetchUser(any(), any()))
                .thenReturn(new OAuthUserInfo(KAKAO_ID, EMAIL, true, "루미"));
        oauthLogin().andExpect(jsonPath("$.data.status").value("LOGIN"));

        withdraw(userId).andExpect(status().isNoContent());

        assertThat(
                        jdbc.queryForObject(
                                "SELECT provider_user_id FROM users WHERE user_id = ?",
                                String.class,
                                userId))
                .isEqualTo("deleted-" + userId);
        oauthLogin().andExpect(jsonPath("$.data.status").value("SIGNUP_REQUIRED"));
    }

    @Test
    void 탈퇴하면_모든_기기의_refresh_가_폐기된다() throws Exception {
        int userId = insertEmailUser();
        String laptop = refreshTokens.issue(userId);
        String phone = refreshTokens.issue(userId);

        withdraw(userId).andExpect(status().isNoContent());

        refresh(laptop).andExpect(status().isUnauthorized());
        refresh(phone).andExpect(status().isUnauthorized());
        assertThat(redis.hasKey("refresh-family:" + familyOf(laptop))).isFalse();
    }

    @Test
    void 탈퇴한_토큰은_내_정보_조회와_재탈퇴가_401() throws Exception {
        int userId = insertEmailUser();
        withdraw(userId).andExpect(status().isNoContent());

        mockMvc.perform(get("/api/users").header(HttpHeaders.AUTHORIZATION, bearer(userId)))
                .andExpect(status().isUnauthorized());
        withdraw(userId).andExpect(status().isUnauthorized());
    }

    @Test
    void 토큰이_없으면_401() throws Exception {
        mockMvc.perform(delete("/api/users")).andExpect(status().isUnauthorized());
    }

    // ── helpers ──────────────────────────────────────────

    private int insertEmailUser() {
        return insertUser(EMAIL);
    }

    private int insertUser(String email) {
        return jdbc.queryForObject(
                "INSERT INTO users (email, password_hash, username) VALUES (?, 'hash', '지수')"
                        + " RETURNING user_id",
                Integer.class,
                email);
    }

    private Integer insertClothes() {
        return jdbc.queryForObject(
                """
                INSERT INTO clothes (product_id, seller, brand_name, clothes_name, price,
                    main_category, gender, signature_color, image_url, purchase_url,
                    fit, season, style, situation, pattern, silhouette, material_texture)
                VALUES ('withdraw-test', 'test', 'brand', 'tee', 10000,
                    'TOP', 'UNISEX', '#112233', 'http://img', 'http://buy',
                    '{"choice": "SLIM", "confidence": 0.9}'::jsonb,
                    '{"choice": "SUMMER", "confidence": 0.8}'::jsonb,
                    '{"choice": "CASUAL_DAILY"}'::jsonb, '{"DAILY": 0.9}'::jsonb,
                    '{"choice": "SOLID"}'::jsonb, '{"choice": "BOXY"}'::jsonb,
                    '{"choice": "KNIT"}'::jsonb)
                RETURNING clothes_id
                """,
                Integer.class);
    }

    private void insertOwnedData(int userId, int clothesId) {
        insertInformation(userId);
        Integer outfitId =
                jdbc.queryForObject(
                        "INSERT INTO closet_outfits (user_id) VALUES (?) RETURNING closet_outfit_id",
                        Integer.class,
                        userId);
        jdbc.update(
                "INSERT INTO cody (user_id, clothes_list, closet_outfit_id)"
                        + " VALUES (?, '[]'::jsonb, ?)",
                userId,
                outfitId);
        jdbc.update(
                "INSERT INTO closet_clothes (user_id, clothes_id) VALUES (?, ?)",
                userId,
                clothesId);
        jdbc.update(
                "INSERT INTO recommendation_feedback (user_id, clothes_id, feedback)"
                        + " VALUES (?, ?, 'LIKE')",
                userId,
                clothesId);
        jdbc.update("INSERT INTO recommendations (user_id) VALUES (?)", userId);
        jdbc.update("INSERT INTO personal_color_diagnoses (user_id) VALUES (?)", userId);
    }

    private int insertKakaoUser() {
        return jdbc.queryForObject(
                "INSERT INTO users (email, username, provider, provider_user_id)"
                        + " VALUES (?, '지수', 'KAKAO', ?) RETURNING user_id",
                Integer.class,
                EMAIL,
                KAKAO_ID);
    }

    private void insertInformation(int userId) {
        jdbc.update(
                "INSERT INTO user_information (user_id, gender, age_group)"
                        + " VALUES (?, 'FEMALE', 'EARLY_TWENTIES')",
                userId);
    }

    private ResultActions withdraw(int userId) throws Exception {
        return mockMvc.perform(
                delete("/api/users").header(HttpHeaders.AUTHORIZATION, bearer(userId)));
    }

    private ResultActions oauthLogin() throws Exception {
        return mockMvc.perform(
                post("/api/auth/oauth/kakao")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"code\":\"c\"}"));
    }

    private ResultActions refresh(String token) throws Exception {
        return mockMvc.perform(
                post("/api/auth/refresh")
                        .header("X-Loom-Client", "web")
                        .cookie(new Cookie("loom_refresh", token)));
    }

    private String bearer(int userId) {
        return "Bearer " + jwtProvider.issue(userId, "USER").value();
    }

    private int count(String fromWhere) {
        return jdbc.queryForObject("SELECT COUNT(*) FROM " + fromWhere, Integer.class);
    }

    private String familyOf(String token) throws Exception {
        String hash =
                HexFormat.of()
                        .formatHex(
                                MessageDigest.getInstance("SHA-256")
                                        .digest(token.getBytes(StandardCharsets.UTF_8)));
        return (String) redis.opsForHash().get("refresh:" + hash, "familyId");
    }
}
