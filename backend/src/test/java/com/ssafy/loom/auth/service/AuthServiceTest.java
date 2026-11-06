package com.ssafy.loom.auth.service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.doThrow;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.ssafy.loom.auth.dto.request.LoginRequest;
import com.ssafy.loom.auth.dto.request.PasswordResetRequest;
import com.ssafy.loom.auth.dto.request.SignupRequest;
import com.ssafy.loom.auth.dto.response.LoginResponse;
import com.ssafy.loom.global.exception.BusinessException;
import com.ssafy.loom.global.exception.ErrorCode;
import com.ssafy.loom.global.security.AuthUser;
import com.ssafy.loom.global.security.JwtProperties;
import com.ssafy.loom.global.security.JwtProvider;
import com.ssafy.loom.global.type.Enums.AgeGroup;
import com.ssafy.loom.global.type.Enums.Gender;
import com.ssafy.loom.global.type.Enums.VerificationPurpose;
import com.ssafy.loom.user.dto.response.LoginMember;
import com.ssafy.loom.user.service.UserService;
import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.time.LocalDateTime;
import java.time.ZoneOffset;
import java.util.Optional;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.MockitoAnnotations;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;

class AuthServiceTest {

    private static final String EMAIL = "user@loom.style";
    private static final Instant NOW = Instant.parse("2026-10-29T03:00:00Z");

    @Mock EmailVerificationService emailVerificationService;
    @Mock UserService userService;

    // 테스트 속도를 위해 강도를 낮춘 BCrypt
    PasswordEncoder passwordEncoder = new BCryptPasswordEncoder(4);
    Clock clock = Clock.fixed(NOW, ZoneOffset.UTC);
    JwtProvider jwtProvider =
            new JwtProvider(
                    new JwtProperties(
                            "test-only-jwt-secret-not-for-real-use-0123456789",
                            Duration.ofMinutes(30)),
                    clock);
    AuthService service;

    @BeforeEach
    void setUp() {
        MockitoAnnotations.openMocks(this);
        service =
                new AuthService(
                        emailVerificationService, userService, passwordEncoder, jwtProvider, clock);
    }

    // ── AUTH-03 ──────────────────────────────────────────

    @Test
    void 가입하면_토큰을_사용_처리하고_BCrypt_로_저장한다() {
        when(userService.createMember(eq(EMAIL), anyString(), eq("지수"), any(), any(), any()))
                .thenReturn(7);

        assertThat(service.signup(signup()).userId()).isEqualTo(7);

        verify(emailVerificationService)
                .consumeToken(EMAIL, VerificationPurpose.SIGNUP, "verification-token");
        ArgumentCaptor<String> hash = ArgumentCaptor.forClass(String.class);
        verify(userService)
                .createMember(
                        eq(EMAIL),
                        hash.capture(),
                        eq("지수"),
                        eq(Gender.FEMALE),
                        eq(AgeGroup.EARLY_TWENTIES),
                        eq(LocalDateTime.ofInstant(NOW, ZoneOffset.UTC)));
        assertThat(hash.getValue()).isNotEqualTo("password1");
        assertThat(passwordEncoder.matches("password1", hash.getValue())).isTrue();
    }

    @Test
    void 토큰이_무효면_회원을_만들지_않는다() {
        doThrow(new BusinessException(ErrorCode.VERIFICATION_FAILED))
                .when(emailVerificationService)
                .consumeToken(any(), any(), any());

        assertErrorCode(() -> service.signup(signup()), ErrorCode.VERIFICATION_FAILED);
        verify(userService, never()).createMember(any(), any(), any(), any(), any(), any());
    }

    // ── AUTH-04 ──────────────────────────────────────────

    @Test
    void 로그인_성공이면_30분_토큰과_온보딩_여부() {
        givenMember(false);

        Authenticated<LoginResponse> result =
                service.login(new LoginRequest(EMAIL, "password1", null));
        LoginResponse response = result.body();

        assertThat(result.userId()).isEqualTo(7);

        assertThat(response.expiresIn()).isEqualTo(1800);
        assertThat(response.onboardingCompleted()).isFalse();
        assertThat(jwtProvider.parse(response.accessToken())).contains(new AuthUser(7, "USER"));
    }

    @Test
    void 온보딩을_마친_회원은_onboardingCompleted_true() {
        givenMember(true);

        assertThat(
                        service.login(new LoginRequest(EMAIL, "password1", null))
                                .body()
                                .onboardingCompleted())
                .isTrue();
    }

    @Test
    void 비밀번호가_틀리면_401() {
        givenMember(false);

        assertErrorCode(
                () -> service.login(new LoginRequest(EMAIL, "wrong-pass1", null)),
                ErrorCode.UNAUTHORIZED);
    }

    @Test
    void 회원이_없거나_탈퇴했으면_401() {
        when(userService.findLoginMember(EMAIL)).thenReturn(Optional.empty());

        assertErrorCode(
                () -> service.login(new LoginRequest(EMAIL, "password1", null)),
                ErrorCode.UNAUTHORIZED);
    }

    // ── AUTH-05 ──────────────────────────────────────────

    @Test
    void 재설정하면_PASSWORD_RESET_토큰을_사용_처리하고_BCrypt_로_바꾼다() {
        service.resetPassword(new PasswordResetRequest(EMAIL, "newpass1", "reset-token"));

        verify(emailVerificationService)
                .consumeToken(EMAIL, VerificationPurpose.PASSWORD_RESET, "reset-token");
        ArgumentCaptor<String> hash = ArgumentCaptor.forClass(String.class);
        verify(userService)
                .resetPassword(
                        eq(EMAIL),
                        hash.capture(),
                        eq(LocalDateTime.ofInstant(NOW, ZoneOffset.UTC)));
        assertThat(passwordEncoder.matches("newpass1", hash.getValue())).isTrue();
    }

    @Test
    void 재설정_토큰이_무효면_비밀번호를_바꾸지_않는다() {
        doThrow(new BusinessException(ErrorCode.VERIFICATION_FAILED))
                .when(emailVerificationService)
                .consumeToken(any(), any(), any());

        assertErrorCode(
                () ->
                        service.resetPassword(
                                new PasswordResetRequest(EMAIL, "newpass1", "reset-token")),
                ErrorCode.VERIFICATION_FAILED);
        verify(userService, never()).resetPassword(any(), any(), any());
    }

    private SignupRequest signup() {
        return new SignupRequest(
                EMAIL,
                "password1",
                "지수",
                Gender.FEMALE,
                AgeGroup.EARLY_TWENTIES,
                true,
                "verification-token");
    }

    private void givenMember(boolean onboardingCompleted) {
        when(userService.findLoginMember(EMAIL))
                .thenReturn(
                        Optional.of(
                                new LoginMember(
                                        7,
                                        passwordEncoder.encode("password1"),
                                        "USER",
                                        onboardingCompleted)));
    }

    private static void assertErrorCode(Runnable call, ErrorCode expected) {
        assertThatThrownBy(call::run)
                .isInstanceOf(BusinessException.class)
                .extracting("errorCode")
                .isEqualTo(expected);
    }
}
