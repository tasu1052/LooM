package com.ssafy.loom.auth.controller;

import com.ssafy.loom.auth.dto.request.ConfirmVerificationCodeRequest;
import com.ssafy.loom.auth.dto.request.LoginRequest;
import com.ssafy.loom.auth.dto.request.OAuthLoginRequest;
import com.ssafy.loom.auth.dto.request.OAuthSignupRequest;
import com.ssafy.loom.auth.dto.request.PasswordResetRequest;
import com.ssafy.loom.auth.dto.request.SendVerificationEmailRequest;
import com.ssafy.loom.auth.dto.request.SignupRequest;
import com.ssafy.loom.auth.dto.response.LoginResponse;
import com.ssafy.loom.auth.dto.response.OAuthLoginResponse;
import com.ssafy.loom.auth.dto.response.SignupResponse;
import com.ssafy.loom.auth.dto.response.VerificationCodeResponse;
import com.ssafy.loom.auth.dto.response.VerificationTokenResponse;
import com.ssafy.loom.auth.refresh.RefreshCookies;
import com.ssafy.loom.auth.refresh.RefreshRejectedException;
import com.ssafy.loom.auth.refresh.RefreshService;
import com.ssafy.loom.auth.refresh.RefreshService.Refreshed;
import com.ssafy.loom.auth.service.AuthService;
import com.ssafy.loom.auth.service.Authenticated;
import com.ssafy.loom.auth.service.EmailVerificationService;
import com.ssafy.loom.auth.service.OAuthLoginService;
import com.ssafy.loom.global.exception.ErrorCode;
import com.ssafy.loom.global.response.ApiResponse;
import com.ssafy.loom.global.response.ApiResponse.ErrorBody;
import jakarta.validation.Valid;
import java.util.UUID;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.CookieValue;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/auth")
@RequiredArgsConstructor
public class AuthController {

    /** AUTH-06 · 07 의 CSRF 2차 방어. 커스텀 헤더라 다른 출처의 폼 · 링크로는 붙일 수 없다 (#87) */
    static final String CLIENT_HEADER = "X-Loom-Client";

    private final EmailVerificationService emailVerificationService;
    private final AuthService authService;
    private final OAuthLoginService oAuthLoginService;
    private final RefreshService refreshService;
    private final RefreshCookies refreshCookies;

    /** AUTH-01. 202 는 발송 접수만 뜻한다 (메일은 커밋 후 비동기). */
    @PostMapping("/email-verifications")
    public ResponseEntity<ApiResponse<VerificationCodeResponse>> requestEmailVerification(
            @Valid @RequestBody SendVerificationEmailRequest request) {
        VerificationCodeResponse response =
                emailVerificationService.requestCode(request.email(), request.purpose());
        return ResponseEntity.status(HttpStatus.ACCEPTED).body(ApiResponse.success(response));
    }

    /** AUTH-02 */
    @PostMapping("/email-verifications/confirm")
    public ResponseEntity<ApiResponse<VerificationTokenResponse>> confirmEmailVerification(
            @Valid @RequestBody ConfirmVerificationCodeRequest request) {
        VerificationTokenResponse response =
                emailVerificationService.confirmCode(
                        request.email(), request.purpose(), request.code());
        return ResponseEntity.ok(ApiResponse.success(response));
    }

    /** AUTH-03. 가입 후 자동 로그인 없음 (#15) */
    @PostMapping("/signup")
    public ResponseEntity<ApiResponse<SignupResponse>> signup(
            @Valid @RequestBody SignupRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(ApiResponse.success(authService.signup(request)));
    }

    /** AUTH-04. access 는 body, refresh 는 쿠키 (#87) */
    @PostMapping("/login")
    public ResponseEntity<ApiResponse<LoginResponse>> login(
            @Valid @RequestBody LoginRequest request) {
        return withSession(HttpStatus.OK, authService.login(request), request.remember());
    }

