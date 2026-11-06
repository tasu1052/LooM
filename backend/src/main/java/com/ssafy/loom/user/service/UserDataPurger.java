package com.ssafy.loom.user.service;

import java.util.List;
import lombok.RequiredArgsConstructor;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Component;

/**
 * 탈퇴한 회원이 가진 데이터를 지운다 (USER-05, #89). 여러 도메인 표를 한곳에서 지워 빠지는 표가 없게 한다. 호출한 쪽의 트랜잭션에서 실행된다.
 *
 * <p>user_id 로 users 를 참조하는 표가 새로 생기면 여기에 추가한다. 빠뜨리면 그 회원의 데이터가 남는다.
 */
@Component
@RequiredArgsConstructor
public class UserDataPurger {

    /** cody 가 closet_outfits 를 참조하므로 먼저 지운다. */
    private static final List<String> TABLES =
            List.of(
                    "cody",
                    "closet_outfits",
                    "closet_clothes",
                    "recommendation_feedback",
                    "recommendations",
                    "personal_color_diagnoses",
                    "user_information");

    private final JdbcTemplate jdbc;

    public void purge(Integer userId) {
        TABLES.forEach(table -> jdbc.update("DELETE FROM " + table + " WHERE user_id = ?", userId));
    }
}
