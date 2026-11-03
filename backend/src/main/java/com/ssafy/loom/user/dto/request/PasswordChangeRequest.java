package com.ssafy.loom.user.dto.request;

import com.ssafy.loom.global.util.Passwords;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;

/** USER-04. 새 비밀번호는 가입과 같은 규칙. */
public record PasswordChangeRequest(
        @NotBlank String currentPassword,
        @NotNull @Pattern(regexp = Passwords.REGEX, message = Passwords.MESSAGE)
                String newPassword) {}
