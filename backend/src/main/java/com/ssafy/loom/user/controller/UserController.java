package com.ssafy.loom.user.controller;

import com.ssafy.loom.global.response.ApiResponse;
import com.ssafy.loom.global.security.CurrentUser;
import com.ssafy.loom.user.dto.request.OnboardingRequest;
import com.ssafy.loom.user.dto.request.PasswordChangeRequest;
import com.ssafy.loom.user.dto.request.ProfileUpdateRequest;
import com.ssafy.loom.user.dto.response.MyInfoResponse;
import com.ssafy.loom.user.service.UserService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import tools.jackson.databind.JsonNode;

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

    /** USER-03 */
    @PatchMapping
    public ResponseEntity<Void> updateProfile(
            @CurrentUser Integer userId, @RequestBody JsonNode body) {
        userService.updateProfile(userId, ProfileUpdateRequest.from(body));
        return ResponseEntity.noContent().build();
    }

    /** USER-04 */
    @PutMapping("/password")
    public ResponseEntity<Void> changePassword(
            @CurrentUser Integer userId, @Valid @RequestBody PasswordChangeRequest request) {
        userService.changePassword(userId, request);
        return ResponseEntity.noContent().build();
    }
}
