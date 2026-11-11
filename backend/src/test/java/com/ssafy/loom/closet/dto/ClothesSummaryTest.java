package com.ssafy.loom.closet.dto;

import static org.assertj.core.api.Assertions.assertThat;

import com.ssafy.loom.closet.dto.response.ClosetItemResponse.ClothesSummary;
import com.ssafy.loom.clothes.entity.Clothes;
import java.lang.reflect.Field;
import java.math.BigDecimal;
import java.util.Map;
import org.junit.jupiter.api.Test;

class ClothesSummaryTest {

    @Test
    void 착장_프롬프트용_속성을_담는다() throws Exception {
        Clothes c = clothes();
        set(c, "signatureColor", "#1A2B3C");
        set(c, "fit", Map.of("choice", "OVER", "confidence", 0.9));
        set(c, "pattern", Map.of("choice", "STRIPE"));
        set(c, "silhouette", Map.of("choice", "BOXY"));
        set(c, "materialTexture", Map.of("choice", "KNIT"));
        Map<String, Object> attrs =
                Map.of(
                        "type", "top", "length", "regular", "sleeve", "long", "logo", "none",
                        "neck", "crew");
        set(c, "visualAttrs", attrs);

        ClothesSummary s = ClothesSummary.of(1, c);

        assertThat(s.signatureColor()).isEqualTo("#1A2B3C");
        assertThat(s.fit()).isEqualTo("OVER");
        assertThat(s.pattern()).isEqualTo("STRIPE");
        assertThat(s.silhouette()).isEqualTo("BOXY");
        assertThat(s.materialTexture()).isEqualTo("KNIT");
        assertThat(s.visualAttrs()).isEqualTo(attrs);
        assertThat(s.name()).isEqualTo("n1"); // 기존 필드는 그대로
    }

    @Test
    void 값이_없으면_null() throws Exception {
        Clothes c = clothes(); // choice 없는 JSON, visualAttrs 미적재
        set(c, "fit", Map.of("confidence", 0.5));

        ClothesSummary s = ClothesSummary.of(1, c);

        assertThat(s.fit()).isNull();
        assertThat(s.pattern()).isNull();
        assertThat(s.silhouette()).isNull();
        assertThat(s.materialTexture()).isNull();
        assertThat(s.visualAttrs()).isNull();
    }

    @Test
    void 의류_행이_없으면_id만_남기고_속성은_모두_null() {
        ClothesSummary s = ClothesSummary.of(7, null);

        assertThat(s.clothesId()).isEqualTo(7);
        assertThat(s.available()).isFalse();
        assertThat(s.signatureColor()).isNull();
        assertThat(s.fit()).isNull();
        assertThat(s.pattern()).isNull();
        assertThat(s.silhouette()).isNull();
        assertThat(s.materialTexture()).isNull();
        assertThat(s.visualAttrs()).isNull();
    }

    private static Clothes clothes() throws Exception {
        var ctor = Clothes.class.getDeclaredConstructor();
        ctor.setAccessible(true);
        Clothes c = ctor.newInstance();
        set(c, "id", 1);
        set(c, "name", "n1");
        set(c, "price", new BigDecimal("1000"));
        set(c, "mainCategory", "TOP");
        set(c, "imageUrl", "img");
        set(c, "purchaseUrl", "buy");
        return c;
    }

    private static void set(Object target, String field, Object value) throws Exception {
        Field f = target.getClass().getDeclaredField(field);
        f.setAccessible(true);
        f.set(target, value);
    }
}
