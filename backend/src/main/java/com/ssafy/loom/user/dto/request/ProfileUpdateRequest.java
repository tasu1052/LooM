package com.ssafy.loom.user.dto.request;

import com.ssafy.loom.global.exception.BusinessException;
import com.ssafy.loom.global.exception.ErrorCode;
import com.ssafy.loom.global.response.ApiResponse.FieldReason;
import com.ssafy.loom.global.type.Enums.AgeGroup;
import com.ssafy.loom.global.type.Enums.Fit;
import java.math.BigDecimal;
import java.util.ArrayList;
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
        String username,
        AgeGroup ageGroup,
        BigDecimal heightCm,
        BigDecimal weightKg,
        Fit personalFit,
        List<Integer> lookIds,
        String personalColor) {

    private static final Set<String> ALLOWED =
            Set.of(
                    "username",
                    "ageGroup",
                    "heightCm",
                    "weightKg",
                    "personalFit",
                    "lookIds",
                    "personalColor");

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
        BigDecimal heightCm = decimal(fields.get("heightCm"), "heightCm", 100, 250, errors);
        BigDecimal weightKg = decimal(fields.get("weightKg"), "weightKg", 30, 200, errors);
        Fit personalFit = enumValue(fields.get("personalFit"), "personalFit", Fit.class, errors);
        List<Integer> lookIds = lookIds(fields.get("lookIds"), errors);
        String personalColor = text(fields.get("personalColor"), "personalColor", errors);
        if (personalColor != null && personalColor.isBlank()) {
            errors.add(new FieldReason("personalColor", "퍼스널 컬러를 선택해주세요"));
        }
        if (!errors.isEmpty()) {
            throw invalid(errors);
        }
        return new ProfileUpdateRequest(
                username, ageGroup, heightCm, weightKg, personalFit, lookIds, personalColor);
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

    /** 키 · 몸무게 — USER-02(OnboardingRequest)와 같은 범위, 소수 둘째 자리까지 (user.md). */
    private static BigDecimal decimal(
            JsonNode node, String field, int min, int max, List<FieldReason> errors) {
        if (node == null) {
            return null;
        }
        if (!node.isNumber()) {
            errors.add(new FieldReason(field, "숫자여야 합니다"));
            return null;
        }
        BigDecimal value = node.decimalValue();
        if (value.compareTo(BigDecimal.valueOf(min)) < 0
                || value.compareTo(BigDecimal.valueOf(max)) > 0
                || value.stripTrailingZeros().scale() > 2) {
            errors.add(new FieldReason(field, min + "~" + max + " 사이 소수 둘째 자리까지 입력해주세요"));
            return null;
        }
        return value;
    }

    /** 중복 · 없는 사진은 UserService 가 USER-02 와 같은 규칙으로 검사한다. */
    private static List<Integer> lookIds(JsonNode node, List<FieldReason> errors) {
        if (node == null) {
            return null;
        }
        if (!node.isArray() || node.size() < 3) {
            errors.add(new FieldReason("lookIds", "사진을 3장 이상 골라주세요"));
            return null;
        }
        List<Integer> lookIds = new ArrayList<>();
        for (JsonNode item : node) {
            if (!item.isInt()) {
                errors.add(new FieldReason("lookIds", "허용되지 않는 값입니다"));
                return null;
            }
            lookIds.add(item.asInt());
        }
        return lookIds;
    }

    private static BusinessException invalid(List<FieldReason> errors) {
        return new BusinessException(ErrorCode.VALIDATION_ERROR, errors.isEmpty() ? null : errors);
    }
}
