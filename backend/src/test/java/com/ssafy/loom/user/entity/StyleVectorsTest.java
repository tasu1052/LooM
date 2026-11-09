package com.ssafy.loom.user.entity;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.assertj.core.api.Assertions.within;

import java.util.List;
import java.util.Map;
import org.junit.jupiter.api.Test;

class StyleVectorsTest {

    static final Map<String, Double> MINIMAL = Map.of("MINIMAL_MODERN", 1.0);
    static final Map<String, Double> STREET = Map.of("STREET_HIPHOP", 1.0);

    static void assertTenKeysSumOne(Map<String, Double> vector) {
        assertThat(vector).containsOnlyKeys(StyleVectors.KEYS);
        assertThat(vector.values().stream().mapToDouble(Double::doubleValue).sum())
                .isCloseTo(1.0, within(1e-9));
        assertThat(vector.values()).allMatch(v -> v >= 0);
    }

    @Test
    void 좋아요한_옷의_스타일을_더해서_합_1() {
        // 사진: 미니멀 2장 · 스트릿 1장, 좋아요 스트릿 1번 (0.5)
        // 합계 미니멀 2, 스트릿 1 + 0.5 = 1.5 → 2/3.5 · 1.5/3.5
        Map<String, Double> v =
                StyleVectors.blend(List.of(MINIMAL, MINIMAL, STREET), List.of(STREET), 0.5);

        assertTenKeysSumOne(v);
        assertThat(v.get("MINIMAL_MODERN")).isCloseTo(2 / 3.5, within(1e-9));
        assertThat(v.get("STREET_HIPHOP")).isCloseTo(1.5 / 3.5, within(1e-9));
    }

    @Test
    void 좋아요를_많이_해도_사진으로_고른_스타일은_0_이_되지_않는다() {
        Map<String, Double> v =
                StyleVectors.blend(
                        List.of(MINIMAL), List.of(STREET, STREET, STREET, STREET, STREET), 0.5);

        assertTenKeysSumOne(v);
        assertThat(v.get("MINIMAL_MODERN")).isCloseTo(1 / 3.5, within(1e-9));
    }

    @Test
    void 무게가_바뀌면_결과도_바뀐다() {
        Map<String, Double> light = StyleVectors.blend(List.of(MINIMAL), List.of(STREET), 0.5);
        Map<String, Double> heavy = StyleVectors.blend(List.of(MINIMAL), List.of(STREET), 1.0);

        assertThat(light.get("STREET_HIPHOP")).isCloseTo(0.5 / 1.5, within(1e-9));
        assertThat(heavy.get("STREET_HIPHOP")).isCloseTo(0.5, within(1e-9));
    }

    @Test
    void 좋아요가_없으면_사진_평균과_같다() {
        Map<String, Double> v = StyleVectors.blend(List.of(MINIMAL, STREET), List.of(), 0.5);

        assertThat(v).isEqualTo(StyleVectors.average(List.of(MINIMAL, STREET)));
        assertThat(v.get("MINIMAL_MODERN")).isEqualTo(0.5);
    }

    @Test
    void 확률이_비어_있으면_예외() {
        assertThatThrownBy(() -> StyleVectors.average(List.of(Map.of())))
                .isInstanceOf(IllegalArgumentException.class);
    }

    @Test
    void 옷_style_에서_probabilities_를_10키로_읽는다() {
        Map<String, Double> v =
                StyleVectors.fromClothesStyle(
                        Map.of(
                                "choice",
                                "OTHER",
                                "confidence",
                                0.4,
                                "probabilities",
                                Map.of("OTHER", 0.75, "CASUAL_BASIC", 1)));

        assertThat(v).containsOnlyKeys(StyleVectors.KEYS);
        assertThat(v.get("OTHER")).isEqualTo(0.75);
        assertThat(v.get("CASUAL_BASIC")).isEqualTo(1.0);
        assertThat(StyleVectors.fromClothesStyle(Map.of("choice", "OTHER"))).isNull();
        assertThat(StyleVectors.fromClothesStyle(null)).isNull();
    }
}
