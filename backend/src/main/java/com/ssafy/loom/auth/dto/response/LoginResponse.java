package com.ssafy.loom.auth.dto.response;

/** AUTH-04. expiresIn 은 초(1800). onboardingCompleted 로 FE 가 온보딩 · 홈을 고른다. */
public record LoginResponse(String accessToken, long expiresIn, boolean onboardingCompleted) {}
