package com.ssafy.loom.outfit.service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyCollection;
import static org.mockito.ArgumentMatchers.anyInt;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.ssafy.loom.closet.entity.ClosetOutfit;
import com.ssafy.loom.closet.repository.ClosetClothesRepository;
import com.ssafy.loom.closet.repository.ClosetOutfitRepository;
import com.ssafy.loom.clothes.service.ClothesService;
import com.ssafy.loom.global.exception.BusinessException;
import com.ssafy.loom.global.exception.ErrorCode;
import com.ssafy.loom.outfit.dto.request.CreateOutfitRequest;
import com.ssafy.loom.outfit.dto.response.OutfitResponse;
import com.ssafy.loom.outfit.entity.Outfit;
import com.ssafy.loom.outfit.repository.OutfitRepository;
import java.lang.reflect.Field;
import java.util.Map;
import java.util.Optional;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mockito.Mock;
import org.mockito.MockitoAnnotations;

class OutfitServiceTest {

    @Mock OutfitRepository outfitRepository;
    @Mock ClosetClothesRepository closetClothesRepository;
    @Mock ClosetOutfitRepository closetOutfitRepository;
    @Mock ClothesService clothesService;

    OutfitService service;

    @BeforeEach
    void setUp() {
        MockitoAnnotations.openMocks(this);
        service =
                new OutfitService(
                        outfitRepository,
                        closetClothesRepository,
                        closetOutfitRepository,
                        clothesService);
        when(outfitRepository.save(any()))
                .thenAnswer(
                        inv -> {
                            Outfit o = inv.getArgument(0);
                            set(o, "id", 5);
                            return o;
                        });
    }

    @Test
    void 슬롯_조합_생성_옷장_단벌만() {
        when(closetClothesRepository.existsByUserIdAndClothesId(eq(1), anyInt())).thenReturn(true);

        assertThat(
                        service.create(
                                1, new CreateOutfitRequest(Map.of("top", 10, "bottom", 20), null)))
                .isEqualTo(5);
    }

    @Test
    void 상의만으로도_생성한다() {
        // #100: top · bottom 필수 폐기 — 슬롯 1개면 된다
        when(closetClothesRepository.existsByUserIdAndClothesId(1, 10)).thenReturn(true);

        assertThat(service.create(1, new CreateOutfitRequest(Map.of("top", 10), null)))
                .isEqualTo(5);
    }

    @Test
    void 슬롯_0개면_400() {
        assertThatThrownBy(() -> service.create(1, new CreateOutfitRequest(Map.of(), null)))
                .extracting("errorCode")
                .isEqualTo(ErrorCode.VALIDATION_ERROR);
        verify(outfitRepository, never()).save(any());
    }

    @Test
    void 옷장에_없는_단벌은_400() {
        when(closetClothesRepository.existsByUserIdAndClothesId(1, 10)).thenReturn(true);
        when(closetClothesRepository.existsByUserIdAndClothesId(1, 20)).thenReturn(false);

        assertThatThrownBy(
                        () ->
                                service.create(
                                        1,
                                        new CreateOutfitRequest(
                                                Map.of("top", 10, "bottom", 20), null)))
                .isInstanceOf(BusinessException.class)
                .extracting("errorCode")
                .isEqualTo(ErrorCode.VALIDATION_ERROR);
        verify(outfitRepository, never()).save(any());
    }

    @Test
    void 신발_모자_슬롯은_400() {
        assertThatThrownBy(
                        () ->
                                service.create(
                                        1,
                                        new CreateOutfitRequest(
                                                Map.of("top", 1, "shoes", 2), null)))
                .extracting("errorCode")
                .isEqualTo(ErrorCode.VALIDATION_ERROR);
        assertThatThrownBy(
                        () ->
                                service.create(
                                        1,
                                        new CreateOutfitRequest(Map.of("top", 1, "hat", 2), null)))
                .extracting("errorCode")
                .isEqualTo(ErrorCode.VALIDATION_ERROR);
        verify(outfitRepository, never()).save(any());
    }

    @Test
    void 둘_다_주거나_둘_다_없으면_400() {
        assertThatThrownBy(() -> service.create(1, new CreateOutfitRequest(null, null)))
                .extracting("errorCode")
                .isEqualTo(ErrorCode.VALIDATION_ERROR);
        assertThatThrownBy(() -> service.create(1, new CreateOutfitRequest(Map.of("top", 1), 7)))
                .extracting("errorCode")
                .isEqualTo(ErrorCode.VALIDATION_ERROR);
    }

    @Test
    void 세트_그대로_생성은_구성과_출처_복사() throws Exception {
        ClosetOutfit set =
                ClosetOutfit.builder()
                        .userId(1)
                        .clothesList(Map.of("top", 10, "bottom", 20))
                        .build();
        set(set, "id", 7);
        when(closetOutfitRepository.findByIdAndUserId(7, 1)).thenReturn(Optional.of(set));

        service.create(1, new CreateOutfitRequest(null, 7));

        verify(outfitRepository)
                .save(
                        org.mockito.ArgumentMatchers.argThat(
                                o ->
                                        o.getClosetOutfitId().equals(7)
                                                && o.getClothesList()
                                                        .equals(set.getClothesList())));
    }

    @Test
    void 남의_세트는_404() {
        when(closetOutfitRepository.findByIdAndUserId(7, 1)).thenReturn(Optional.empty());

        assertThatThrownBy(() -> service.create(1, new CreateOutfitRequest(null, 7)))
                .extracting("errorCode")
                .isEqualTo(ErrorCode.RESOURCE_NOT_FOUND);
    }

    @Test
    void 상세는_삭제된_의류를_available_false() throws Exception {
        Outfit o = Outfit.builder().userId(1).clothesList(Map.of("top", 10, "bottom", 20)).build();
        set(o, "id", 5);
        when(outfitRepository.findByIdAndUserId(5, 1)).thenReturn(Optional.of(o));
        when(clothesService.getByIds(anyCollection())).thenReturn(Map.of());

        OutfitResponse r = service.get(1, 5);

        assertThat(r.outfitId()).isEqualTo(5);
        assertThat(r.closetOutfitId()).isNull();
        assertThat(r.clothesList().get("top").available()).isFalse();
        assertThat(r.clothesList().get("top").clothesId()).isEqualTo(10);
    }

    @Test
    void 삭제_없으면_404() {
        when(outfitRepository.findByIdAndUserId(5, 1)).thenReturn(Optional.empty());

        assertThatThrownBy(() -> service.delete(1, 5))
                .extracting("errorCode")
                .isEqualTo(ErrorCode.RESOURCE_NOT_FOUND);
    }

    private static void set(Object target, String field, Object value) throws Exception {
        Field f = target.getClass().getDeclaredField(field);
        f.setAccessible(true);
        f.set(target, value);
    }
}
