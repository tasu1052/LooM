package com.ssafy.loom.global.exception;

import com.ssafy.loom.global.response.ApiResponse.FieldReason;
import java.util.List;
import lombok.Getter;

/** 서비스에서 던지는 유일한 예외. 응답 변환은 {@link GlobalExceptionHandler} 가 한다. */
@Getter
public class BusinessException extends RuntimeException {

    private final ErrorCode errorCode;

    /** 필드별 사유 (`error.fields`). 없으면 null. */
    private final List<FieldReason> fields;

    public BusinessException(ErrorCode errorCode) {
        this(errorCode, null);
    }

    public BusinessException(ErrorCode errorCode, List<FieldReason> fields) {
        super(errorCode.getMessage());
        this.errorCode = errorCode;
        this.fields = fields;
    }
}
