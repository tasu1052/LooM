package com.ssafy.loom.user.dto.response;

import com.ssafy.loom.global.type.Enums.AgeGroup;
import com.ssafy.loom.global.type.Enums.Fit;
import com.ssafy.loom.global.type.Enums.Gender;
import com.ssafy.loom.global.type.Enums.Situation;
import com.ssafy.loom.global.type.Enums.Style;
import java.util.List;

/** 추천 입력이 되는 프로필 (#49). AI 요청의 user 절과 snapshot 에 그대로 들어간다. */
public record RecommendProfile(
        Gender gender,
        AgeGroup ageGroup,
        Fit personalFit,
        List<Style> styles,
        List<Situation> situations,
        String personalColor) {}
