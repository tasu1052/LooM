package com.ssafy.loom.recommend.service;

import com.ssafy.loom.clothes.repository.ClothesRepository;
import com.ssafy.loom.global.exception.BusinessException;
import com.ssafy.loom.global.exception.ErrorCode;
import com.ssafy.loom.global.type.Enums.Feedback;
import com.ssafy.loom.recommend.entity.RecommendationFeedback;
import com.ssafy.loom.recommend.repository.RecommendationFeedbackRepository;
import com.ssafy.loom.user.service.TasteService;
import lombok.RequiredArgsConstructor;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** RECOM-03/04. 의류 단위 1회 등록, 변경·취소 불가 (#54). */
@Service
@RequiredArgsConstructor
@Transactional
public class FeedbackService {

    private final ClothesRepository clothesRepository;
    private final RecommendationFeedbackRepository feedbackRepository;
    private final TasteService tasteService;

    public void register(Integer userId, Integer clothesId, Feedback feedback) {
        if (!clothesRepository.existsByIdAndDeletedAtIsNull(clothesId)) {
            throw new BusinessException(ErrorCode.RESOURCE_NOT_FOUND);
        }
        if (feedbackRepository.existsByUserIdAndClothesId(userId, clothesId)) {
            throw new BusinessException(ErrorCode.FEEDBACK_ALREADY_EXISTS);
        }
        try {
            feedbackRepository.saveAndFlush(
                    RecommendationFeedback.builder()
                            .userId(userId)
                            .clothesId(clothesId)
                            .feedback(feedback)
                            .build());
        } catch (DataIntegrityViolationException e) {
            // 동시 요청이 UNIQUE(user_id, clothes_id) 에 걸린 경우
            throw new BusinessException(ErrorCode.FEEDBACK_ALREADY_EXISTS);
        }
        // 좋아요만 같은 트랜잭션에서 취향 벡터를 다시 계산한다. 다음 추천부터 반영 (#93)
        // 싫어요는 "이 옷이 별로" 라서 취향은 그대로 두고, 그 옷만 AI 가 낮춘다
        if (feedback == Feedback.LIKE) {
            tasteService.refresh(userId);
        }
    }
}
