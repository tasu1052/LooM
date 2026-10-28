package com.ssafy.loom.global.response;

import com.fasterxml.jackson.annotation.JsonInclude;
import java.util.List;

/**
 * 공통 응답 래퍼 (docs/API.md 1.2).
 *
 * <p>성공은 {@code { "data": ... }}, 오류는 {@code { "error": {...}, "requestId": "..." }}.
 */
@JsonInclude(JsonInclude.Include.NON_NULL)
public record ApiResponse<T>(T data, ErrorBody error, String requestId) {

    public static <T> ApiResponse<T> success(T data) {
        return new ApiResponse<>(data, null, null);
    }

    public static ApiResponse<Void> failure(ErrorBody error, String requestId) {
        return new ApiResponse<>(null, error, requestId);
    }

    /** {@code fields} 는 입력값 오류일 때만 내려간다. */
    @JsonInclude(JsonInclude.Include.NON_NULL)
    public record ErrorBody(String code, String message, List<FieldReason> fields) {}

    public record FieldReason(String field, String reason) {}
}
