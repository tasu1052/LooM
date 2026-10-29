package com.ssafy.loom.global.security;

/**
 * 토큰에서 꺼낸 로그인 사용자. 컨트롤러는 보통 {@code @CurrentUser Integer userId} 로 ID 만 받는다.
 *
 * <p>userId 는 요청 본문이 아니라 항상 여기서 가져온다 (docs/API.md 1.3).
 */
public record AuthUser(Integer userId, String role) {}
