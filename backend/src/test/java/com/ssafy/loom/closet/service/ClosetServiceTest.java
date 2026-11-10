package com.ssafy.loom.closet.service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyCollection;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.ssafy.loom.closet.dto.response.ClosetItemResponse;
import com.ssafy.loom.closet.entity.ClosetClothes;
import com.ssafy.loom.closet.entity.ClosetOutfit;
import com.ssafy.loom.closet.repository.ClosetClothesRepository;
import com.ssafy.loom.closet.repository.ClosetOutfitRepository;
import com.ssafy.loom.clothes.entity.Clothes;
import com.ssafy.loom.clothes.service.ClothesService;
import com.ssafy.loom.global.exception.BusinessException;
import com.ssafy.loom.global.exception.ErrorCode;
import com.ssafy.loom.global.response.PageResponse;
import com.ssafy.loom.global.type.Enums.ClosetType;
import java.lang.reflect.Field;
import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mockito.Mock;
import org.mockito.MockitoAnnotations;

class ClosetServiceTest {

    @Mock ClosetClothesRepository closetClothesRepository;
    @Mock ClosetOutfitRepository closetOutfitRepository;
    @Mock ClothesService clothesService;

    ClosetService service;

    @BeforeEach
    void setUp() {
        MockitoAnnotations.openMocks(this);
        service =
                new ClosetService(closetClothesRepository, closetOutfitRepository, clothesService);
        when(closetClothesRepository.saveAndFlush(any()))
                .thenAnswer(
                        inv -> {
                            ClosetClothes c = inv.getArgument(0);
                            set(c, "id", 100 + c.getClothesId());
                            return c;
                        });
        when(closetOutfitRepository.save(any()))
                .thenAnswer(
                        inv -> {
                            ClosetOutfit o = inv.getArgument(0);
                            set(o, "id", 7);
                            return o;
                        });
    }

    @Test
    void 단품_담기_정상() throws Exception {
        when(clothesService.getByIds(anyCollection())).thenReturn(Map.of(10, clothes(10, null)));
        when(closetClothesRepository.existsByUserIdAndClothesId(1, 10)).thenReturn(false);

        assertThat(service.addClothes(1, 10)).isEqualTo(110);
    }

    @Test
    void 삭제된_의류는_404() throws Exception {
        when(clothesService.getByIds(anyCollection()))
                .thenReturn(Map.of(10, clothes(10, LocalDateTime.now())));

        assertThatThrownBy(() -> service.addClothes(1, 10))
                .isInstanceOf(BusinessException.class)
                .extracting("errorCode")
                .isEqualTo(ErrorCode.RESOURCE_NOT_FOUND);
    }

    @Test
    void 이미_담긴_단품은_409() throws Exception {
        when(clothesService.getByIds(anyCollection())).thenReturn(Map.of(10, clothes(10, null)));
        when(closetClothesRepository.existsByUserIdAndClothesId(1, 10)).thenReturn(true);

        assertThatThrownBy(() -> service.addClothes(1, 10))
                .isInstanceOf(BusinessException.class)
                .extracting("errorCode")
                .isEqualTo(ErrorCode.ALREADY_SAVED);
    }

    @Test
    void 세트_담으면_없는_구성_단품만_자동_저장() throws Exception {
        Map<String, Integer> ids = Map.of("top", 10, "bottom", 20, "outer", 30);
        when(clothesService.getByIds(anyCollection()))
                .thenReturn(
                        Map.of(
                                10,
                                clothes(10, null),
                                20,
                                clothes(20, null),
                                30,
                                clothes(30, null)));
        when(closetOutfitRepository.findAllByUserId(1)).thenReturn(List.of());
        when(closetClothesRepository.existsByUserIdAndClothesId(1, 10)).thenReturn(true);
        when(closetClothesRepository.existsByUserIdAndClothesId(1, 20)).thenReturn(false);
        when(closetClothesRepository.existsByUserIdAndClothesId(1, 30)).thenReturn(false);

        assertThat(service.addOutfit(1, ids)).isEqualTo(7);
        verify(closetClothesRepository, times(2)).saveAndFlush(any());
    }

