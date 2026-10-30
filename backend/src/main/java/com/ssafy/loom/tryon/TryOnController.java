package com.ssafy.loom.tryon;

import com.ssafy.loom.global.exception.BusinessException;
import com.ssafy.loom.global.exception.ErrorCode;
import com.ssafy.loom.global.response.ApiResponse;
import com.ssafy.loom.global.security.CurrentUser;
import com.ssafy.loom.user.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.http.CacheControl;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/try-on")
@RequiredArgsConstructor
public class TryOnController {
    private final UserRepository users;
    private final DecartTokenClient client;

    @PostMapping("/token")
    public ResponseEntity<ApiResponse<DecartTokenClient.TokenResponse>> issue(
            @CurrentUser Integer userId) {
        var user =
                users.findByIdAndDeletedAtIsNull(userId)
                        .orElseThrow(() -> new BusinessException(ErrorCode.UNAUTHORIZED));
        if (!user.isOnboardingCompleted())
            throw new BusinessException(ErrorCode.ONBOARDING_REQUIRED);
        return ResponseEntity.ok()
                .cacheControl(CacheControl.noStore())
                .body(ApiResponse.success(client.issue()));
    }
}
