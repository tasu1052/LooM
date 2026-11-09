package com.ssafy.loom.recommend.service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.ssafy.loom.clothes.repository.ClothesRepository;
import com.ssafy.loom.global.exception.BusinessException;
import com.ssafy.loom.global.exception.ErrorCode;
import com.ssafy.loom.global.type.Enums.Feedback;
import com.ssafy.loom.recommend.entity.RecommendationFeedback;
import com.ssafy.loom.recommend.repository.RecommendationFeedbackRepository;
import com.ssafy.loom.user.service.TasteService;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.MockitoAnnotations;
import org.springframework.dao.DataIntegrityViolationException;

class FeedbackServiceTest {

    @Mock ClothesRepository clothesRepository;
    @Mock RecommendationFeedbackRepository feedbackRepository;
    @Mock TasteService tasteService;

    FeedbackService service;

    @BeforeEach
    void setUp() {
        MockitoAnnotations.openMocks(this);
        service = new FeedbackService(clothesRepository, feedbackRepository, tasteService);
    }

    @Test
    void 정상_등록() {
        when(clothesRepository.existsByIdAndDeletedAtIsNull(10)).thenReturn(true);
        when(feedbackRepository.existsByUserIdAndClothesId(1, 10)).thenReturn(false);

        service.register(1, 10, Feedback.LIKE);

        ArgumentCaptor<RecommendationFeedback> captor =
                ArgumentCaptor.forClass(RecommendationFeedback.class);
        verify(feedbackRepository).saveAndFlush(captor.capture());
        assertThat(captor.getValue().getFeedback()).isEqualTo(Feedback.LIKE);
        assertThat(captor.getValue().getClothesId()).isEqualTo(10);
        // 좋아요는 취향 벡터를 다시 계산한다 (#93)
        verify(tasteService).refresh(1);
    }

    @Test
    void 싫어요는_저장만_하고_취향은_그대로() {
        when(clothesRepository.existsByIdAndDeletedAtIsNull(10)).thenReturn(true);
        when(feedbackRepository.existsByUserIdAndClothesId(1, 10)).thenReturn(false);

        service.register(1, 10, Feedback.DISLIKE);

        verify(feedbackRepository).saveAndFlush(any());
        verify(tasteService, never()).refresh(any());
    }

    @Test
    void 없거나_삭제된_의류는_404() {
        when(clothesRepository.existsByIdAndDeletedAtIsNull(10)).thenReturn(false);

        assertThatThrownBy(() -> service.register(1, 10, Feedback.LIKE))
                .isInstanceOf(BusinessException.class)
                .extracting("errorCode")
                .isEqualTo(ErrorCode.RESOURCE_NOT_FOUND);
    }

    @Test
    void 이미_등록했으면_409() {
        when(clothesRepository.existsByIdAndDeletedAtIsNull(10)).thenReturn(true);
        when(feedbackRepository.existsByUserIdAndClothesId(1, 10)).thenReturn(true);

        assertThatThrownBy(() -> service.register(1, 10, Feedback.DISLIKE))
                .isInstanceOf(BusinessException.class)
                .extracting("errorCode")
                .isEqualTo(ErrorCode.FEEDBACK_ALREADY_EXISTS);
        verify(tasteService, never()).refresh(any());
    }

    @Test
    void 동시_요청으로_UNIQUE_위반이면_409() {
        when(clothesRepository.existsByIdAndDeletedAtIsNull(10)).thenReturn(true);
        when(feedbackRepository.existsByUserIdAndClothesId(1, 10)).thenReturn(false);
        when(feedbackRepository.saveAndFlush(any()))
                .thenThrow(new DataIntegrityViolationException("unique"));

        assertThatThrownBy(() -> service.register(1, 10, Feedback.LIKE))
                .isInstanceOf(BusinessException.class)
                .extracting("errorCode")
                .isEqualTo(ErrorCode.FEEDBACK_ALREADY_EXISTS);
    }
}
