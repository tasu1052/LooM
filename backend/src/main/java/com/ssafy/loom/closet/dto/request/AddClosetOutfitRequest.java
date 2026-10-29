package com.ssafy.loom.closet.dto.request;

import jakarta.validation.constraints.NotEmpty;
import java.util.Map;

/** CLOSET-03. clothesIds 는 카테고리 키 객체 {"top":101,"bottom":102,"outer":103} (#31). */
public record AddClosetOutfitRequest(@NotEmpty Map<String, Integer> clothesIds) {}
