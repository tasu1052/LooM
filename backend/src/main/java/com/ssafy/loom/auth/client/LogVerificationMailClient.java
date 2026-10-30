package com.ssafy.loom.auth.client;

import com.ssafy.loom.global.type.Enums.VerificationPurpose;
import lombok.extern.slf4j.Slf4j;
import org.springframework.context.annotation.Profile;
import org.springframework.stereotype.Component;

/**
 * 메일 계정(MAIL_USERNAME · MAIL_PASSWORD)이 비어 있으면 Gmail 없이 개발하도록 메일 대신 서버 로그에 코드를 찍는다 (#72). 코드를 로그에
 * 남기는 유일한 예외.
 */
@Slf4j
@Component
@Profile("test")
public class LogVerificationMailClient implements VerificationMailClient {

    @Override
    public void send(String email, VerificationPurpose purpose, String code) {
        log.info("[메일 대체] 인증 코드 email={} purpose={} code={}", email, purpose, code);
    }
}
