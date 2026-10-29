package com.ssafy.loom.auth.dto.request;

import com.ssafy.loom.global.type.Enums.VerificationPurpose;
import com.ssafy.loom.global.util.Emails;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

/** AUTH-01. 이메일은 받자마자 정규화하므로 검증 · 처리 모두 정규화된 값으로 한다. */
public record SendVerificationEmailRequest(
        @NotBlank @Email @Size(max = 254) String email, @NotNull VerificationPurpose purpose) {

    public SendVerificationEmailRequest {
        email = Emails.normalize(email);
    }
}
