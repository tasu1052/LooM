package com.ssafy.loom.global.exception;

import lombok.Getter;

/** 서비스에서 던지는 유일한 예외. 응답 변환은 {@link GlobalExceptionHandler} 가 한다. */
@Getter
public class BusinessException extends RuntimeException {

    private final ErrorCode errorCode;

    public BusinessException(ErrorCode errorCode) {
        super(errorCode.getMessage());
        this.errorCode = errorCode;
    }
}
