package com.ssafy.loom.recommend.dto.request;

import com.ssafy.loom.global.type.Enums.Category;
import com.ssafy.loom.global.type.Enums.Season;
import com.ssafy.loom.global.type.Enums.Situation;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.PositiveOrZero;
import jakarta.validation.constraints.Size;
import java.math.BigDecimal;
import java.util.List;

/** RECOM-01. 요청 조건이 온보딩 기본값보다 우선 (#28). selectedItems 는 앞 단계 누적 선택 (#46). */
public record CreateRecommendationRequest(
        @NotNull Category category,
        Situation situation,
        Season season,
        @PositiveOrZero BigDecimal budget,
        @Size(max = 5) List<Integer> selectedItems) {

    public List<Integer> selectedItemsOrEmpty() {
        return selectedItems == null ? List.of() : selectedItems;
    }
}
