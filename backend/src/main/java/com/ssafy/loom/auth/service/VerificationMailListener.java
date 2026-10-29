package com.ssafy.loom.auth.service;

import com.ssafy.loom.auth.client.VerificationMailClient;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.scheduling.annotation.Async;
import org.springframework.stereotype.Component;
import org.springframework.transaction.event.TransactionPhase;
import org.springframework.transaction.event.TransactionalEventListener;

/**
 * AUTH-01 의 메일 발송. DB 에 코드가 확실히 저장된 뒤(AFTER_COMMIT) 별도 스레드(@Async)에서 보낸다 → SMTP 가 느려도 응답은 기다리지 않고,
 * 롤백된 코드는 메일로 나가지 않는다.
 */
@Slf4j
@Component
@RequiredArgsConstructor
public class VerificationMailListener {

    private final VerificationMailClient mailClient;

    @Async
    @TransactionalEventListener(phase = TransactionPhase.AFTER_COMMIT)
    public void onCodeIssued(VerificationCodeIssuedEvent event) {
        try {
            mailClient.send(event.email(), event.purpose(), event.code());
        } catch (RuntimeException e) {
            // 응답(202)은 이미 나갔다. 사용자는 60초 뒤 재요청한다. 코드는 로그에 남기지 않는다
            log.warn("인증 메일 발송 실패 purpose={}", event.purpose(), e);
        }
    }
}
