package com.ssafy.loom.recommend.service;

import com.ssafy.loom.clothes.entity.Clothes;
import com.ssafy.loom.clothes.service.ClothesService;
import com.ssafy.loom.global.exception.BusinessException;
import com.ssafy.loom.global.exception.ErrorCode;
import com.ssafy.loom.global.type.Enums.Feedback;
import com.ssafy.loom.recommend.client.AiRecommendClient;
import com.ssafy.loom.recommend.dto.request.CreateRecommendationRequest;
import com.ssafy.loom.recommend.dto.response.RecommendationResponse;
import com.ssafy.loom.recommend.entity.Recommendation;
import com.ssafy.loom.recommend.entity.RecommendationFeedback;
import com.ssafy.loom.recommend.repository.RecommendationFeedbackRepository;
import com.ssafy.loom.recommend.repository.RecommendationRepository;
import com.ssafy.loom.user.dto.response.RecommendProfile;
import com.ssafy.loom.user.service.UserService;
import java.time.ZoneOffset;
import java.time.format.DateTimeFormatter;
import java.util.List;
import java.util.Map;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import tools.jackson.databind.ObjectMapper;

@Service
@RequiredArgsConstructor
@Transactional(readOnly = true)
public class RecommendationService {

    private final UserService userService;
    private final ClothesService clothesService;
    private final AiRecommendClient aiRecommendClient;
    private final RecommendationRepository recommendationRepository;
    private final RecommendationFeedbackRepository feedbackRepository;
    private final ObjectMapper objectMapper;

    /** RECOM-01. 동기 호출 후 조건·프로필·결과를 snapshot 으로 1행 저장 (#55). */
    @Transactional
    public RecommendationResponse create(Integer userId, CreateRecommendationRequest request) {
        RecommendProfile profile = userService.getRecommendProfile(userId);
        List<RecommendationFeedback> feedbacks = feedbackRepository.findAllByUserId(userId);

        AiRecommendClient.Response ai =
                aiRecommendClient.recommend(
                        new AiRecommendClient.Request(
                                profile,
                                request.category(),
                                request.selectedItemsOrEmpty(),
                                request.situation(),
                                request.season(),
                                request.budget(),
                                feedbackIds(feedbacks, Feedback.LIKE),
                                feedbackIds(feedbacks, Feedback.DISLIKE)));

        List<Integer> ids = ai.items().stream().map(AiRecommendClient.Item::clothesId).toList();
        Map<Integer, Clothes> clothes = clothesService.getByIds(ids);

        RecommendationResponse.Context context =
                new RecommendationResponse.Context(
                        request.category(),
                        request.situation(),
                        request.season(),
                        request.budget() == null ? null : request.budget().toPlainString(),
                        request.selectedItemsOrEmpty(),
                        profile,
                        ai.modelVersion());
        List<RecommendationResponse.Item> items =
                ai.items().stream()
                        .map(i -> toItem(i.clothesId(), i.score(), clothes.get(i.clothesId())))
                        .toList();

        Recommendation saved =
                recommendationRepository.save(
                        Recommendation.builder()
                                .userId(userId)
                                .modelVersion(ai.modelVersion())
                                .contextSnapshot(
                                        objectMapper.convertValue(
                                                new Snapshot(context, items), Map.class))
                                .build());
        return new RecommendationResponse(saved.getId(), context, items, iso(saved));
    }

    /** RECOM-02. 남의 추천은 404 (#62). snapshot 불변, available 만 현재 기준으로 다시 계산. */
    public RecommendationResponse get(Integer userId, Integer recommendationId) {
        Recommendation rec =
                recommendationRepository
                        .findByIdAndUserId(recommendationId, userId)
                        .orElseThrow(() -> new BusinessException(ErrorCode.RESOURCE_NOT_FOUND));
        Snapshot snapshot = objectMapper.convertValue(rec.getContextSnapshot(), Snapshot.class);
        Map<Integer, Clothes> clothes =
                clothesService.getByIds(
                        snapshot.items().stream()
                                .map(RecommendationResponse.Item::clothesId)
                                .toList());
        List<RecommendationResponse.Item> items =
                snapshot.items().stream()
                        .map(
                                i ->
                                        new RecommendationResponse.Item(
                                                i.clothesId(),
                                                i.name(),
                                                i.price(),
                                                i.imageUrl(),
                                                i.purchaseUrl(),
                                                i.score(),
                                                isAvailable(clothes.get(i.clothesId()))))
                        .toList();
        return new RecommendationResponse(rec.getId(), snapshot.context(), items, iso(rec));
    }

    /** snapshot JSON 의 형태. 컬럼 하나라 별도 테이블 없음. */
    record Snapshot(
            RecommendationResponse.Context context, List<RecommendationResponse.Item> items) {}

    private static List<Integer> feedbackIds(
            List<RecommendationFeedback> feedbacks, Feedback type) {
        return feedbacks.stream()
                .filter(f -> f.getFeedback() == type)
                .map(RecommendationFeedback::getClothesId)
                .toList();
    }

    private static RecommendationResponse.Item toItem(Integer clothesId, double score, Clothes c) {
        if (c == null) {
            return new RecommendationResponse.Item(clothesId, null, null, null, null, score, false);
        }
        return new RecommendationResponse.Item(
                clothesId,
                c.getName(),
                c.getPrice().toPlainString(),
                c.getImageUrl(),
                c.getPurchaseUrl(),
                score,
                c.isAvailable());
    }

    private static boolean isAvailable(Clothes c) {
        return c != null && c.isAvailable();
    }

    // 서버 시각은 Asia/Seoul, API 는 UTC ISO 8601 (#52)
    private static String iso(Recommendation rec) {
        return rec.getCreatedAt()
                .atZone(java.time.ZoneId.systemDefault())
                .withZoneSameInstant(ZoneOffset.UTC)
                .format(DateTimeFormatter.ISO_INSTANT);
    }
}
