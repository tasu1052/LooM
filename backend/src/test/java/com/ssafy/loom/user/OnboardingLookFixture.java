package com.ssafy.loom.user;

import org.springframework.jdbc.core.JdbcTemplate;

/** 테스트 DB 에 온보딩 코디 사진을 넣는다. look_key 가 test/ 로 시작한다. */
public final class OnboardingLookFixture {

    private OnboardingLookFixture() {}

    public static void clear(JdbcTemplate jdbc) {
        jdbc.update("DELETE FROM onboarding_looks WHERE look_key LIKE 'test/%'");
    }

    public static int insert(
            JdbcTemplate jdbc, String key, String gender, String probabilities, Integer sortOrder) {
        return jdbc.queryForObject(
                "INSERT INTO onboarding_looks (look_key, gender, image_url, original_image_url,"
                        + " style, style_scores, sort_order) VALUES (?, ?, ?, 'http://original',"
                        + " ?::jsonb, '{\"CASUAL_BASIC\": 0.4}'::jsonb, ?)"
                        + " RETURNING onboarding_look_id",
                Integer.class,
                "test/" + key,
                gender,
                "http://img/" + key,
                "{\"choice\": \"CASUAL_BASIC\", \"confidence\": 0.9, \"probabilities\": "
                        + probabilities
                        + "}",
                sortOrder);
    }
}