    @Test
    void 세트는_슬롯_0개_슬롯_키_외_값은_400() {
        assertThatThrownBy(() -> service.addOutfit(1, Map.of()))
                .extracting("errorCode")
                .isEqualTo(ErrorCode.VALIDATION_ERROR);
        assertThatThrownBy(() -> service.addOutfit(1, Map.of("top", 10, "bottom", 20, "socks", 1)))
                .extracting("errorCode")
                .isEqualTo(ErrorCode.VALIDATION_ERROR);
        // 신발 · 모자는 제공하지 않는다 (S15P31A104-160)
        assertThatThrownBy(() -> service.addOutfit(1, Map.of("top", 10, "shoes", 1)))
                .extracting("errorCode")
                .isEqualTo(ErrorCode.VALIDATION_ERROR);
        assertThatThrownBy(() -> service.addOutfit(1, Map.of("top", 10, "hat", 1)))
                .extracting("errorCode")
                .isEqualTo(ErrorCode.VALIDATION_ERROR);
    }

    @Test
    void 세트는_상의만으로도_만든다() throws Exception {
        // #100: top · bottom 필수 폐기 — 슬롯 1개면 된다
        when(clothesService.getByIds(anyCollection())).thenReturn(Map.of(10, clothes(10, null)));
        when(closetOutfitRepository.findAllByUserId(1)).thenReturn(List.of());
        when(closetClothesRepository.existsByUserIdAndClothesId(1, 10)).thenReturn(true);

        assertThat(service.addOutfit(1, Map.of("top", 10))).isEqualTo(7);
    }

    @Test
    void 같은_구성_세트가_있으면_409() throws Exception {
        Map<String, Integer> ids = Map.of("top", 10, "bottom", 20);
        when(clothesService.getByIds(anyCollection()))
                .thenReturn(Map.of(10, clothes(10, null), 20, clothes(20, null)));
        when(closetOutfitRepository.findAllByUserId(1))
                .thenReturn(List.of(ClosetOutfit.builder().userId(1).clothesList(ids).build()));

        assertThatThrownBy(() -> service.addOutfit(1, ids))
                .extracting("errorCode")
                .isEqualTo(ErrorCode.ALREADY_SAVED);
        verify(closetClothesRepository, never()).saveAndFlush(any());
    }

    @Test
    void ALL_조회는_단품_세트를_최신순으로_합쳐_자른다() throws Exception {
        ClosetClothes older = ClosetClothes.builder().userId(1).clothesId(10).build();
        set(older, "id", 1);
        set(older, "createdAt", LocalDateTime.of(2026, 10, 1, 0, 0));
        ClosetOutfit newer =
                ClosetOutfit.builder()
                        .userId(1)
                        .clothesList(Map.of("top", 10, "bottom", 20))
                        .build();
        set(newer, "id", 2);
        set(newer, "createdAt", LocalDateTime.of(2026, 10, 2, 0, 0));
        when(closetClothesRepository.findAllByUserId(1)).thenReturn(List.of(older));
        when(closetOutfitRepository.findAllByUserId(1)).thenReturn(List.of(newer));
        when(clothesService.getByIds(anyCollection()))
                .thenReturn(Map.of(10, clothes(10, null))); // 20 은 DB 에 없음

        PageResponse<ClosetItemResponse> res = service.list(1, ClosetType.ALL, null, 0, 1);

        assertThat(res.totalElements()).isEqualTo(2);
        assertThat(res.totalPages()).isEqualTo(2);
        assertThat(res.items()).hasSize(1);
        assertThat(res.items().get(0).type()).isEqualTo(ClosetType.SET);
        assertThat(res.items().get(0).clothesList().get("bottom").available()).isFalse();
        assertThat(service.list(1, ClosetType.ALL, null, 5, 1).items()).isEmpty();
    }

    @Test
    void 남의_세트_삭제는_404() {
        when(closetOutfitRepository.findByIdAndUserId(5, 1)).thenReturn(Optional.empty());

        assertThatThrownBy(() -> service.deleteOutfit(1, 5))
                .extracting("errorCode")
                .isEqualTo(ErrorCode.RESOURCE_NOT_FOUND);
    }

    private static Clothes clothes(int id, LocalDateTime deletedAt) throws Exception {
        var ctor = Clothes.class.getDeclaredConstructor();
        ctor.setAccessible(true);
        Clothes c = ctor.newInstance();
        set(c, "id", id);
        set(c, "name", "n" + id);
        set(c, "price", new BigDecimal("1000"));
        set(c, "mainCategory", "TOP");
        set(c, "imageUrl", "img");
        set(c, "purchaseUrl", "buy");
        set(c, "deletedAt", deletedAt);
        return c;
    }

    private static void set(Object target, String field, Object value) throws Exception {
        Field f = target.getClass().getDeclaredField(field);
        f.setAccessible(true);
        f.set(target, value);
    }
}
