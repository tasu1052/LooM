package com.ssafy.loom.user.entity;

import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import tools.jackson.databind.JsonNode;

/** 취향 벡터 (#92). Jev 의 10키 확률이다. OTHER 도 옷 확률에 있어 빼지 않는다. */
public final class StyleVectors {

    public static final List<String> KEYS =
            List.of(
                    "CASUAL_BASIC",
                    "MINIMAL_MODERN",
                    "CLASSIC_FORMAL",
                    "STREET_HIPHOP",
                    "AMEKAJI_WORKWEAR",
                    "GORPCORE_OUTDOOR",
                    "SPORTY_ATHLEISURE",
                    "PREPPY_COLLEGIATE",
                    "ROMANTIC_FEMININE",
                    "OTHER");

    private StyleVectors() {}

    /** 고른 사진들의 확률을 키별로 평균 낸다. 항상 10키이고 합이 1 이 되도록 맞춘다. */
    public static Map<String, Double> average(List<Map<String, Double>> vectors) {
        Map<String, Double> sums = new LinkedHashMap<>();
        double total = 0;
        for (String key : KEYS) {
            double sum = 0;
            for (Map<String, Double> vector : vectors) {
                sum += vector.getOrDefault(key, 0.0);
            }
            sums.put(key, sum);
            total += sum;
        }
        if (total <= 0) throw new IllegalArgumentException("취향 확률이 비어 있습니다");
        double divisor = total;
        sums.replaceAll((key, sum) -> sum / divisor);
        return sums;
    }

    /** JSON 객체를 벡터로 읽는다. 객체가 아니면(구 Style 배열) null 이다 (#92). */
    static Map<String, Double> read(JsonNode node) {
        if (node == null || !node.isObject()) return null;
        Map<String, Double> vector = new LinkedHashMap<>();
        for (String key : KEYS) {
            JsonNode value = node.get(key);
            vector.put(key, value == null ? 0.0 : value.asDouble());
        }
        return vector;
    }
}
