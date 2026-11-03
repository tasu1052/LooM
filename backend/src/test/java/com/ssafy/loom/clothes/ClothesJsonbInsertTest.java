package com.ssafy.loom.clothes;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.jdbc.core.JdbcTemplate;

/**
 * V5 에서 fit · season 이 JSONB 로 바뀐 뒤에도 V1 의 CHECK(fit IN ('SLIM', ...)) 가 재파싱돼 남아 있어 Jev JSON 적재가 전부
 * 막혔다. V7 이 그 CHECK 를 지웠는지 AI 서버가 넣는 모양 그대로 INSERT 해 확인한다 (S15P31A104-89).
 */
@SpringBootTest
class ClothesJsonbInsertTest {

    @Autowired JdbcTemplate jdbc;

    @Test
    void Jev_판단_JSONB_가_fit_season_CHECK_없이_저장된다() {
        jdbc.update("DELETE FROM clothes WHERE seller = 'test' AND product_id = 'jsonb-check'");

        Integer id =
                jdbc.queryForObject(
                        """
                        INSERT INTO clothes (product_id, seller, brand_name, clothes_name, price,
                            main_category, gender, signature_color, image_url, purchase_url,
                            fit, season, style, situation, pattern, silhouette, material_texture)
                        VALUES ('jsonb-check', 'test', 'brand', 'tee', 10000,
                            'TOP', 'UNISEX', '#112233', 'http://img', 'http://buy',
                            '{"choice": "SLIM", "confidence": 0.9}'::jsonb,
                            '{"choice": "SUMMER", "confidence": 0.8}'::jsonb,
                            '{"choice": "CASUAL_DAILY"}'::jsonb, '{"DAILY": 0.9}'::jsonb,
                            '{"choice": "SOLID"}'::jsonb, '{"choice": "BOXY"}'::jsonb,
                            '{"choice": "KNIT"}'::jsonb)
                        RETURNING clothes_id
                        """,
                        Integer.class);

        assertThat(id).isNotNull();
        assertThat(
                        jdbc.queryForObject(
                                "SELECT fit ->> 'choice' FROM clothes WHERE clothes_id = ?",
                                String.class,
                                id))
                .isEqualTo("SLIM");
        jdbc.update("DELETE FROM clothes WHERE clothes_id = ?", id);
    }
}
