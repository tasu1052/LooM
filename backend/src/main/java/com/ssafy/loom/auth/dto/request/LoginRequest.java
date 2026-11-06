package com.ssafy.loom.auth.dto.request;

import com.ssafy.loom.global.util.Emails;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;

/** AUTH-04. 비밀번호는 형식 검사 없이 BCrypt 비교만 — 규칙이 바뀌어도 기존 회원이 로그인할 수 있게. */
public record LoginRequest(
        @NotBlank @Email String email, @NotBlank String password, Boolean rememberMe) {

    public LoginRequest {
        email = Emails.normalize(email);
    }

    /** 로그인 유지 체크 여부. 없으면 false (#90) */
    public boolean remember() {
        return Boolean.TRUE.equals(rememberMe);
    }
}
