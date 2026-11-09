package com.ssafy.loom.user.dto.request;

import com.ssafy.loom.global.type.Enums.Fit;
import jakarta.validation.constraints.DecimalMax;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Digits;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Null;
import jakarta.validation.constraints.Size;
import java.math.BigDecimal;
import java.util.List;

/**
 * USER-02. 온보딩 ①②③ 을 한 번에 전체 교체 저장한다 (docs/api/user-onboarding.md). 취향은 고른 사진 id 로 받는다 (#91).
 *
 * <p>성별 · 연령대는 가입(AUTH-03) 값을 유지하므로 받지 않는다 (#73). 보내면 400. 상황은 추천 요청(RECOM-01)마다 고르므로 온보딩에서 받지 않는다.
 */
public record OnboardingRequest(
        @DecimalMin("100") @DecimalMax("250") @Digits(integer = 3, fraction = 2)
                BigDecimal heightCm,
        @DecimalMin("30") @DecimalMax("200") @Digits(integer = 3, fraction = 2) BigDecimal weightKg,
        @NotNull Fit personalFit,
        @NotNull @Size(min = 3, message = "사진을 3장 이상 골라주세요") List<@NotNull Integer> lookIds,
        @NotBlank String personalColor,
        @Null(message = "성별은 온보딩에서 받지 않습니다") Object gender,
        @Null(message = "연령대는 온보딩에서 받지 않습니다") Object ageGroup,
        @Null(message = "취향은 lookIds 로 보내주세요") Object styles) {}
