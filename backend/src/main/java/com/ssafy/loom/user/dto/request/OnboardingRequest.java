package com.ssafy.loom.user.dto.request;

import com.ssafy.loom.global.type.Enums.Fit;
import com.ssafy.loom.global.type.Enums.Style;
import jakarta.validation.constraints.AssertTrue;
import jakarta.validation.constraints.DecimalMax;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Digits;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Null;
import java.math.BigDecimal;
import java.util.HashSet;
import java.util.List;

/**
 * USER-02. 온보딩 ①②③ 을 한 번에 전체 교체 저장한다 (docs/api/user-onboarding.md).
 *
 * <p>성별 · 연령대는 가입(AUTH-03) 값을 유지하므로 받지 않는다 (#73). 보내면 400. 상황은 추천 요청(RECOM-01)마다 고르므로 온보딩에서 받지 않는다.
 */
public record OnboardingRequest(
        @DecimalMin("100") @DecimalMax("250") @Digits(integer = 3, fraction = 2)
                BigDecimal heightCm,
        @DecimalMin("30") @DecimalMax("200") @Digits(integer = 3, fraction = 2) BigDecimal weightKg,
        @NotNull Fit personalFit,
        @NotEmpty List<@NotNull Style> styles,
        @NotBlank String personalColor,
        @Null(message = "성별은 온보딩에서 받지 않습니다") Object gender,
        @Null(message = "연령대는 온보딩에서 받지 않습니다") Object ageGroup) {

    @AssertTrue(message = "중복된 스타일이 있습니다")
    public boolean isStylesUnique() {
        return styles == null || new HashSet<>(styles).size() == styles.size();
    }
}
