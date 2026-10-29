package com.ssafy.loom.outfit.service;

import com.ssafy.loom.closet.repository.ClosetClothesRepository;
import com.ssafy.loom.closet.repository.ClosetOutfitRepository;
import com.ssafy.loom.closet.service.ClosetService;
import com.ssafy.loom.clothes.entity.Clothes;
import com.ssafy.loom.clothes.service.ClothesService;
import com.ssafy.loom.global.exception.BusinessException;
import com.ssafy.loom.global.exception.ErrorCode;
import com.ssafy.loom.global.response.PageResponse;
import com.ssafy.loom.outfit.dto.request.CreateOutfitRequest;
import com.ssafy.loom.outfit.dto.response.OutfitResponse;
import com.ssafy.loom.outfit.entity.Outfit;
import com.ssafy.loom.outfit.repository.OutfitRepository;
import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** OUTFIT-01~03, 05. 옷장 검증은 생성 시점만, 이후 삭제 연쇄 없음 (#60). 수정은 보류 (#63). */
@Service
@RequiredArgsConstructor
@Transactional(readOnly = true)
public class OutfitService {

    private static final Sort LATEST = Sort.by(Sort.Order.desc("createdAt"), Sort.Order.desc("id"));

    private final OutfitRepository outfitRepository;
    private final ClosetClothesRepository closetClothesRepository;
    private final ClosetOutfitRepository closetOutfitRepository;
    private final ClothesService clothesService;

    /** OUTFIT-01. clothesList 는 내 옷장 단벌만 (없으면 400). closetOutfitId 는 내 세트 그대로 (없으면 404). */
    @Transactional
    public Integer create(Integer userId, CreateOutfitRequest request) {
        boolean bySlots = request.clothesList() != null;
        boolean bySet = request.closetOutfitId() != null;
        if (bySlots == bySet) {
            throw new BusinessException(ErrorCode.VALIDATION_ERROR);
        }
        Map<String, Integer> clothesList;
        if (bySlots) {
            clothesList = request.clothesList();
            ClosetService.requireSlots(clothesList);
            for (Integer clothesId : clothesList.values()) {
                if (!closetClothesRepository.existsByUserIdAndClothesId(userId, clothesId)) {
                    throw new BusinessException(ErrorCode.VALIDATION_ERROR);
                }
            }
        } else {
            clothesList =
                    closetOutfitRepository
                            .findByIdAndUserId(request.closetOutfitId(), userId)
                            .orElseThrow(() -> new BusinessException(ErrorCode.RESOURCE_NOT_FOUND))
                            .getClothesList();
        }
        return outfitRepository
                .save(
                        Outfit.builder()
                                .userId(userId)
                                .clothesList(clothesList)
                                .closetOutfitId(request.closetOutfitId())
                                .build())
                .getId();
    }

    /** OUTFIT-02 */
    public PageResponse<OutfitResponse> list(Integer userId, int page, int size) {
        Page<Outfit> p =
                outfitRepository.findAllByUserId(userId, PageRequest.of(page, size, LATEST));
        Map<Integer, Clothes> clothes = clothesOf(p.getContent());
        return PageResponse.of(p.map(o -> OutfitResponse.of(o, clothes)));
    }

    /** OUTFIT-03. 남의 것·없음 404 (#62). */
    public OutfitResponse get(Integer userId, Integer outfitId) {
        Outfit o = find(userId, outfitId);
        return OutfitResponse.of(o, clothesOf(List.of(o)));
    }

    /** OUTFIT-05. hard delete, 연쇄 없음. */
    @Transactional
    public void delete(Integer userId, Integer outfitId) {
        outfitRepository.delete(find(userId, outfitId));
    }

    private Outfit find(Integer userId, Integer outfitId) {
        return outfitRepository
                .findByIdAndUserId(outfitId, userId)
                .orElseThrow(() -> new BusinessException(ErrorCode.RESOURCE_NOT_FOUND));
    }

    private Map<Integer, Clothes> clothesOf(List<Outfit> outfits) {
        return clothesService.getByIds(
                outfits.stream()
                        .flatMap(o -> o.getClothesList().values().stream())
                        .collect(Collectors.toSet()));
    }
}
