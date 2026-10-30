package com.ssafy.loom.auth.service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.ssafy.loom.auth.dto.response.VerificationCodeResponse;
import com.ssafy.loom.auth.dto.response.VerificationTokenResponse;
import com.ssafy.loom.auth.entity.EmailVerification;
import com.ssafy.loom.auth.repository.EmailVerificationRepository;
import com.ssafy.loom.global.exception.BusinessException;
import com.ssafy.loom.global.exception.ErrorCode;
import com.ssafy.loom.global.type.Enums.VerificationPurpose;
import com.ssafy.loom.user.service.UserService;
import java.time.Clock;
import java.time.Instant;
import java.time.LocalDateTime;
import java.time.ZoneOffset;
import java.util.Optional;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.MockitoAnnotations;
import org.springframework.context.ApplicationEventPublisher;

class EmailVerificationServiceTest {

    private static final String EMAIL = "user@loom.style";
    private static final VerificationPurpose SIGNUP = VerificationPurpose.SIGNUP;
    private static final Instant NOW_INSTANT = Instant.parse("2026-10-29T03:00:00Z");
    private static final LocalDateTime NOW = LocalDateTime.ofInstant(NOW_INSTANT, ZoneOffset.UTC);

    @Mock EmailVerificationRepository verificationRepository;
    @Mock UserService userService;
    @Mock ApplicationEventPublisher eventPublisher;

    VerificationHasher hasher =
            new VerificationHasher("test-only-verification-secret-not-for-real-use-0123");
    EmailVerificationService service;

    @BeforeEach
    void setUp() {
        MockitoAnnotations.openMocks(this);
        service =
                new EmailVerificationService(
                        verificationRepository,
                        userService,
                        hasher,
                        eventPublisher,
                        Clock.fixed(NOW_INSTANT, ZoneOffset.UTC));
    }

    // ── AUTH-01 ──────────────────────────────────────────

    @Test
    void 코드_요청_정상이면_HMAC_만_저장하고_커밋_후_메일_이벤트를_낸다() {
        when(userService.isEmailTaken(EMAIL)).thenReturn(false);

        VerificationCodeResponse response = service.requestCode(EMAIL, SIGNUP);

        assertThat(response.expiresIn()).isEqualTo(300);
        ArgumentCaptor<EmailVerification> saved = ArgumentCaptor.forClass(EmailVerification.class);
        verify(verificationRepository).save(saved.capture());
        ArgumentCaptor<VerificationCodeIssuedEvent> event =
                ArgumentCaptor.forClass(VerificationCodeIssuedEvent.class);
        verify(eventPublisher).publishEvent(event.capture());

        String code = event.getValue().code();
        EmailVerification row = saved.getValue();
        assertThat(code).matches("\\d{6}");
        assertThat(row.getSecretHash()).isNotEqualTo(code).isEqualTo(hasher.hash(code));
        assertThat(row.getExpiresAt()).isEqualTo(NOW.plusMinutes(5));
        assertThat(row.getAttemptCount()).isZero();
        verify(verificationRepository).expireOpenCodes(EMAIL, SIGNUP, NOW);
    }

    @Test
    void 비밀번호_재설정은_가입된_회원이면_통과() {
        when(userService.isActiveMemberEmail(EMAIL)).thenReturn(true);

        assertThat(service.requestCode(EMAIL, VerificationPurpose.PASSWORD_RESET).expiresIn())
                .isEqualTo(300);
    }

    @Test
    void 가입된_이메일로_SIGNUP_요청하면_409() {
        when(userService.isEmailTaken(EMAIL)).thenReturn(true);

        assertErrorCode(() -> service.requestCode(EMAIL, SIGNUP), ErrorCode.EMAIL_ALREADY_EXISTS);
        verify(verificationRepository, never()).save(any());
    }

    @Test
    void 미가입_또는_탈퇴_이메일로_PASSWORD_RESET_요청하면_404() {
        when(userService.isActiveMemberEmail(EMAIL)).thenReturn(false);

        assertErrorCode(
                () -> service.requestCode(EMAIL, VerificationPurpose.PASSWORD_RESET),
                ErrorCode.RESOURCE_NOT_FOUND);
    }

    @Test
    void 마지막_요청이_60초_안이면_429_행을_만들지_않는다() {
        givenLatestRow(row(NOW.minusSeconds(59)));

        assertErrorCode(() -> service.requestCode(EMAIL, SIGNUP), ErrorCode.RATE_LIMITED);
        verify(verificationRepository, never()).save(any());
        verify(eventPublisher, never()).publishEvent(any());
    }

    @Test
    void 마지막_요청이_60초_지났으면_새_코드() {
        givenLatestRow(row(NOW.minusSeconds(60)));

        service.requestCode(EMAIL, SIGNUP);

        verify(verificationRepository).expireOpenCodes(EMAIL, SIGNUP, NOW);
        verify(verificationRepository).save(any());
    }

    // ── AUTH-02 ──────────────────────────────────────────

    @Test
    void 코드가_맞으면_같은_행을_토큰_HMAC_으로_바꾸고_10분_유효() {
        EmailVerification row = row(NOW.minusMinutes(1));
        givenLockedRow(row);

        VerificationTokenResponse response = service.confirmCode(EMAIL, SIGNUP, "123456");

        assertThat(response.expiresIn()).isEqualTo(600);
        assertThat(response.verificationToken()).hasSize(43);
        assertThat(row.getVerifiedAt()).isEqualTo(NOW);
        assertThat(row.getSecretHash()).isEqualTo(hasher.hash(response.verificationToken()));
        assertThat(row.getExpiresAt()).isEqualTo(NOW.plusMinutes(10));
    }

