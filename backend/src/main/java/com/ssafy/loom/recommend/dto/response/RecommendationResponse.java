package com.ssafy.loom.recommend.dto.response;

import com.ssafy.loom.global.type.Enums.Category;
import com.ssafy.loom.global.type.Enums.Season;
import com.ssafy.loom.global.type.Enums.Situation;
import com.ssafy.loom.user.dto.response.RecommendProfile;
import java.util.List;

/** RECOM-01/02 공용. 가격은 KRW 문자열 (#61). available 은 조회 시점 기준 (API.md 1.6). */
public record RecommendationResponse(
        Integer recommendationId, Context context, List<Item> items, String createdAt) {

    public record Context(
            Category category,
            Situation situation,
            Season season,
            String budget,
            List<Integer> selectedItems,
            RecommendProfile profile,
            String modelVersion) {}

    public record Item(
            Integer clothesId,
            String name,
            String price,
            String imageUrl,
            String purchaseUrl,
            double score,
            boolean available) {}
}
