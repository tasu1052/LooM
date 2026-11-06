package com.ssafy.loom.auth.dto.request;

import jakarta.validation.constraints.NotBlank;

/** AUTH-08. state 는 네이버만 필수 — 없으면 네이버 클라이언트가 호출 전에 400 을 낸다. */
public record OAuthLoginRequest(@NotBlank String code, String state, Boolean rememberMe) {

    /** 로그인 유지 체크 여부. 없으면 false (#90) */
    public boolean remember() {
        return Boolean.TRUE.equals(rememberMe);
    }
}
