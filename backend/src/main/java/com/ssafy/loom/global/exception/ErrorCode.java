package com.ssafy.loom.global.exception;

import lombok.Getter;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;

/** docs/API.md 5장과 1:1. 코드를 추가하면 문서도 같은 MR 에서 고친다. */
@Getter
@RequiredArgsConstructor
public enum ErrorCode {
    VALIDATION_ERROR(HttpStatus.BAD_REQUEST, "입력값을 확인해주세요."),
    VERIFICATION_FAILED(HttpStatus.BAD_REQUEST, "인증 정보가 올바르지 않거나 만료되었습니다."),
    OAUTH_CODE_INVALID(HttpStatus.BAD_REQUEST, "소셜 로그인 정보가 올바르지 않거나 만료되었습니다. 다시 로그인해주세요."),
    OAUTH_EMAIL_REQUIRED(HttpStatus.BAD_REQUEST, "이메일 제공에 동의한 소셜 계정으로만 가입할 수 있어요. 이메일 제공에 동의해주세요."),
    OAUTH_SIGNUP_TOKEN_INVALID(HttpStatus.BAD_REQUEST, "가입 시간이 지났어요. 소셜 로그인부터 다시 해주세요."),
    UNAUTHORIZED(HttpStatus.UNAUTHORIZED, "인증이 필요합니다."),
    ONBOARDING_REQUIRED(HttpStatus.FORBIDDEN, "온보딩을 먼저 완료해주세요."),
    RESOURCE_NOT_FOUND(HttpStatus.NOT_FOUND, "요청한 리소스를 찾을 수 없습니다."),
    EMAIL_ALREADY_EXISTS(HttpStatus.CONFLICT, "이미 가입된 이메일입니다."),
    SOCIAL_ACCOUNT(HttpStatus.CONFLICT, "소셜 로그인으로 가입한 계정이라 비밀번호가 없어요. 가입한 소셜 서비스로 로그인해주세요."),
    ALREADY_SAVED(HttpStatus.CONFLICT, "이미 옷장에 저장된 항목입니다."),
    FEEDBACK_ALREADY_EXISTS(HttpStatus.CONFLICT, "이미 피드백을 등록했습니다."),
    RATE_LIMITED(HttpStatus.TOO_MANY_REQUESTS, "잠시 후 다시 시도해주세요."),
    INTERNAL_ERROR(HttpStatus.INTERNAL_SERVER_ERROR, "서버 오류가 발생했습니다."),
    AI_SERVICE_UNAVAILABLE(HttpStatus.SERVICE_UNAVAILABLE, "AI 서버에 일시적인 문제가 있습니다."),
    TRYON_PROVIDER_UNAVAILABLE(HttpStatus.SERVICE_UNAVAILABLE, "가상 착장 서비스에 일시적인 문제가 있습니다."),
    OAUTH_PROVIDER_UNAVAILABLE(HttpStatus.SERVICE_UNAVAILABLE, "소셜 로그인 서비스에 일시적인 문제가 있습니다.");

    private final HttpStatus status;
    private final String message;

    public String getCode() {
        return name();
    }
}
