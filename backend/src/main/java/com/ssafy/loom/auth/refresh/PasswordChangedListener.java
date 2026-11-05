package com.ssafy.loom.auth.refresh;

import com.ssafy.loom.user.service.PasswordChangedEvent;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;
import org.springframework.transaction.event.TransactionPhase;
import org.springframework.transaction.event.TransactionalEventListener;

/**
 * 비밀번호가 바뀌면 모든 기기 로그아웃 (#87). 비밀번호 저장이 확실히 커밋된 뒤(AFTER_COMMIT) 지운다 — 롤백되면 로그인은 그대로 둔다. 이미 발급된
 * access 는 만료(최대 30분)까지 유효하다.
 */
@Component
@RequiredArgsConstructor
public class PasswordChangedListener {

    private final RefreshTokenStore store;

    @TransactionalEventListener(phase = TransactionPhase.AFTER_COMMIT)
    public void onPasswordChanged(PasswordChangedEvent event) {
        store.revokeAll(event.userId());
    }
}