    /**
     * AUTH-08. provider = kakao · google · naver. 기존 회원은 LOGIN(+ refresh 쿠키), 처음 온 사용자는
     * SIGNUP_REQUIRED + signupToken
     */
    @PostMapping("/oauth/{provider}")
    public ResponseEntity<ApiResponse<OAuthLoginResponse>> oauthLogin(
            @PathVariable String provider, @Valid @RequestBody OAuthLoginRequest request) {
        return withSession(
                HttpStatus.OK, oAuthLoginService.login(provider, request), request.remember());
    }

    /** AUTH-09. 소셜 첫 가입 후 바로 로그인 (이메일 가입 #15 와 다름). "signup" 은 provider 가 아니다 — 고정 경로가 먼저 매칭된다 */
    @PostMapping("/oauth/signup")
    public ResponseEntity<ApiResponse<LoginResponse>> oauthSignup(
            @Valid @RequestBody OAuthSignupRequest request) {
        return withSession(
                HttpStatus.CREATED, oAuthLoginService.signup(request), request.remember());
    }

    /** AUTH-06. refresh 쿠키를 회전하고 새 access 를 준다. 쿠키 · 헤더가 없거나 무효면 401 (#87) */
    @PostMapping("/refresh")
    public ResponseEntity<ApiResponse<LoginResponse>> refresh(
            @CookieValue(name = RefreshCookies.NAME, required = false) String refreshToken,
            @RequestHeader(name = CLIENT_HEADER, required = false) String client) {
        if (client == null || client.isBlank()) throw new RefreshRejectedException(false);
        Refreshed refreshed = refreshService.refresh(refreshToken);
        return ResponseEntity.ok()
                .header(
                        HttpHeaders.SET_COOKIE,
                        refreshCookies
                                .of(refreshed.newRefreshToken(), refreshed.remember())
                                .toString())
                .body(ApiResponse.success(refreshed.body()));
    }

    /** AUTH-07. 항상 204. 헤더가 없으면 family 는 두고 쿠키만 지운다 (CSRF 로 남의 로그인을 끊지 못하게, #87) */
    @PostMapping("/logout")
    public ResponseEntity<Void> logout(
            @CookieValue(name = RefreshCookies.NAME, required = false) String refreshToken,
            @RequestHeader(name = CLIENT_HEADER, required = false) String client) {
        if (client != null && !client.isBlank()) refreshService.logout(refreshToken);
        return ResponseEntity.noContent()
                .header(HttpHeaders.SET_COOKIE, refreshCookies.cleared().toString())
                .build();
    }

    /** AUTH-05 */
    @PostMapping("/password-reset")
    public ResponseEntity<Void> resetPassword(@Valid @RequestBody PasswordResetRequest request) {
        authService.resetPassword(request);
        return ResponseEntity.noContent().build();
    }

    /** AUTH-06 거절은 공통 오류 형식의 401, 무효 토큰이면 쿠키도 지운다. */
    @ExceptionHandler(RefreshRejectedException.class)
    ResponseEntity<ApiResponse<Void>> refreshRejected(RefreshRejectedException e) {
        ErrorCode code = ErrorCode.UNAUTHORIZED;
        ResponseEntity.BodyBuilder response = ResponseEntity.status(code.getStatus());
        if (e.clearCookie()) {
            response.header(HttpHeaders.SET_COOKIE, refreshCookies.cleared().toString());
        }
        return response.body(
                ApiResponse.failure(
                        new ErrorBody(code.getCode(), code.getMessage(), null),
                        UUID.randomUUID().toString()));
    }

    /** 로그인이면(userId 있음) 새 family 의 refresh 쿠키를 붙인다. */
    private <T> ResponseEntity<ApiResponse<T>> withSession(
            HttpStatus status, Authenticated<T> authenticated, boolean remember) {
        ResponseEntity.BodyBuilder response = ResponseEntity.status(status);
        if (authenticated.userId() != null) {
            response.header(
                    HttpHeaders.SET_COOKIE,
                    refreshCookies.issueFor(authenticated.userId(), remember).toString());
        }
        return response.body(ApiResponse.success(authenticated.body()));
    }
}
