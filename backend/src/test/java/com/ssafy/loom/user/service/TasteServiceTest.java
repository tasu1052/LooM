package com.ssafy.loom.user.service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.assertj.core.api.Assertions.within;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

import com.ssafy.loom.clothes.entity.Clothes;
import com.ssafy.loom.clothes.repository.ClothesRepository;
import com.ssafy.loom.global.type.Enums.Feedback;
import com.ssafy.loom.global.type.Enums.Gender;
import com.ssafy.loom.recommend.entity.RecommendationFeedback;
import com.ssafy.loom.recommend.repository.RecommendationFeedbackRepository;
import com.ssafy.loom.user.entity.OnboardingLook;
import com.ssafy.loom.user.entity.StyleVectors;
import com.ssafy.loom.user.entity.UserInformation;
import com.ssafy.loom.user.repository.OnboardingLookRepository;
import com.ssafy.loom.user.repository.UserInformationRepository;
import java.time.Clock;
import java.time.LocalDateTime;
import java.time.ZoneOffset;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mockito.Mock;
import org.mockito.MockitoAnnotations;

class TasteServiceTest {

    static final int USER = 1;
    static final LocalDateTime NOW = LocalDateTime.of(2026, 11, 9, 10, 0);
    static final Map<String, Double> BEFORE = Map.of("OTHER", 1.0);

    @Mock UserInformationRepository userInformationRepository;
    @Mock OnboardingLookRepository onboardingLookRepository;
    @Mock RecommendationFeedbackRepository feedbackRepository;
    @Mock ClothesRepository clothesRepository;

    UserInformation info;

    @BeforeEach
    void setUp() {
        MockitoAnnotations.openMocks(this);
        info = UserInformation.ofSignup(USER, Gender.FEMALE, null, NOW.minusDays(1));
        when(userInformationRepository.findById(USER)).thenReturn(Optional.of(info));
    }

    TasteService service(double likeWeight) {
        return new TasteService(
                userInformationRepository,
                onboardingLookRepository,
                feedbackRepository,
                clothesRepository,
                new TasteProperties(likeWeight),
                Clock.fixed(NOW.toInstant(ZoneOffset.UTC), ZoneOffset.UTC));
    }

    static OnboardingLook look(int id, String key) {
        OnboardingLook look = mock(OnboardingLook.class);
        when(look.getId()).thenReturn(id);
        when(look.getProbabilities()).thenReturn(Map.of(key, 1.0));
        return look;
    }

    static Clothes clothes(int id, String key) {
        Clothes clothes = mock(Clothes.class);
        when(clothes.getId()).thenReturn(id);
        when(clothes.getStyle())
                .thenReturn(Map.of("choice", key, "probabilities", Map.of(key, 1.0)));
        return clothes;
    }

    static RecommendationFeedback feedback(int clothesId, Feedback feedback) {
        return RecommendationFeedback.builder()
                .userId(USER)
                .clothesId(clothesId)
                .feedback(feedback)
                .build();
    }

    /** 사진: 미니멀 2장 · 스트릿 1장. 피드백: 스트릿 옷(100) 좋아요, 미니멀 옷(200) 싫어요 */
    void givenPhotosAndFeedback() {
        OnboardingLook a = look(11, "MINIMAL_MODERN");
        OnboardingLook b = look(12, "MINIMAL_MODERN");
        OnboardingLook c = look(13, "STREET_HIPHOP");
        info.applyLooks(List.of(11, 12, 13), BEFORE, NOW.minusDays(1));
        when(onboardingLookRepository.findAllById(List.of(11, 12, 13)))
                .thenReturn(List.of(a, b, c));
        when(feedbackRepository.findAllByUserId(USER))
                .thenReturn(List.of(feedback(100, Feedback.LIKE), feedback(200, Feedback.DISLIKE)));
        List<Clothes> liked = List.of(clothes(100, "STREET_HIPHOP"));
        when(clothesRepository.findAllById(List.of(100))).thenReturn(liked);
    }

    @Test
    void 좋아요를_받으면_사진과_좋아요로_다시_계산하고_싫어요는_넣지_않는다() {
        givenPhotosAndFeedback();

        service(0.5).refresh(USER);

        // 미니멀 2 (싫어요는 빼지 않음), 스트릿 1 + 0.5 = 1.5
        assertThat(info.getStyle()).containsOnlyKeys(StyleVectors.KEYS);
        assertThat(info.getStyle().get("MINIMAL_MODERN")).isCloseTo(2 / 3.5, within(1e-9));
        assertThat(info.getStyle().get("STREET_HIPHOP")).isCloseTo(1.5 / 3.5, within(1e-9));
        assertThat(info.getOnboardingLookIds()).containsExactly(11, 12, 13);
        assertThat(info.getUpdatedAt()).isEqualTo(NOW);
        // 싫어요한 옷은 조회하지도 않는다
        verify(clothesRepository, never()).findAllById(List.of(100, 200));
    }

    @Test
    void 설정한_무게가_계산에_반영된다() {
        givenPhotosAndFeedback();

        service(1.0).refresh(USER);

        // 미니멀 2, 스트릿 1 + 1 = 2
        assertThat(info.getStyle().get("MINIMAL_MODERN")).isCloseTo(0.5, within(1e-9));
        assertThat(info.getStyle().get("STREET_HIPHOP")).isCloseTo(0.5, within(1e-9));
    }

    @Test
    void 사진을_다시_고르면_기존_좋아요를_포함한다() {
        givenPhotosAndFeedback();
        OnboardingLook minimal = look(21, "MINIMAL_MODERN");

        Map<String, Double> v = service(0.5).taste(USER, List.of(minimal, minimal, minimal));

        // 미니멀 3, 스트릿 0 + 0.5
        assertThat(v.get("MINIMAL_MODERN")).isCloseTo(3 / 3.5, within(1e-9));
        assertThat(v.get("STREET_HIPHOP")).isCloseTo(0.5 / 3.5, within(1e-9));
    }

    @Test
    void 싫어요만_있으면_사진_평균과_같다() {
        when(feedbackRepository.findAllByUserId(USER))
                .thenReturn(
                        List.of(feedback(100, Feedback.DISLIKE), feedback(101, Feedback.DISLIKE)));
        OnboardingLook street = look(21, "STREET_HIPHOP");
        OnboardingLook minimal = look(22, "MINIMAL_MODERN");

        Map<String, Double> v = service(0.5).taste(USER, List.of(street, minimal));

        assertThat(v.get("STREET_HIPHOP")).isEqualTo(0.5);
        assertThat(v.get("MINIMAL_MODERN")).isEqualTo(0.5);
        verify(clothesRepository, never()).findAllById(any());
    }

    @Test
    void 사진을_고른_적_없는_사용자는_벡터를_바꾸지_않는다() {
        service(0.5).refresh(USER);

        assertThat(info.getStyle()).isNull();
        verifyNoInteractions(onboardingLookRepository, feedbackRepository, clothesRepository);
    }

    @Test
    void 무게가_음수면_기동하지_않는다() {
        assertThatThrownBy(() -> new TasteProperties(-0.1))
                .isInstanceOf(IllegalArgumentException.class);
    }
}
