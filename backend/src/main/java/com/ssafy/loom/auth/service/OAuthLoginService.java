package com.ssafy.loom.auth.service;

import com.ssafy.loom.auth.client.oauth.OAuthClient;
import com.ssafy.loom.auth.client.oauth.OAuthUserInfo;
import com.ssafy.loom.auth.dto.request.OAuthLoginRequest;
import com.ssafy.loom.auth.dto.request.OAuthSignupRequest;
import com.ssafy.loom.auth.dto.response.LoginResponse;
import com.ssafy.loom.auth.dto.response.OAuthLoginResponse;
import com.ssafy.loom.auth.service.OAuthSignupTokenStore.SignupClaim;
import com.ssafy.loom.global.exception.BusinessException;
import com.ssafy.loom.global.exception.ErrorCode;
import com.ssafy.loom.global.security.JwtProvider;
import com.ssafy.loom.global.security.JwtProvider.IssuedToken;
import com.ssafy.loom.global.type.Enums.AuthProvider;
import com.ssafy.loom.global.util.Emails;
import com.ssafy.loom.user.entity.User;
import com.ssafy.loom.user.repository.UserRepository;
import com.ssafy.loom.user.service.UserService;
import java.time.Clock;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Locale;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;

/**
 * AUTH-08 소셜 로그인 (docs/api/auth-social.md) · AUTH-09 소셜 첫 가입 (auth-social-signup.md), #83~#85.
 *
 * <p>AUTH-08 은 제공자 회원번호로 찾으면 로그인, 없으면 가입 번호표를 준다. DB 는 읽기만 하고 제공자 호출은 트랜잭션 밖에서 한다 (최대 5초). AUTH-09
 * 는 번호표로 회원을 만들고 바로 로그인시킨다. 로그인이면 userId 를 돌려줘 컨트롤러가 refresh 쿠키를 붙인다 (#87).
 */
@Service
@RequiredArgsConstructor
public class OAuthLoginService {

    private final List<OAuthClient> clients;
    private final UserRepository userRepository;
    private final UserService userService;
    private final OAuthSignupTokenStore signupTokens;
    private final JwtProvider jwtProvider;
    private final Clock clock;

    public Authenticated<OAuthLoginResponse> login(String providerPath, OAuthLoginRequest request) {
        OAuthClient client = clientFor(providerPath);
        OAuthUserInfo info = client.fetchUser(request.code(), request.state());
        AuthProvider provider = client.provider();

        User member =
                userRepository
                        .findByProviderAndProviderUserId(provider, info.providerUserId())
                        .orElse(null);
        if (member != null) {
            // 방어용. USER-05 는 회원번호를 덮어써서 탈퇴 회원은 여기까지 오지 않는다 (#89)
            if (member.isDeleted()) throw new BusinessException(ErrorCode.UNAUTHORIZED);
            IssuedToken token = jwtProvider.issue(member.getId(), member.getRole());
            return new Authenticated<>(
                    new OAuthLoginResponse.Login(
                            token.value(), token.expiresIn(), member.isOnboardingCompleted()),
                    member.getId());
        }

        if (info.email() == null || !info.emailVerified()) {
            throw new BusinessException(ErrorCode.OAUTH_EMAIL_REQUIRED);
        }
        String email = Emails.normalize(info.email());
        // 계정 연결 없음 (#84): 같은 이메일이 다른 방식으로 있으면 그 방식으로 로그인하라고 안내한다
        userRepository
                .findByEmail(email)
                .ifPresent(
                        existing -> {
                            throw alreadyRegistered(existing);
                        });

        String signupToken =
                signupTokens.issue(
                        new SignupClaim(provider, info.providerUserId(), email, info.nickname()));
        return new Authenticated<>(
                new OAuthLoginResponse.SignupRequired(signupToken, email, info.nickname()), null);
    }

    /**
     * AUTH-09. 입력값 검증(@Valid)은 컨트롤러에서 끝났다 — 형식 오류로 번호표가 사라지지 않게 번호표는 그 뒤에 꺼낸다. 번호표를 꺼낸 뒤 가입이 409 로
     * 실패하면 번호표도 사라진다 (소셜 로그인부터 다시).
     */
    public Authenticated<LoginResponse> signup(OAuthSignupRequest request) {
        SignupClaim claim =
                signupTokens
                        .consume(request.signupToken())
                        .orElseThrow(
                                () -> new BusinessException(ErrorCode.OAUTH_SIGNUP_TOKEN_INVALID));
        User user =
                userService.createSocialMember(
                        claim.email(),
                        claim.provider(),
                        claim.providerUserId(),
                        request.username(),
                        request.gender(),
                        request.ageGroup(),
                        LocalDateTime.now(clock));
        IssuedToken token = jwtProvider.issue(user.getId(), user.getRole());
        return new Authenticated<>(
                new LoginResponse(token.value(), token.expiresIn(), false), user.getId());
    }

    /** 경로의 소문자 provider → 클라이언트. EMAIL · 모르는 값은 404. 클라이언트가 3개라 요청마다 고른다. */
    private OAuthClient clientFor(String providerPath) {
        String name = providerPath.toUpperCase(Locale.ROOT);
        return clients.stream()
                .filter(c -> c.provider().isSocial())
                .filter(c -> c.provider().name().equals(name))
                .findFirst()
                .orElseThrow(() -> new BusinessException(ErrorCode.RESOURCE_NOT_FOUND));
    }

    private static BusinessException alreadyRegistered(User existing) {
        // 방어용. USER-05 는 이메일을 덮어써서 탈퇴 회원은 찾히지 않는다 (#89)
        if (existing.isDeleted()) return new BusinessException(ErrorCode.EMAIL_ALREADY_EXISTS);
        String name = existing.getProvider().displayName();
        return new BusinessException(
                ErrorCode.EMAIL_ALREADY_EXISTS,
                "이미 " + name + "로 가입된 이메일이에요. " + name + "로 로그인해주세요.");
    }
}
