package com.ssafy.loom.auth.refresh;

/**
 * AUTH-06 거절 — 응답은 항상 {@code 401 UNAUTHORIZED}. {@link #clearCookie()} 면 쿠키도 지운다 (없음 · 만료 · 폐기 · 탈취
 * · 탈퇴). 회전 직후 경합이면 같은 브라우저가 이미 새 쿠키를 받았을 수 있어 쿠키를 건드리지 않는다.
 */
public class RefreshRejectedException extends RuntimeException {

    private final boolean clearCookie;

    public RefreshRejectedException(boolean clearCookie) {
        super("refresh rejected");
        this.clearCookie = clearCookie;
    }

    public boolean clearCookie() {
        return clearCookie;
    }
}
