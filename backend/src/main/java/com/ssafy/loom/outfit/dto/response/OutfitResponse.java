package com.ssafy.loom.outfit.dto.response;

import com.ssafy.loom.closet.dto.response.ClosetItemResponse.ClothesSummary;
import com.ssafy.loom.clothes.entity.Clothes;
import com.ssafy.loom.outfit.entity.Outfit;
import java.time.ZoneOffset;
import java.time.format.DateTimeFormatter;
import java.util.LinkedHashMap;
import java.util.Map;

/** OUTFIT-02/03 항목. clothesList 는 CLOSET-01 SET 과 같은 형식. closetOutfitId 는 세트 유래일 때만 (null 가능). */
public record OutfitResponse(
        Integer outfitId,
        Integer closetOutfitId,
        String createdAt,
        Map<String, ClothesSummary> clothesList) {

    public static OutfitResponse of(Outfit o, Map<Integer, Clothes> clothes) {
        Map<String, ClothesSummary> list = new LinkedHashMap<>();
        o.getClothesList()
                .forEach((slot, id) -> list.put(slot, ClothesSummary.of(id, clothes.get(id))));
        return new OutfitResponse(
                o.getId(),
                o.getClosetOutfitId(),
                o.getCreatedAt()
                        .atOffset(ZoneOffset.UTC)
                        .format(DateTimeFormatter.ISO_OFFSET_DATE_TIME),
                list);
    }
}
