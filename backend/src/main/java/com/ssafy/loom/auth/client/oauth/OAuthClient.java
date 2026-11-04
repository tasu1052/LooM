package com.ssafy.loom.auth.client.oauth;

import com.ssafy.loom.global.type.Enums.AuthProvider;

/**
 * 소셜 제공자 호출 (AUTH-08, DECISIONS #83). code 를 제공자 토큰으로 바꿔 사용자 정보를 한 번 읽고, 제공자 토큰은 버린다.
 *
 * <p>제공자 4xx → {@code OAUTH_CODE_INVALID}, 5xx · 타임아웃(5초) · 이상한 응답 → {@code
 * OAUTH_PROVIDER_UNAVAILABLE}. 재시도하지 않는다 (code 는 1회용).
 */
public interface OAuthClient {

    AuthProvider provider();

    /**
     * @param code 제공자가 FE 콜백에 준 일회용 code
     * @param state FE 콜백의 state. 네이버만 쓰고 나머지는 무시
     */
    OAuthUserInfo fetchUser(String code, String state);
}