    @Test
    void 코드가_틀리면_시도_횟수를_올리고_400() {
        EmailVerification row = row(NOW.minusMinutes(1));
        givenLockedRow(row);

        assertErrorCode(
                () -> service.confirmCode(EMAIL, SIGNUP, "000000"), ErrorCode.VERIFICATION_FAILED);
        assertThat(row.getAttemptCount()).isEqualTo(1);
        assertThat(row.getVerifiedAt()).isNull();
    }

    @Test
    void 다섯_번_틀리면_맞는_코드도_400() {
        EmailVerification row = row(NOW.minusMinutes(1));
        givenLockedRow(row);
        for (int i = 0; i < 5; i++) {
            assertErrorCode(
                    () -> service.confirmCode(EMAIL, SIGNUP, "000000"),
                    ErrorCode.VERIFICATION_FAILED);
        }

        assertErrorCode(
                () -> service.confirmCode(EMAIL, SIGNUP, "123456"), ErrorCode.VERIFICATION_FAILED);
        assertThat(row.getAttemptCount()).isEqualTo(5);
        assertThat(row.getVerifiedAt()).isNull();
    }

    @Test
    void 만료된_코드는_400() {
        givenLockedRow(row(NOW.minusMinutes(5)));

        assertErrorCode(
                () -> service.confirmCode(EMAIL, SIGNUP, "123456"), ErrorCode.VERIFICATION_FAILED);
    }

    @Test
    void 이미_확인한_코드는_400() {
        EmailVerification row = row(NOW.minusMinutes(1));
        givenLockedRow(row);
        service.confirmCode(EMAIL, SIGNUP, "123456");

        assertErrorCode(
                () -> service.confirmCode(EMAIL, SIGNUP, "123456"), ErrorCode.VERIFICATION_FAILED);
    }

    @Test
    void 요청_기록이_없으면_400() {
        when(verificationRepository.findLatestForUpdate(EMAIL, SIGNUP))
                .thenReturn(Optional.empty());

        assertErrorCode(
                () -> service.confirmCode(EMAIL, SIGNUP, "123456"), ErrorCode.VERIFICATION_FAILED);
    }

    // ── AUTH-03 · 05 토큰 사용 ─────────────────────────────

    @Test
    void 유효한_토큰이면_사용_처리한다() {
        EmailVerification row = verifiedRow(NOW.minusMinutes(1));
        givenVerifiedRow(row);

        service.consumeToken(EMAIL, SIGNUP, "the-token");

        assertThat(row.getConsumedAt()).isEqualTo(NOW);
    }

    @Test
    void 토큰이_다르면_400_사용_처리하지_않는다() {
        EmailVerification row = verifiedRow(NOW.minusMinutes(1));
        givenVerifiedRow(row);

        assertErrorCode(
                () -> service.consumeToken(EMAIL, SIGNUP, "other-token"),
                ErrorCode.VERIFICATION_FAILED);
        assertThat(row.getConsumedAt()).isNull();
    }

    @Test
    void 토큰이_10분_지났으면_400() {
        givenVerifiedRow(verifiedRow(NOW.minusMinutes(10)));

        assertErrorCode(
                () -> service.consumeToken(EMAIL, SIGNUP, "the-token"),
                ErrorCode.VERIFICATION_FAILED);
    }

    @Test
    void 쓸_수_있는_토큰이_없으면_400() {
        when(verificationRepository.findLatestVerifiedForUpdate(EMAIL, SIGNUP))
                .thenReturn(Optional.empty());

        assertErrorCode(
                () -> service.consumeToken(EMAIL, SIGNUP, "the-token"),
                ErrorCode.VERIFICATION_FAILED);
    }

    /** verifiedAt 에 확인을 마치고 토큰 the-token 을 받은 행 (토큰 유효 10분) */
    private EmailVerification verifiedRow(LocalDateTime verifiedAt) {
        EmailVerification row = row(verifiedAt.minusMinutes(1));
        row.verify(hasher.hash("the-token"), verifiedAt, verifiedAt.plusMinutes(10));
        return row;
    }

    private void givenVerifiedRow(EmailVerification row) {
        when(verificationRepository.findLatestVerifiedForUpdate(EMAIL, SIGNUP))
                .thenReturn(Optional.of(row));
    }

    /** 코드 123456 으로 createdAt 에 만든 행 (유효 5분) */
    private EmailVerification row(LocalDateTime createdAt) {
        return EmailVerification.builder()
                .email(EMAIL)
                .purpose(SIGNUP)
                .codeHash(hasher.hash("123456"))
                .createdAt(createdAt)
                .expiresAt(createdAt.plusMinutes(5))
                .build();
    }

    private void givenLatestRow(EmailVerification row) {
        when(verificationRepository.findFirstByEmailAndPurposeOrderByCreatedAtDescIdDesc(
                        EMAIL, SIGNUP))
                .thenReturn(Optional.of(row));
    }

    private void givenLockedRow(EmailVerification row) {
        when(verificationRepository.findLatestForUpdate(EMAIL, SIGNUP))
                .thenReturn(Optional.of(row));
    }

    private static void assertErrorCode(Runnable call, ErrorCode expected) {
        assertThatThrownBy(call::run)
                .isInstanceOf(BusinessException.class)
                .extracting("errorCode")
                .isEqualTo(expected);
    }
}
