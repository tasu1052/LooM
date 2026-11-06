package com.ssafy.loom.auth.service;

import com.ssafy.loom.auth.refresh.RefreshTokenStore;
import com.ssafy.loom.auth.repository.EmailVerificationRepository;
import com.ssafy.loom.user.service.UserWithdrawnEvent;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;
import org.springframework.transaction.event.TransactionPhase;
import org.springframework.transaction.event.TransactionalEventListener;

/** 탈퇴한 회원의 인증 데이터를 정리한다 (#89). 이메일 인증 기록은 탈퇴와 함께 커밋하고, refresh 는 커밋이 확실해진 뒤 끊는다. */
@Component
@RequiredArgsConstructor
public class UserWithdrawnListener {

    private final EmailVerificationRepository emailVerifications;
    private final RefreshTokenStore refreshTokens;

    @TransactionalEventListener(phase = TransactionPhase.BEFORE_COMMIT)
    public void deleteEmailVerifications(UserWithdrawnEvent event) {
        emailVerifications.deleteByEmail(event.email());
    }

    @TransactionalEventListener(phase = TransactionPhase.AFTER_COMMIT)
    public void revokeRefreshTokens(UserWithdrawnEvent event) {
        refreshTokens.revokeAll(event.userId());
    }
}
