package com.ssafy.loom.auth.dto.request;

import com.ssafy.loom.global.type.Enums.AgeGroup;
import com.ssafy.loom.global.type.Enums.Gender;
import jakarta.validation.constraints.AssertTrue;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

/** AUTH-09. 가입 필드 규칙은 AUTH-03 과 같고 비밀번호 · 이메일은 받지 않는다 (이메일은 번호표에 있다, #73 #75 #85). */
public record OAuthSignupRequest(
        @NotBlank String signupToken,
        @NotBlank @Size(max = 50) String username,
        @NotNull Gender gender,
        @NotNull AgeGroup ageGroup,
        @NotNull @AssertTrue(message = "이용약관에 동의해주세요.") Boolean termsAgreed,
        Boolean rememberMe) {

    public OAuthSignupRequest {
        username = username == null ? null : username.strip();
    }

    /** 로그인 유지 체크 여부. 없으면 false (#90) */
    public boolean remember() {
        return Boolean.TRUE.equals(rememberMe);
    }
}
