package com.ssafy.loom.auth.dto.request;

import com.ssafy.loom.global.util.Emails;
import com.ssafy.loom.global.util.Passwords;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

/** AUTH-05. 새 비밀번호는 가입과 같은 규칙. */
public record PasswordResetRequest(
        @NotBlank @Email @Size(max = 254) String email,
        @NotNull @Pattern(regexp = Passwords.REGEX, message = Passwords.MESSAGE) String newPassword,
        @NotBlank String verificationToken) {

    public PasswordResetRequest {
        email = Emails.normalize(email);
    }
}
