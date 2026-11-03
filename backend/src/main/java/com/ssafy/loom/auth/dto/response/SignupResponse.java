package com.ssafy.loom.auth.dto.response;

/** AUTH-03. 가입 후 자동 로그인 없음 — 토큰 없이 userId 만 (#15). */
public record SignupResponse(Integer userId) {}
