package com.ssafy.loom.closet.dto.request;

import jakarta.validation.constraints.NotNull;

/** CLOSET-02 */
public record AddClosetClothesRequest(@NotNull Integer clothesId) {}
