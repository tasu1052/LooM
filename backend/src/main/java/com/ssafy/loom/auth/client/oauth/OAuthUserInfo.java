package com.ssafy.loom.auth.client.oauth;

/**
 * 제공자에서 읽은 사용자 정보. 정규화(이메일 소문자 등)는 호출하는 쪽이 한다.
 *
 * @param providerUserId 제공자 회원번호 (#84 식별자). 항상 있다
 * @param email 이메일. 미동의면 null
 * @param emailVerified 제공자가 인증한 이메일인지. email 이 null 이면 false
 * @param nickname 제공자 닉네임 (suggestedUsername). 없으면 null, 네이버는 항상 null (#85)
 */
public record OAuthUserInfo(
        String providerUserId, String email, boolean emailVerified, String nickname) {}
