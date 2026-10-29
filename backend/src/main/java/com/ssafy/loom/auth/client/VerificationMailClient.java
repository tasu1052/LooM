package com.ssafy.loom.auth.client;

import com.ssafy.loom.global.type.Enums.VerificationPurpose;

/** 인증 코드 메일 발송. dev · prod 는 Gmail SMTP, 자동 테스트만 로그 출력 (#76). */
public interface VerificationMailClient {

    void send(String email, VerificationPurpose purpose, String code);
}
