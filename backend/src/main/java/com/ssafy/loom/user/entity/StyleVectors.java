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
        return blend(vectors, List.of(), 0);
    }

    /**
     * 피드백 보정 (#93). 합계[k] = Σ 사진[k] + 좋아요 무게 × Σ 좋아요[k] 를 합 1 로 맞춘다. 항상 10키. 싫어요는 "이 옷이 별로" 라서 취향에
     * 넣지 않는다 (그 옷만 AI 가 낮춘다).
     */
    public static Map<String, Double> blend(
            List<Map<String, Double>> looks, List<Map<String, Double>> likes, double likeWeight) {
        Map<String, Double> sums = new LinkedHashMap<>();
        double total = 0;
        for (String key : KEYS) {
            double sum = sum(looks, key) + likeWeight * sum(likes, key);
            sums.put(key, sum);
            total += sum;
        }
        if (total <= 0) throw new IllegalArgumentException("취향 확률이 비어 있습니다");
        double divisor = total;
        sums.replaceAll((key, sum) -> sum / divisor);
        return sums;
    }

    private static double sum(List<Map<String, Double>> vectors, String key) {
        double sum = 0;
        for (Map<String, Double> vector : vectors) {
            sum += vector.getOrDefault(key, 0.0);
        }
        return sum;
    }

    /** clothes.style 의 {choice, confidence, probabilities} 에서 probabilities 를 읽는다. 없으면 null. */
    public static Map<String, Double> fromClothesStyle(Map<String, Object> style) {
        if (style == null || !(style.get("probabilities") instanceof Map<?, ?> probabilities)) {
            return null;
        }
        Map<String, Double> vector = new LinkedHashMap<>();
        for (String key : KEYS) {
            vector.put(
                    key,
                    probabilities.get(key) instanceof Number number ? number.doubleValue() : 0.0);
        }
        return vector;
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
