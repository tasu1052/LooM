package com.ssafy.loom.auth.dto.response;

/** AUTH-01. expiresIn 은 코드 유효 시간(초), 항상 300. */
public record VerificationCodeResponse(long expiresIn) {}
