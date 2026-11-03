package com.ssafy.loom.user.dto.request;

import com.ssafy.loom.global.exception.BusinessException;
import com.ssafy.loom.global.exception.ErrorCode;
import com.ssafy.loom.global.response.ApiResponse.FieldReason;
import com.ssafy.loom.global.type.Enums.AgeGroup;
import com.ssafy.loom.global.type.Enums.Style;
import java.util.ArrayList;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import tools.jackson.databind.JsonNode;

/**
 * USER-03 부분 수정. 보낸 키만 바꾸고 보내지 않은 키(null)는 그대로 둔다.
 *
 * <p>"키를 안 보냄" 과 "null 을 보냄" 을 구분해야 해서(명시적 null 은 400, API.md 1.6) 본문을 {@link JsonNode} 로 받아 직접
 * 검사한다. 상황(situations)은 추천 요청(RECOM-01)마다 고르므로 저장하지 않는다 — 보내도 무시한다.
 */
public record ProfileUpdateRequest(
        String username, AgeGroup ageGroup, List<Style> styles, String personalColor) {

    private static final Set<String> ALLOWED =
            Set.of("username", "ageGroup", "styles", "personalColor");

    /** 아직 FE 마이페이지가 보낼 수 있는 키. 받기만 하고 저장하지 않는다. */
    private static final Set<String> IGNORED = Set.of("situations");

    public static ProfileUpdateRequest from(JsonNode body) {
        if (body == null || !body.isObject()) {
            throw invalid(List.of());
        }
        List<FieldReason> errors = new ArrayList<>();
        Map<String, JsonNode> fields = new LinkedHashMap<>();
        body.properties().forEach(entry -> fields.put(entry.getKey(), entry.getValue()));
        fields.keySet().removeAll(IGNORED);

        for (Map.Entry<String, JsonNode> entry : fields.entrySet()) {
            if (!ALLOWED.contains(entry.getKey())) {
                errors.add(new FieldReason(entry.getKey(), "수정할 수 없는 항목입니다"));
            } else if (entry.getValue().isNull()) {
                errors.add(new FieldReason(entry.getKey(), "null 로 보낼 수 없습니다"));
            }
        }
        if (fields.isEmpty() && !body.has("situations")) {
            errors.add(new FieldReason("body", "수정할 항목을 1개 이상 보내주세요"));
        }
        if (!errors.isEmpty()) {
            throw invalid(errors);
        }

        String username = text(fields.get("username"), "username", errors);
        if (username != null) {
            username = username.strip();
            if (username.isEmpty() || username.length() > 50) {
                errors.add(new FieldReason("username", "1~50자로 입력해주세요"));
            }
        }
        AgeGroup ageGroup = enumValue(fields.get("ageGroup"), "ageGroup", AgeGroup.class, errors);
        List<Style> styles = styles(fields.get("styles"), errors);
        String personalColor = text(fields.get("personalColor"), "personalColor", errors);
        if (personalColor != null && personalColor.isBlank()) {
            errors.add(new FieldReason("personalColor", "퍼스널 컬러를 선택해주세요"));
        }
        if (!errors.isEmpty()) {
            throw invalid(errors);
        }
        return new ProfileUpdateRequest(username, ageGroup, styles, personalColor);
    }

    private static String text(JsonNode node, String field, List<FieldReason> errors) {
        if (node == null) {
            return null;
        }
        if (!node.isString()) {
            errors.add(new FieldReason(field, "문자열이어야 합니다"));
            return null;
        }
        return node.asString();
    }

    private static <E extends Enum<E>> E enumValue(
            JsonNode node, String field, Class<E> type, List<FieldReason> errors) {
        String value = text(node, field, errors);
        if (value == null) {
            return null;
        }
        try {
            return Enum.valueOf(type, value);
        } catch (IllegalArgumentException e) {
            errors.add(new FieldReason(field, "허용되지 않는 값입니다"));
            return null;
        }
    }

    private static List<Style> styles(JsonNode node, List<FieldReason> errors) {
        if (node == null) {
            return null;
        }
        if (!node.isArray() || node.isEmpty()) {
            errors.add(new FieldReason("styles", "1개 이상 선택해주세요"));
            return null;
        }
        List<Style> styles = new ArrayList<>();
        for (JsonNode item : node) {
            Style style = enumValue(item, "styles", Style.class, errors);
            if (style == null) {
                return null;
            }
            styles.add(style);
        }
        if (new HashSet<>(styles).size() != styles.size()) {
            errors.add(new FieldReason("styles", "중복된 스타일이 있습니다"));
            return null;
        }
        return styles;
    }

    private static BusinessException invalid(List<FieldReason> errors) {
        return new BusinessException(ErrorCode.VALIDATION_ERROR, errors.isEmpty() ? null : errors);
    }
}
