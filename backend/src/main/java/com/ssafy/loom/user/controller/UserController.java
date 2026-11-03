package com.ssafy.loom.user.controller;

import com.ssafy.loom.global.response.ApiResponse;
import com.ssafy.loom.global.security.CurrentUser;
import com.ssafy.loom.user.dto.request.OnboardingRequest;
import com.ssafy.loom.user.dto.response.MyInfoResponse;
import com.ssafy.loom.user.service.UserService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/users")
@RequiredArgsConstructor
public class UserController {

    private final UserService userService;

    /** USER-01 */
    @GetMapping
    public ResponseEntity<ApiResponse<MyInfoResponse>> getMyInfo(@CurrentUser Integer userId) {
        return ResponseEntity.ok(ApiResponse.success(userService.getMyInfo(userId)));
    }

    /** USER-02 */
    @PutMapping("/onboarding")
    public ResponseEntity<ApiResponse<MyInfoResponse>> saveOnboarding(
            @CurrentUser Integer userId, @Valid @RequestBody OnboardingRequest request) {
        return ResponseEntity.ok(ApiResponse.success(userService.saveOnboarding(userId, request)));
    }
}
