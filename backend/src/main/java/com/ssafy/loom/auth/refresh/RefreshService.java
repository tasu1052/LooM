package com.ssafy.loom.auth.refresh;

import com.ssafy.loom.auth.dto.response.LoginResponse;
import com.ssafy.loom.auth.refresh.RefreshTokenStore.Rotation;
import com.ssafy.loom.global.security.JwtProvider;
import com.ssafy.loom.global.security.JwtProvider.IssuedToken;
import com.ssafy.loom.user.entity.User;
import com.ssafy.loom.user.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;

/** AUTH-06 토큰 재발급 (docs/api/auth-session.md, #87). refresh 를 회전하고 새 access 를 준다. */
@Service
@RequiredArgsConstructor
public class RefreshService {

    private final RefreshTokenStore store;
    private final UserRepository userRepository;
    private final JwtProvider jwtProvider;

    /**
     * @param newRefreshToken 새 쿠키 값. 이전 쿠키는 이제 못 쓴다 (10초 유예 뒤 재사용하면 탈취로 본다)
     * @param remember 로그인 유지 선택. 새 쿠키도 같은 수명으로 준다 (#90)
     */
    public record Refreshed(LoginResponse body, String newRefreshToken, boolean remember) {}

    /** AUTH-07. 이 기기의 family 만 끊는다. 없거나 무효한 토큰이면 아무것도 하지 않는다 (멱등). */
    public void logout(String refreshToken) {
        if (refreshToken != null && !refreshToken.isBlank()) store.revokeFamilyOf(refreshToken);
    }

    public Refreshed refresh(String refreshToken) {
        if (refreshToken == null || refreshToken.isBlank()) {
            throw new RefreshRejectedException(false);
        }
        Rotation rotation = store.rotate(refreshToken);
        if (rotation instanceof Rotation.Rejected rejected) {
            throw new RefreshRejectedException(rejected.clearCookie());
        }
        Rotation.Rotated rotated = (Rotation.Rotated) rotation;

        User user = userRepository.findByIdAndDeletedAtIsNull(rotated.userId()).orElse(null);
        if (user == null) {
            // 탈퇴 회원: 방금 만든 토큰째 family 를 닫는다
            store.revokeFamilyOf(rotated.token());
            throw new RefreshRejectedException(true);
        }
        IssuedToken access = jwtProvider.issue(user.getId(), user.getRole());
        return new Refreshed(
                new LoginResponse(access.value(), access.expiresIn(), user.isOnboardingCompleted()),
                rotated.token(),
                rotated.remember());
    }
}
