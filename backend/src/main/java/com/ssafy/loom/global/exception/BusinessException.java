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
        this(errorCode, (List<FieldReason>) null);
    }

    public BusinessException(ErrorCode errorCode, List<FieldReason> fields) {
        super(errorCode.getMessage());
        this.errorCode = errorCode;
        this.fields = fields;
    }

    /** 같은 코드인데 상황마다 안내가 다를 때 (예: "이미 카카오로 가입된 이메일이에요"). 응답 message 가 이 값이 된다. */
    public BusinessException(ErrorCode errorCode, String message) {
        super(message);
        this.errorCode = errorCode;
        this.fields = null;
    }
}
