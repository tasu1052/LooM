package com.ssafy.loom.auth.dto.request;

import com.ssafy.loom.global.type.Enums.AgeGroup;
import com.ssafy.loom.global.type.Enums.Gender;
import com.ssafy.loom.global.util.Emails;
import jakarta.validation.constraints.AssertTrue;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

/**
 * AUTH-03. 비밀번호는 8~64자, 영문 1 + 숫자 1 필수, 공백 · 비ASCII 금지 (#13 #70). 닉네임은 앞뒤 공백을 지운 뒤 1~50자. 이용약관은
 * true 만 (#75).
 */
public record SignupRequest(
        @NotBlank @Email @Size(max = 254) String email,
        @NotNull
                @Pattern(
                        regexp = "^(?=.*[A-Za-z])(?=.*\\d)[\\x21-\\x7E]{8,64}$",
                        message = "8~64자, 영문과 숫자를 포함해주세요. 공백 · 한글은 쓸 수 없어요.")
                String password,
        @NotBlank @Size(max = 50) String username,
        @NotNull Gender gender,
        @NotNull AgeGroup ageGroup,
        @NotNull @AssertTrue(message = "이용약관에 동의해주세요.") Boolean termsAgreed,
        @NotBlank String verificationToken) {

    public SignupRequest {
        email = Emails.normalize(email);
        username = username == null ? null : username.strip();
    }
}
