package com.ssafy.loom.user.entity;

import jakarta.persistence.AttributeConverter;
import jakarta.persistence.Converter;
import java.util.Map;
import tools.jackson.databind.json.JsonMapper;

/** user_information.style. 구 Style 배열이 남아 있어도 예외 없이 null(온보딩 전)로 읽는다 (#92 #94). */
@Converter
public class StyleVectorConverter implements AttributeConverter<Map<String, Double>, String> {

    private static final JsonMapper JSON = JsonMapper.builder().build();

    @Override
    public String convertToDatabaseColumn(Map<String, Double> vector) {
        return vector == null ? null : JSON.writeValueAsString(vector);
    }

    @Override
    public Map<String, Double> convertToEntityAttribute(String json) {
        return json == null ? null : StyleVectors.read(JSON.readTree(json));
    }
}
