package com.ssafy.loom.auth.service;

import com.ssafy.loom.auth.dto.request.LoginRequest;
import com.ssafy.loom.auth.dto.request.PasswordResetRequest;
import com.ssafy.loom.auth.dto.request.SignupRequest;
import com.ssafy.loom.auth.dto.response.LoginResponse;
import com.ssafy.loom.auth.dto.response.SignupResponse;
import com.ssafy.loom.global.exception.BusinessException;
import com.ssafy.loom.global.exception.ErrorCode;
import com.ssafy.loom.global.security.JwtProvider;
import com.ssafy.loom.global.security.JwtProvider.IssuedToken;
import com.ssafy.loom.global.type.Enums.VerificationPurpose;
import com.ssafy.loom.user.dto.response.LoginMember;
import com.ssafy.loom.user.service.UserService;
import java.time.Clock;
import java.time.LocalDateTime;
import java.util.Optional;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** AUTH-03 회원가입 · AUTH-04 로그인 (docs/api/auth-account.md) · AUTH-05 비밀번호 재설정 (auth-password.md). */
@Service
@Transactional(readOnly = true)
public class AuthService {

    private final EmailVerificationService emailVerificationService;
    private final UserService userService;
    private final PasswordEncoder passwordEncoder;
    private final JwtProvider jwtProvider;
    private final Clock clock;

    /** 없는 이메일로 로그인해도 BCrypt 비교를 한 번 해서, 응답 시간으로 가입 여부가 새지 않게 한다. */
    private final String dummyHash;

    public AuthService(
            EmailVerificationService emailVerificationService,
            UserService userService,
            PasswordEncoder passwordEncoder,
            JwtProvider jwtProvider,
            Clock clock) {
        this.emailVerificationService = emailVerificationService;
        this.userService = userService;
        this.passwordEncoder = passwordEncoder;
        this.jwtProvider = jwtProvider;
        this.clock = clock;
        this.dummyHash = passwordEncoder.encode("loom-dummy-password-for-timing");
    }

    /** AUTH-03. 토큰 사용 처리와 회원 생성을 한 트랜잭션으로 — 하나라도 실패하면 둘 다 되돌린다. 가입 후 토큰은 주지 않는다 (#15). */
    @Transactional
    public SignupResponse signup(SignupRequest request) {
        emailVerificationService.consumeToken(
                request.email(), VerificationPurpose.SIGNUP, request.verificationToken());
        Integer userId =
                userService.createMember(
                        request.email(),
                        passwordEncoder.encode(request.password()),
                        request.username(),
                        request.gender(),
                        request.ageGroup(),
                        LocalDateTime.now(clock));
        return new SignupResponse(userId);
    }

    /** AUTH-05. 토큰 사용 처리와 비밀번호 교체를 한 트랜잭션으로. 이미 발급된 accessToken 은 만료까지 유효하다 (#53 — 폐기 저장소 없음). */
    @Transactional
    public void resetPassword(PasswordResetRequest request) {
        emailVerificationService.consumeToken(
                request.email(), VerificationPurpose.PASSWORD_RESET, request.verificationToken());
        userService.resetPassword(
                request.email(),
                passwordEncoder.encode(request.newPassword()),
                LocalDateTime.now(clock));
    }

    /**
     * AUTH-04. 회원 없음 · 탈퇴 · 소셜 회원(비밀번호 없음, #86) · 비밀번호 불일치는 구분하지 않고 모두 401. 성공하면 컨트롤러가 userId 로
     * refresh 쿠키를 붙인다 (#87).
     */
    public Authenticated<LoginResponse> login(LoginRequest request) {
        Optional<LoginMember> member =
                userService
                        .findLoginMember(request.email())
                        .filter(found -> found.passwordHash() != null);
        String hash = member.map(LoginMember::passwordHash).orElse(dummyHash);
        boolean matches = passwordEncoder.matches(request.password(), hash);
        if (member.isEmpty() || !matches) {
            throw new BusinessException(ErrorCode.UNAUTHORIZED);
        }
        LoginMember found = member.get();
        IssuedToken token = jwtProvider.issue(found.userId(), found.role());
        return new Authenticated<>(
                new LoginResponse(token.value(), token.expiresIn(), found.onboardingCompleted()),
                found.userId());
    }
}
