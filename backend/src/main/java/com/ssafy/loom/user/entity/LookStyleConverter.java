package com.ssafy.loom.user.entity;

import jakarta.persistence.AttributeConverter;
import jakarta.persistence.Converter;
import java.util.Map;
import tools.jackson.databind.json.JsonMapper;

/**
 * onboarding_looks.style 의 {choice, confidence, probabilities} 에서 probabilities 만 읽는다. 앱은 이 표에 저장하지
 * 않는다.
 */
@Converter
public class LookStyleConverter implements AttributeConverter<Map<String, Double>, String> {

    private static final JsonMapper JSON = JsonMapper.builder().build();

    @Override
    public String convertToDatabaseColumn(Map<String, Double> probabilities) {
        return probabilities == null
                ? null
                : JSON.writeValueAsString(Map.of("probabilities", probabilities));
    }

    @Override
    public Map<String, Double> convertToEntityAttribute(String json) {
        return json == null ? null : StyleVectors.read(JSON.readTree(json).get("probabilities"));
    }
}
