package com.ssafy.loom.auth.refresh;

import org.springframework.http.ResponseCookie;
import org.springframework.stereotype.Component;

/**
 * {@code loom_refresh} 쿠키 (DECISIONS #87). HttpOnly 라 JS 가 못 읽고, Path 가 {@code /api/auth} 라 재발급 ·
 * 로그아웃에만 실린다. SameSite=Strict 가 CSRF 1차 방어다 (운영 loom.ai.kr ↔ api.loom.ai.kr 은 같은 사이트라 실린다).
 */
@Component
public class RefreshCookies {

    public static final String NAME = "loom_refresh";
    private static final String PATH = "/api/auth";

    private final RefreshTokenStore store;
    private final RefreshProperties properties;

    public RefreshCookies(RefreshTokenStore store, RefreshProperties properties) {
        this.store = store;
        this.properties = properties;
    }

    /** 새 family 로 refresh 를 발급해 쿠키로 만든다 (로그인 성공 응답에 붙인다). */
    public ResponseCookie issueFor(Integer userId, boolean remember) {
        return of(store.issue(userId, remember), remember);
    }

    /** 로그인 유지면 14일, 아니면 Max-Age 없는 세션 쿠키라 브라우저를 끌 때 사라진다 (#90). */
    public ResponseCookie of(String token, boolean remember) {
        ResponseCookie.ResponseCookieBuilder cookie = base(token);
        if (remember) cookie.maxAge(properties.validity());
        return cookie.build();
    }

    /** 같은 이름 · 경로로 Max-Age=0 을 보내 브라우저 쿠키를 지운다. */
    public ResponseCookie cleared() {
        return base("").maxAge(0).build();
    }

    private ResponseCookie.ResponseCookieBuilder base(String value) {
        return ResponseCookie.from(NAME, value)
                .path(PATH)
                .httpOnly(true)
                .secure(properties.cookieSecure())
                .sameSite("Strict");
    }
}
