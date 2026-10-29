package com.ssafy.loom.outfit.dto.request;

import java.util.Map;

/** OUTFIT-01. clothesList 또는 closetOutfitId 중 정확히 하나. */
public record CreateOutfitRequest(Map<String, Integer> clothesList, Integer closetOutfitId) {}
