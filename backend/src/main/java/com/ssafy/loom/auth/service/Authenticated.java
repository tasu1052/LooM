package com.ssafy.loom.auth.service;

/**
 * 로그인에 성공한 응답 + refresh 쿠키를 발급할 사용자. 컨트롤러가 userId 로 쿠키를 붙인다 (#87).
 *
 * @param userId null 이면 로그인이 아니다 (AUTH-08 SIGNUP_REQUIRED) — 쿠키를 붙이지 않는다
 */
public record Authenticated<T>(T body, Integer userId) {}
