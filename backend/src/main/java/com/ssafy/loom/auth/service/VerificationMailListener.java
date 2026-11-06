package com.ssafy.loom.auth.service;

import com.ssafy.loom.auth.client.VerificationMailClient;
import io.micrometer.core.instrument.Counter;
import io.micrometer.core.instrument.MeterRegistry;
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
    private final MeterRegistry meterRegistry;

    @Async
    @TransactionalEventListener(phase = TransactionPhase.AFTER_COMMIT)
    public void onCodeIssued(VerificationCodeIssuedEvent event) {
        try {
            mailClient.send(event.email(), event.purpose(), event.code());
            count(event, "SUCCESS");
        } catch (RuntimeException e) {
            // 응답(202)은 이미 나갔다. 사용자는 60초 뒤 재요청한다. 코드는 로그에 남기지 않는다
            log.warn("인증 메일 발송 실패 purpose={}", event.purpose(), e);
            count(event, "FAILURE");
        }
    }

    /** 실패는 사용자에게 보이지 않으므로 메트릭으로만 알 수 있다 (S15P31A104-105). 이메일 주소는 라벨에 넣지 않는다 */
    private void count(VerificationCodeIssuedEvent event, String result) {
        Counter.builder("loom.auth.mail")
                .description("인증 메일 발송 결과")
                .tag("purpose", event.purpose().name())
                .tag("result", result)
                .register(meterRegistry)
                .increment();
    }
}
