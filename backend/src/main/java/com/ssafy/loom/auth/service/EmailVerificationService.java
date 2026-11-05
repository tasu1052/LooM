package com.ssafy.loom.auth.service;

import com.ssafy.loom.auth.dto.response.VerificationCodeResponse;
import com.ssafy.loom.auth.dto.response.VerificationTokenResponse;
import com.ssafy.loom.auth.entity.EmailVerification;
import com.ssafy.loom.auth.repository.EmailVerificationRepository;
import com.ssafy.loom.global.exception.BusinessException;
import com.ssafy.loom.global.exception.ErrorCode;
import com.ssafy.loom.global.type.Enums.VerificationPurpose;
import com.ssafy.loom.user.service.UserService;
import java.security.SecureRandom;
import java.time.Clock;
import java.time.Duration;
import java.time.LocalDateTime;
import java.util.Base64;
import lombok.RequiredArgsConstructor;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** AUTH-01 인증 이메일 요청 · AUTH-02 코드 확인 (docs/api/auth-verification.md). 이메일은 정규화된 값으로 받는다. */
@Service
@RequiredArgsConstructor
@Transactional(readOnly = true)
public class EmailVerificationService {

    static final Duration CODE_VALIDITY = Duration.ofMinutes(5);
    static final Duration RESEND_INTERVAL = Duration.ofSeconds(60);
    static final Duration TOKEN_VALIDITY = Duration.ofMinutes(10);
    private static final int TOKEN_BYTES = 32;

    private static final SecureRandom RANDOM = new SecureRandom();

    private final EmailVerificationRepository verificationRepository;
    private final UserService userService;
    private final VerificationHasher hasher;
    private final ApplicationEventPublisher eventPublisher;
    private final Clock clock;

    /** AUTH-01. 코드를 저장하고 메일 발송을 접수한다. 메일은 커밋 후 비동기라 성공 여부와 무관하게 202. */
    @Transactional
    public VerificationCodeResponse requestCode(String email, VerificationPurpose purpose) {
        checkMembership(email, purpose);
        LocalDateTime now = LocalDateTime.now(clock);
        verificationRepository
                .findFirstByEmailAndPurposeOrderByCreatedAtDescIdDesc(email, purpose)
                .filter(last -> last.getCreatedAt().isAfter(now.minus(RESEND_INTERVAL)))
                .ifPresent(
                        last -> {
                            throw new BusinessException(ErrorCode.RATE_LIMITED);
                        });

        verificationRepository.expireOpenCodes(email, purpose, now);
        String code = "%06d".formatted(RANDOM.nextInt(1_000_000));
        verificationRepository.save(
                EmailVerification.builder()
                        .email(email)
                        .purpose(purpose)
                        .codeHash(hasher.hash(code))
                        .createdAt(now)
                        .expiresAt(now.plus(CODE_VALIDITY))
                        .build());
        eventPublisher.publishEvent(new VerificationCodeIssuedEvent(email, purpose, code));
        return new VerificationCodeResponse(CODE_VALIDITY.toSeconds());
    }

    /** AUTH-02. 가장 최근 요청의 코드만 본다. 틀린 횟수는 예외를 던져도 저장해야 하므로 BusinessException 에 롤백하지 않는다. */
    @Transactional(noRollbackFor = BusinessException.class)
    public VerificationTokenResponse confirmCode(
            String email, VerificationPurpose purpose, String code) {
        LocalDateTime now = LocalDateTime.now(clock);
        EmailVerification verification =
                verificationRepository
                        .findLatestForUpdate(email, purpose)
                        .filter(v -> v.isCodeOpen(now))
                        .orElseThrow(() -> new BusinessException(ErrorCode.VERIFICATION_FAILED));

        if (!hasher.matches(code, verification.getSecretHash())) {
            verification.recordFailedAttempt();
            throw new BusinessException(ErrorCode.VERIFICATION_FAILED);
        }

        String token = newToken();
        verification.verify(hasher.hash(token), now, now.plus(TOKEN_VALIDITY));
        return new VerificationTokenResponse(token, TOKEN_VALIDITY.toSeconds());
    }

    /**
     * AUTH-03 · 05. verificationToken 이 (email, purpose) 의 확인된 · 미사용 · 미만료 토큰이면 사용 처리한다. 호출한 쪽
     * 트랜잭션에 묶이므로 가입 · 재설정이 실패하면 사용 처리도 되돌려진다.
     */
    @Transactional
    public void consumeToken(String email, VerificationPurpose purpose, String token) {
        LocalDateTime now = LocalDateTime.now(clock);
        EmailVerification verification =
                verificationRepository
                        .findLatestVerifiedForUpdate(email, purpose)
                        .filter(v -> v.isTokenUsable(now))
                        .filter(v -> hasher.matches(token, v.getSecretHash()))
                        .orElseThrow(() -> new BusinessException(ErrorCode.VERIFICATION_FAILED));
        verification.consume(now);
    }

    private void checkMembership(String email, VerificationPurpose purpose) {
        switch (purpose) {
            case SIGNUP -> {
                if (userService.isEmailTaken(email)) {
                    throw new BusinessException(ErrorCode.EMAIL_ALREADY_EXISTS);
                }
            }
            case PASSWORD_RESET -> {
                // 탈퇴 회원도 미가입으로 본다 (#70)
                if (!userService.isActiveMemberEmail(email)) {
                    throw new BusinessException(ErrorCode.RESOURCE_NOT_FOUND);
                }
                // 소셜 회원은 비밀번호가 없다 — 메일을 보내지 않고 가입한 제공자로 안내 (#86)
                userService
                        .findSocialProvider(email)
                        .ifPresent(
                                provider -> {
                                    throw UserService.socialAccount(provider);
                                });
            }
        }
    }

    /** 32바이트 랜덤, base64url (패딩 없음, 43자). */
    private static String newToken() {
        byte[] bytes = new byte[TOKEN_BYTES];
        RANDOM.nextBytes(bytes);
        return Base64.getUrlEncoder().withoutPadding().encodeToString(bytes);
    }
}
