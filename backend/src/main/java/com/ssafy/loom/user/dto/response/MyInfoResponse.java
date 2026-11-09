package com.ssafy.loom.user.dto.response;

import com.ssafy.loom.global.type.Enums.AgeGroup;
import com.ssafy.loom.global.type.Enums.AuthProvider;
import com.ssafy.loom.global.type.Enums.Fit;
import com.ssafy.loom.global.type.Enums.Gender;
import com.ssafy.loom.global.type.Enums.Situation;
import com.ssafy.loom.user.entity.User;
import com.ssafy.loom.user.entity.UserInformation;
import java.math.BigDecimal;
import java.time.ZoneOffset;
import java.time.format.DateTimeFormatter;
import java.util.List;
import java.util.Map;

/**
 * USER-01 (docs/api/user.md). 필드명은 FE mypage/types.ts UserProfile 과 같다. provider 는 가입 방식 — EMAIL 이
 * 아니면 FE 가 비밀번호 변경 메뉴를 숨긴다 (#86).
 */
public record MyInfoResponse(
        String email,
        String username,
        AuthProvider provider,
        String createdAt,
        Information information,
        Map<String, Double> styles,
        List<Situation> situations,
        boolean onboardingCompleted) {

    /** 온보딩 전 항목은 null. user_information 행이 없으면 전부 null. */
    public record Information(
            Gender gender,
            AgeGroup ageGroup,
            BigDecimal heightCm,
            BigDecimal weightKg,
            Fit personalFit,
            String personalColor) {

        private static final Information EMPTY =
                new Information(null, null, null, null, null, null);

        static Information of(UserInformation info) {
            if (info == null) {
                return EMPTY;
            }
            return new Information(
                    info.getGender(),
                    info.getAgeGroup(),
                    info.getHeightCm(),
                    info.getWeightKg(),
                    info.getPersonalFit(),
                    info.getPersonalColor() == null ? null : info.getPersonalColor().getCode());
        }
    }

    public static MyInfoResponse of(
            User user,
            UserInformation info,
            Map<String, Double> styles,
            List<Situation> situations) {
        return new MyInfoResponse(
                user.getEmail(),
                user.getUsername(),
                user.getProvider(),
                user.getCreatedAt()
                        .atOffset(ZoneOffset.UTC)
                        .format(DateTimeFormatter.ISO_OFFSET_DATE_TIME),
                Information.of(info),
                styles,
                situations,
                user.isOnboardingCompleted());
    }
}
