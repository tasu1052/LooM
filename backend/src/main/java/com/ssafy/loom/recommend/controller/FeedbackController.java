package com.ssafy.loom.recommend.controller;

import com.ssafy.loom.global.security.CurrentUser;
import com.ssafy.loom.global.type.Enums.Feedback;
import com.ssafy.loom.recommend.service.FeedbackService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/clothes/{clothesId}")
@RequiredArgsConstructor
public class FeedbackController {

    private final FeedbackService feedbackService;

    /** RECOM-03 */
    @PostMapping("/like")
    public ResponseEntity<Void> like(@CurrentUser Integer userId, @PathVariable Integer clothesId) {
        feedbackService.register(userId, clothesId, Feedback.LIKE);
        return ResponseEntity.noContent().build();
    }

    /** RECOM-04 */
    @PostMapping("/dislike")
    public ResponseEntity<Void> dislike(
            @CurrentUser Integer userId, @PathVariable Integer clothesId) {
        feedbackService.register(userId, clothesId, Feedback.DISLIKE);
        return ResponseEntity.noContent().build();
    }
}
