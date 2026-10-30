package com.ssafy.loom.auth.entity;

import com.ssafy.loom.global.type.Enums.VerificationPurpose;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.time.LocalDateTime;
import lombok.AccessLevel;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;

/**
 * 인증 한 건. 처음엔 6자리 코드, 확인(AUTH-02)에 성공하면 같은 행이 verificationToken 을 담는다 (#71).
 *
 * <p>{@code secretHash} 는 코드 · 토큰의 HMAC 이다. 평문은 어디에도 저장하지 않는다.
 */
@Entity
@Table(name = "email_verifications")
@Getter
@NoArgsConstructor(access = AccessLevel.PROTECTED)
public class EmailVerification {

    /** 이 횟수만큼 틀리면 코드는 끝 — 새로 요청해야 한다 (#12) */
    public static final int MAX_ATTEMPTS = 5;

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Column(name = "verification_id")
    private Integer id;

    @Column(nullable = false)
    private String email;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false)
    private VerificationPurpose purpose;

    @Column(name = "secret_hash", nullable = false)
    private String secretHash;

    @Column(name = "attempt_count", nullable = false)
    private int attemptCount;

    @Column(name = "expires_at", nullable = false)
    private LocalDateTime expiresAt;

    @Column(name = "verified_at")
    private LocalDateTime verifiedAt;

    @Column(name = "consumed_at")
    private LocalDateTime consumedAt;

    @Column(name = "created_at", nullable = false)
    private LocalDateTime createdAt;

    @Builder
    private EmailVerification(
            String email,
            VerificationPurpose purpose,
            String codeHash,
            LocalDateTime createdAt,
            LocalDateTime expiresAt) {
        this.email = email;
        this.purpose = purpose;
        this.secretHash = codeHash;
        this.attemptCount = 0;
        this.createdAt = createdAt;
        this.expiresAt = expiresAt;
    }

    /** 아직 코드를 입력해 볼 수 있는 상태인가: 미확인 · 미만료 · 시도 남음. */
    public boolean isCodeOpen(LocalDateTime now) {
        return verifiedAt == null && now.isBefore(expiresAt) && attemptCount < MAX_ATTEMPTS;
    }

    public void recordFailedAttempt() {
        attemptCount++;
    }

    /** 코드 확인 성공. 같은 행을 verificationToken 용으로 바꾼다 (#71). */
    public void verify(String tokenHash, LocalDateTime now, LocalDateTime tokenExpiresAt) {
        this.verifiedAt = now;
        this.secretHash = tokenHash;
        this.expiresAt = tokenExpiresAt;
    }

    /** 가입 · 재설정에 쓸 수 있는 verificationToken 인가: 확인됨 · 미사용 · 미만료. */
    public boolean isTokenUsable(LocalDateTime now) {
        return verifiedAt != null && consumedAt == null && now.isBefore(expiresAt);
    }

    /** verificationToken 을 썼다. 같은 토큰으로 다시 가입 · 재설정할 수 없다. */
    public void consume(LocalDateTime now) {
        this.consumedAt = now;
    }
}
