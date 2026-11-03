package com.ssafy.loom.clothes.service;

import com.ssafy.loom.clothes.entity.Clothes;
import com.ssafy.loom.clothes.repository.ClothesRepository;
import java.util.Collection;
import java.util.Map;
import java.util.function.Function;
import java.util.stream.Collectors;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@RequiredArgsConstructor
@Transactional(readOnly = true)
public class ClothesService {

    private final ClothesRepository clothesRepository;

    /** 삭제된 의류도 포함해 돌려준다. 호출 측이 available 을 판단한다 (API.md 1.6). */
    public Map<Integer, Clothes> getByIds(Collection<Integer> ids) {
        if (ids.isEmpty()) {
            return Map.of();
        }
        return clothesRepository.findAllById(ids).stream()
                .collect(Collectors.toMap(Clothes::getId, Function.identity()));
    }
}
