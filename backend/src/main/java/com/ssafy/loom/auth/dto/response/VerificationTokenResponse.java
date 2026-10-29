package com.ssafy.loom.auth.dto.response;

/** AUTH-02. verificationToken 은 일회용, AUTH-03 · 05 에 그대로 보낸다. expiresIn 은 항상 600. */
public record VerificationTokenResponse(String verificationToken, long expiresIn) {}
