package com.ssafy.loom.auth.dto.response;

import com.ssafy.loom.global.type.Enums.OAuthLoginStatus;

/** AUTH-08 응답. status 에 따라 필드가 다르다 (docs/api/auth-social.md). */
public sealed interface OAuthLoginResponse {

    OAuthLoginStatus status();

    /** 기존 회원. AUTH-04 와 같은 필드. */
    record Login(
            OAuthLoginStatus status,
            String accessToken,
            long expiresIn,
            boolean onboardingCompleted)
            implements OAuthLoginResponse {

        public Login(String accessToken, long expiresIn, boolean onboardingCompleted) {
            this(OAuthLoginStatus.LOGIN, accessToken, expiresIn, onboardingCompleted);
        }
    }

    /** 처음 온 사용자. signupToken 으로 AUTH-09 가입. suggestedUsername 은 없으면 null 로 내려간다. */
    record SignupRequired(
            OAuthLoginStatus status, String signupToken, String email, String suggestedUsername)
            implements OAuthLoginResponse {

        public SignupRequired(String signupToken, String email, String suggestedUsername) {
            this(OAuthLoginStatus.SIGNUP_REQUIRED, signupToken, email, suggestedUsername);
        }
    }
}
