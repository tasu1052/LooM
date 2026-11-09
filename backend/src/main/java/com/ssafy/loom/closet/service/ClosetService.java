package com.ssafy.loom.closet.service;

import com.ssafy.loom.closet.dto.response.ClosetItemResponse;
import com.ssafy.loom.closet.dto.response.ClosetItemResponse.ClothesSummary;
import com.ssafy.loom.closet.entity.ClosetClothes;
import com.ssafy.loom.closet.entity.ClosetOutfit;
import com.ssafy.loom.closet.repository.ClosetClothesRepository;
import com.ssafy.loom.closet.repository.ClosetOutfitRepository;
import com.ssafy.loom.clothes.entity.Clothes;
import com.ssafy.loom.clothes.service.ClothesService;
import com.ssafy.loom.global.exception.BusinessException;
import com.ssafy.loom.global.exception.ErrorCode;
import com.ssafy.loom.global.response.PageResponse;
import com.ssafy.loom.global.type.Enums.Category;
import com.ssafy.loom.global.type.Enums.ClosetType;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Set;
import java.util.stream.Collectors;
import lombok.RequiredArgsConstructor;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** CLOSET-01~05. 단품·세트는 서로 독립, hard delete (#60). */
@Service
@RequiredArgsConstructor
@Transactional(readOnly = true)
public class ClosetService {

    /** 세트 슬롯 키 (cody.clothes_list 와 동일). */
    static final Set<String> SLOTS = Set.of("top", "bottom", "outer", "shoes", "hat");

    private static final Sort LATEST = Sort.by(Sort.Order.desc("createdAt"), Sort.Order.desc("id"));

    private final ClosetClothesRepository closetClothesRepository;
    private final ClosetOutfitRepository closetOutfitRepository;
    private final ClothesService clothesService;

    /** CLOSET-01. category 는 SINGLE 에만 적용, ALL 이면 필터 없음. */
    public PageResponse<ClosetItemResponse> list(
            Integer userId, ClosetType type, Category category, int page, int size) {
        String cat = category == null || category == Category.ALL ? null : category.name();
        PageRequest pageable = PageRequest.of(page, size, LATEST);
        return switch (type) {
            case SINGLE -> {
                Page<ClosetClothes> p = closetClothesRepository.findPage(userId, cat, pageable);
                yield PageResponse.of(p.map(toSingle(clothesOf(p.getContent()))));
            }
            case SET -> {
                Page<ClosetOutfit> p = closetOutfitRepository.findAllByUserId(userId, pageable);
                yield PageResponse.of(p.map(toSet(clothesOfSets(p.getContent()))));
            }
            case ALL -> {
                // ponytail: 두 테이블 UNION 을 메모리에서 합쳐 자른다. 옷장이 수천 건 넘으면 native UNION 으로
                List<ClosetClothes> singles = closetClothesRepository.findAllByUserId(userId);
                List<ClosetOutfit> sets = closetOutfitRepository.findAllByUserId(userId);
                Map<Integer, Clothes> bySingle = clothesOf(singles);
                Map<Integer, Clothes> bySet = clothesOfSets(sets);
                List<ClosetItemResponse> all = new ArrayList<>();
                singles.forEach(s -> all.add(toSingle(bySingle).apply(s)));
                sets.forEach(s -> all.add(toSet(bySet).apply(s)));
                // 세트가 전부 먼저, 그 다음 단품 — 각 그룹 안은 최신순 (S15P31A104-132)
                all.sort(
                        Comparator.comparing((ClosetItemResponse r) -> r.type() != ClosetType.SET)
                                .thenComparing(
                                        ClosetItemResponse::createdAt, Comparator.reverseOrder())
                                .thenComparing(
                                        ClosetItemResponse::closetEntryId,
                                        Comparator.reverseOrder()));
                yield PageResponse.slice(all, page, size);
            }
        };
    }

    /** CLOSET-02. 없거나 삭제된 의류 404, 이미 담겨 있으면 409. */
    @Transactional
    public Integer addClothes(Integer userId, Integer clothesId) {
        requireAvailable(List.of(clothesId));
        if (closetClothesRepository.existsByUserIdAndClothesId(userId, clothesId)) {
            throw new BusinessException(ErrorCode.ALREADY_SAVED);
        }
        return saveClothes(userId, clothesId).getId();
    }

    /** CLOSET-03. 세트 저장 + 구성 단품 자동 저장(이미 있으면 유지, #31). 같은 구성이 이미 있으면 409. */
    @Transactional
    public Integer addOutfit(Integer userId, Map<String, Integer> clothesIds) {
        requireSlots(clothesIds);
        requireAvailable(clothesIds.values());
        boolean duplicate =
                closetOutfitRepository.findAllByUserId(userId).stream()
                        .anyMatch(o -> clothesIds.equals(o.getClothesList()));
        if (duplicate) {
            throw new BusinessException(ErrorCode.ALREADY_SAVED);
        }
        for (Integer clothesId : clothesIds.values()) {
            if (!closetClothesRepository.existsByUserIdAndClothesId(userId, clothesId)) {
                saveClothes(userId, clothesId);
            }
        }
        return closetOutfitRepository
                .save(ClosetOutfit.builder().userId(userId).clothesList(clothesIds).build())
                .getId();
    }

    /** CLOSET-04. 남의 것·없음 404 (#62). */
    @Transactional
    public void deleteClothes(Integer userId, Integer closetClothesId) {
        ClosetClothes entry =
                closetClothesRepository
                        .findByIdAndUserId(closetClothesId, userId)
                        .orElseThrow(() -> new BusinessException(ErrorCode.RESOURCE_NOT_FOUND));
        closetClothesRepository.delete(entry);
    }

    /** CLOSET-05. 세트만 지운다. 구성 단품·코디는 남는다 (#60). */
    @Transactional
    public void deleteOutfit(Integer userId, Integer closetOutfitId) {
        ClosetOutfit entry =
                closetOutfitRepository
                        .findByIdAndUserId(closetOutfitId, userId)
                        .orElseThrow(() -> new BusinessException(ErrorCode.RESOURCE_NOT_FOUND));
        closetOutfitRepository.delete(entry);
    }

    /** 슬롯 키는 SLOTS 안, top · bottom 필수, 값 null 금지 (#32). 세트 · 코디 공용. */
    public static void requireSlots(Map<String, Integer> clothesIds) {
        if (!SLOTS.containsAll(clothesIds.keySet())
                || !clothesIds.containsKey("top")
                || !clothesIds.containsKey("bottom")
                || clothesIds.values().stream().anyMatch(Objects::isNull)) {
            throw new BusinessException(ErrorCode.VALIDATION_ERROR);
        }
    }

    private ClosetClothes saveClothes(Integer userId, Integer clothesId) {
        try {
            return closetClothesRepository.saveAndFlush(
                    ClosetClothes.builder().userId(userId).clothesId(clothesId).build());
        } catch (DataIntegrityViolationException e) {
            throw new BusinessException(ErrorCode.ALREADY_SAVED);
        }
    }

    private void requireAvailable(java.util.Collection<Integer> ids) {
        Map<Integer, Clothes> found = clothesService.getByIds(ids);
        for (Integer id : ids) {
            Clothes c = found.get(id);
            if (c == null || !c.isAvailable()) {
                throw new BusinessException(ErrorCode.RESOURCE_NOT_FOUND);
            }
        }
    }

    private Map<Integer, Clothes> clothesOf(List<ClosetClothes> singles) {
        return clothesService.getByIds(singles.stream().map(ClosetClothes::getClothesId).toList());
    }

    private Map<Integer, Clothes> clothesOfSets(List<ClosetOutfit> sets) {
        return clothesService.getByIds(
                sets.stream()
                        .flatMap(o -> o.getClothesList().values().stream())
                        .collect(Collectors.toSet()));
    }

    private static java.util.function.Function<ClosetClothes, ClosetItemResponse> toSingle(
            Map<Integer, Clothes> clothes) {
        return cc ->
                ClosetItemResponse.single(
                        cc.getId(),
                        cc.getCreatedAt(),
                        cc.getClothesId(),
                        clothes.get(cc.getClothesId()));
    }

    private static java.util.function.Function<ClosetOutfit, ClosetItemResponse> toSet(
            Map<Integer, Clothes> clothes) {
        return o -> {
            Map<String, ClothesSummary> list = new LinkedHashMap<>();
            o.getClothesList()
                    .forEach((slot, id) -> list.put(slot, ClothesSummary.of(id, clothes.get(id))));
            return ClosetItemResponse.set(o.getId(), o.getCreatedAt(), list);
        };
    }
}
