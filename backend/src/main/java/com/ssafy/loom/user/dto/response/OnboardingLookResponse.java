package com.ssafy.loom.user.dto.response;

import com.ssafy.loom.user.entity.OnboardingLook;

/** USER-06. 취향 계산에 쓰는 스타일 값은 내려주지 않는다 (#91). */
public record OnboardingLookResponse(Integer lookId, String imageUrl) {

    public static OnboardingLookResponse of(OnboardingLook look) {
        return new OnboardingLookResponse(look.getId(), look.getImageUrl());
    }
}
