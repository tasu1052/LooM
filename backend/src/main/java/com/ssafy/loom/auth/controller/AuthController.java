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
import com.ssafy.loom.auth.service.AuthService;
import com.ssafy.loom.auth.service.EmailVerificationService;
import com.ssafy.loom.auth.service.OAuthLoginService;
import com.ssafy.loom.global.response.ApiResponse;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/auth")
@RequiredArgsConstructor
public class AuthController {

    private final EmailVerificationService emailVerificationService;
    private final AuthService authService;
    private final OAuthLoginService oAuthLoginService;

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

    /** AUTH-04 */
    @PostMapping("/login")
    public ResponseEntity<ApiResponse<LoginResponse>> login(
            @Valid @RequestBody LoginRequest request) {
        return ResponseEntity.ok(ApiResponse.success(authService.login(request)));
    }

    /**
     * AUTH-08. provider = kakao · google · naver. 기존 회원은 LOGIN, 처음 온 사용자는 SIGNUP_REQUIRED +
     * signupToken
     */
    @PostMapping("/oauth/{provider}")
    public ResponseEntity<ApiResponse<OAuthLoginResponse>> oauthLogin(
            @PathVariable String provider, @Valid @RequestBody OAuthLoginRequest request) {
        return ResponseEntity.ok(ApiResponse.success(oAuthLoginService.login(provider, request)));
    }

    /** AUTH-09. 소셜 첫 가입 후 바로 로그인 (이메일 가입 #15 와 다름). "signup" 은 provider 가 아니다 — 고정 경로가 먼저 매칭된다 */
    @PostMapping("/oauth/signup")
    public ResponseEntity<ApiResponse<LoginResponse>> oauthSignup(
            @Valid @RequestBody OAuthSignupRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(ApiResponse.success(oAuthLoginService.signup(request)));
    }

    /** AUTH-05 */
    @PostMapping("/password-reset")
    public ResponseEntity<Void> resetPassword(@Valid @RequestBody PasswordResetRequest request) {
        authService.resetPassword(request);
        return ResponseEntity.noContent().build();
    }
}
