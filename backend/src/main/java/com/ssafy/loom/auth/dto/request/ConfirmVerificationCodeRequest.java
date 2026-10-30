package com.ssafy.loom.auth.dto.request;

import com.ssafy.loom.global.type.Enums.VerificationPurpose;
import com.ssafy.loom.global.util.Emails;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

/** AUTH-02. code 는 숫자 6자리. */
public record ConfirmVerificationCodeRequest(
        @NotBlank @Email @Size(max = 254) String email,
        @NotNull VerificationPurpose purpose,
        @NotNull @Pattern(regexp = "^\\d{6}$") String code) {

    public ConfirmVerificationCodeRequest {
        email = Emails.normalize(email);
    }
}
