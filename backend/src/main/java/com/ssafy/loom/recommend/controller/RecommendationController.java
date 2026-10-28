package com.ssafy.loom.recommend.controller;

import com.ssafy.loom.global.response.ApiResponse;
import com.ssafy.loom.global.security.CurrentUser;
import com.ssafy.loom.recommend.dto.request.CreateRecommendationRequest;
import com.ssafy.loom.recommend.dto.response.RecommendationResponse;
import com.ssafy.loom.recommend.service.RecommendationService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/recommendations")
@RequiredArgsConstructor
public class RecommendationController {

    private final RecommendationService recommendationService;

    /** RECOM-01 */
    @PostMapping
    public ResponseEntity<ApiResponse<RecommendationResponse>> create(
            @CurrentUser Integer userId, @Valid @RequestBody CreateRecommendationRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(ApiResponse.success(recommendationService.create(userId, request)));
    }

    /** RECOM-02 */
    @GetMapping("/{recommendationId}")
    public ResponseEntity<ApiResponse<RecommendationResponse>> get(
            @CurrentUser Integer userId, @PathVariable Integer recommendationId) {
        return ResponseEntity.ok(
                ApiResponse.success(recommendationService.get(userId, recommendationId)));
    }
}
