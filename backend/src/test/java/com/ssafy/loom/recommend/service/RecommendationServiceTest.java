package com.ssafy.loom.recommend.service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyCollection;
import static org.mockito.Mockito.when;

import com.ssafy.loom.clothes.entity.Clothes;
import com.ssafy.loom.clothes.service.ClothesService;
import com.ssafy.loom.global.exception.BusinessException;
import com.ssafy.loom.global.exception.ErrorCode;
import com.ssafy.loom.global.type.Enums.AgeGroup;
import com.ssafy.loom.global.type.Enums.Category;
import com.ssafy.loom.global.type.Enums.Fit;
import com.ssafy.loom.global.type.Enums.Gender;
import com.ssafy.loom.global.type.Enums.Situation;
import com.ssafy.loom.global.type.Enums.Style;
import com.ssafy.loom.recommend.client.AiRecommendClient;
import com.ssafy.loom.recommend.dto.request.CreateRecommendationRequest;
import com.ssafy.loom.recommend.dto.response.RecommendationResponse;
import com.ssafy.loom.recommend.entity.Recommendation;
import com.ssafy.loom.recommend.repository.RecommendationFeedbackRepository;
import com.ssafy.loom.recommend.repository.RecommendationRepository;
import com.ssafy.loom.user.dto.response.RecommendProfile;
import com.ssafy.loom.user.service.UserService;
import java.lang.reflect.Field;
import java.math.BigDecimal;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mockito.Mock;
import org.mockito.MockitoAnnotations;
import tools.jackson.databind.ObjectMapper;

class RecommendationServiceTest {

    @Mock UserService userService;
    @Mock ClothesService clothesService;
    @Mock AiRecommendClient aiRecommendClient;
    @Mock RecommendationRepository recommendationRepository;
    @Mock RecommendationFeedbackRepository feedbackRepository;

    RecommendationService service;

    final RecommendProfile profile =
            new RecommendProfile(
                    Gender.MALE,
                    AgeGroup.EARLY_TWENTIES,
                    Fit.SLIM,
                    List.of(Style.CASUAL_DAILY),
                    List.of(Situation.DAILY),
                    "SPRING_LIGHT");

    @BeforeEach
    void setUp() {
        MockitoAnnotations.openMocks(this);
        service =
                new RecommendationService(
                        userService,
                        clothesService,
                        aiRecommendClient,
                        recommendationRepository,
                        feedbackRepository,
                        new ObjectMapper());
    }

    @Test
    void 추천_생성시_AI_결과를_의류_정보로_채우고_snapshot_저장() throws Exception {
        when(userService.getRecommendProfile(1)).thenReturn(profile);
        when(feedbackRepository.findAllByUserId(1)).thenReturn(List.of());
        when(aiRecommendClient.recommend(any()))
                .thenReturn(
                        new AiRecommendClient.Response(
                                "rec-v0.1",
                                Category.TOP,
                                List.of(
                                        new AiRecommendClient.Item(10, 0.9, 1.0, Map.of()),
                                        new AiRecommendClient.Item(99, 0.5, 1.0, Map.of())),
                                12));
        when(clothesService.getByIds(anyCollection()))
                .thenReturn(Map.of(10, clothes(10, "셔츠", "29000.00")));
        when(recommendationRepository.save(any()))
                .thenAnswer(
                        inv -> {
                            Recommendation r = inv.getArgument(0);
                            set(r, "id", 7);
                            return r;
                        });

        RecommendationResponse res =
                service.create(
                        1,
                        new CreateRecommendationRequest(
                                Category.TOP, null, null, new BigDecimal("50000"), null));

        assertThat(res.recommendationId()).isEqualTo(7);
        assertThat(res.context().budget()).isEqualTo("50000");
        assertThat(res.context().modelVersion()).isEqualTo("rec-v0.1");
        assertThat(res.items()).hasSize(2);
        assertThat(res.items().get(0).name()).isEqualTo("셔츠");
        assertThat(res.items().get(0).price()).isEqualTo("29000.00");
        assertThat(res.items().get(1).available()).isFalse(); // AI 가 준 id 가 DB 에 없음
    }

    @Test
    void 온보딩_미완료면_403() {
        when(userService.getRecommendProfile(1))
                .thenThrow(new BusinessException(ErrorCode.ONBOARDING_REQUIRED));

        assertThatThrownBy(
                        () ->
                                service.create(
                                        1,
                                        new CreateRecommendationRequest(
                                                Category.TOP, null, null, null, null)))
                .isInstanceOf(BusinessException.class)
                .extracting("errorCode")
                .isEqualTo(ErrorCode.ONBOARDING_REQUIRED);
    }

    @Test
    void 남의_추천_조회는_404() {
        when(recommendationRepository.findByIdAndUserId(5, 1)).thenReturn(Optional.empty());

        assertThatThrownBy(() -> service.get(1, 5))
                .isInstanceOf(BusinessException.class)
                .extracting("errorCode")
                .isEqualTo(ErrorCode.RESOURCE_NOT_FOUND);
    }

    @Test
    void 조회시_snapshot은_그대로_available만_현재_기준() throws Exception {
        RecommendationResponse.Context ctx =
                new RecommendationResponse.Context(
                        Category.TOP, null, null, null, List.of(), profile, "rec-v0.1");
        RecommendationResponse.Item item =
                new RecommendationResponse.Item(10, "셔츠", "29000.00", "img", "buy", 0.9, true);
        Map<String, Object> snapshot =
                new ObjectMapper()
                        .convertValue(
                                new RecommendationService.Snapshot(ctx, List.of(item)), Map.class);
        Recommendation rec =
                Recommendation.builder()
                        .userId(1)
                        .modelVersion("rec-v0.1")
                        .contextSnapshot(snapshot)
                        .build();
        set(rec, "id", 5);
        when(recommendationRepository.findByIdAndUserId(5, 1)).thenReturn(Optional.of(rec));
        when(clothesService.getByIds(anyCollection())).thenReturn(Map.of()); // 삭제됨

        RecommendationResponse res = service.get(1, 5);

        assertThat(res.items().get(0).name()).isEqualTo("셔츠");
        assertThat(res.items().get(0).available()).isFalse();
        assertThat(res.createdAt()).endsWith("Z");
    }

    private static Clothes clothes(int id, String name, String price) throws Exception {
        Clothes c = (Clothes) allocate(Clothes.class);
        set(c, "id", id);
        set(c, "name", name);
        set(c, "price", new BigDecimal(price));
        set(c, "imageUrl", "img");
        set(c, "purchaseUrl", "buy");
        return c;
    }

    private static Object allocate(Class<?> type) throws Exception {
        var ctor = type.getDeclaredConstructor();
        ctor.setAccessible(true);
        return ctor.newInstance();
    }

    private static void set(Object target, String field, Object value) throws Exception {
        Field f = target.getClass().getDeclaredField(field);
        f.setAccessible(true);
        f.set(target, value);
    }
}
