package com.ssafy.loom.user.service;

import com.ssafy.loom.clothes.repository.ClothesRepository;
import com.ssafy.loom.global.type.Enums.Feedback;
import com.ssafy.loom.recommend.entity.RecommendationFeedback;
import com.ssafy.loom.recommend.repository.RecommendationFeedbackRepository;
import com.ssafy.loom.user.entity.OnboardingLook;
import com.ssafy.loom.user.entity.StyleVectors;
import com.ssafy.loom.user.entity.UserInformation;
import com.ssafy.loom.user.repository.OnboardingLookRepository;
import com.ssafy.loom.user.repository.UserInformationRepository;
import java.time.Clock;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import lombok.RequiredArgsConstructor;
import org.springframework.boot.context.properties.EnableConfigurationProperties;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * 취향 벡터 = 고른 사진 + 지금까지의 좋아요 (#93). 매번 처음부터 다시 계산한다. 싫어요는 "이 옷이 별로" 라서 취향에 넣지 않는다 — 그 옷만 AI 가 점수를
 * 낮춘다.
 */
@Service
@RequiredArgsConstructor
@EnableConfigurationProperties(TasteProperties.class)
@Transactional(readOnly = true)
public class TasteService {

    private final UserInformationRepository userInformationRepository;
    private final OnboardingLookRepository onboardingLookRepository;
    private final RecommendationFeedbackRepository feedbackRepository;
    private final ClothesRepository clothesRepository;
    private final TasteProperties properties;
    private final Clock clock;

    /** 사진을 (다시) 고를 때. 기존 좋아요도 포함한다. */
    public Map<String, Double> taste(Integer userId, List<OnboardingLook> looks) {
        return blend(userId, looks.stream().map(OnboardingLook::getProbabilities).toList());
    }

    /** 좋아요 등록 직후 (RECOM-03). 사진을 고른 적 없으면 그대로 둔다. */
    @Transactional
    public void refresh(Integer userId) {
        UserInformation info = userInformationRepository.findById(userId).orElse(null);
        if (info == null
                || info.getOnboardingLookIds() == null
                || info.getOnboardingLookIds().isEmpty()) {
            return;
        }
        // 고를 당시 유효했던 사진이므로 지금 비활성이어도 그대로 쓴다
        List<Map<String, Double>> photos =
                onboardingLookRepository.findAllById(info.getOnboardingLookIds()).stream()
                        .map(OnboardingLook::getProbabilities)
                        .filter(Objects::nonNull)
                        .toList();
        if (photos.isEmpty()) {
            return;
        }
        info.updateStyle(blend(userId, photos), LocalDateTime.now(clock));
    }

    private Map<String, Double> blend(Integer userId, List<Map<String, Double>> photos) {
        List<Integer> likedIds =
                feedbackRepository.findAllByUserId(userId).stream()
                        .filter(feedback -> feedback.getFeedback() == Feedback.LIKE)
                        .map(RecommendationFeedback::getClothesId)
                        .toList();
        List<Map<String, Double>> likes =
                likedIds.isEmpty()
                        ? List.of()
                        : clothesRepository.findAllById(likedIds).stream()
                                .map(clothes -> StyleVectors.fromClothesStyle(clothes.getStyle()))
                                .filter(Objects::nonNull)
                                .toList();
        return StyleVectors.blend(photos, likes, properties.likeWeight());
    }
}
