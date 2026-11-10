package com.ssafy.loom.closet.dto.response;

import com.fasterxml.jackson.annotation.JsonInclude;
import com.ssafy.loom.clothes.entity.Clothes;
import com.ssafy.loom.global.type.Enums.ClosetType;
import java.time.LocalDateTime;
import java.time.ZoneOffset;
import java.time.format.DateTimeFormatter;
import java.util.Map;

/** CLOSET-01 항목. 프론트 키는 type + closetEntryId. SINGLE 은 clothes, SET 은 clothesList 만 채운다. */
@JsonInclude(JsonInclude.Include.NON_NULL)
public record ClosetItemResponse(
        ClosetType type,
        Integer closetEntryId,
        String createdAt,
        ClothesSummary clothes,
        Map<String, ClothesSummary> clothesList) {

    public static ClosetItemResponse single(
            Integer id, LocalDateTime createdAt, Integer clothesId, Clothes clothes) {
        return new ClosetItemResponse(
                ClosetType.SINGLE, id, utc(createdAt), ClothesSummary.of(clothesId, clothes), null);
    }

    public static ClosetItemResponse set(
            Integer id, LocalDateTime createdAt, Map<String, ClothesSummary> clothesList) {
        return new ClosetItemResponse(ClosetType.SET, id, utc(createdAt), null, clothesList);
    }

    private static String utc(LocalDateTime t) {
        return t.atOffset(ZoneOffset.UTC).format(DateTimeFormatter.ISO_OFFSET_DATE_TIME);
    }

    /**
     * 삭제된 의류(clothes 없음 · soft delete) 는 id 만 남기고 available=false.
     *
     * <p>signatureColor 부터는 착장 프롬프트용 속성 (S15P31A104-161). fit · pattern · silhouette ·
     * materialTexture 는 Jev 판단의 choice 만, visualAttrs 는 {type, length, sleeve, logo, neck}. 없으면
     * null.
     */
    public record ClothesSummary(
            Integer clothesId,
            String name,
            String price,
            String imageUrl,
            String purchaseUrl,
            String category,
            boolean available,
            String signatureColor,
            String fit,
            String pattern,
            String silhouette,
            String materialTexture,
            Map<String, Object> visualAttrs) {

        public static ClothesSummary of(Integer clothesId, Clothes c) {
            if (c == null) {
                return new ClothesSummary(
                        clothesId, null, null, null, null, null, false, null, null, null, null,
                        null, null);
            }
            return new ClothesSummary(
                    c.getId(),
                    c.getName(),
                    c.getPrice().toPlainString(),
                    c.getImageUrl(),
                    c.getPurchaseUrl(),
                    c.getMainCategory(),
                    c.isAvailable(),
                    c.getSignatureColor(),
                    choice(c.getFit()),
                    choice(c.getPattern()),
                    choice(c.getSilhouette()),
                    choice(c.getMaterialTexture()),
                    c.getVisualAttrs());
        }

        private static String choice(Map<String, Object> jev) {
            return jev == null || jev.get("choice") == null ? null : jev.get("choice").toString();
        }
    }
}
