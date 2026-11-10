package com.ssafy.loom.user.entity;

import com.ssafy.loom.color.entity.PersonalColor;
import com.ssafy.loom.global.type.Enums.AgeGroup;
import com.ssafy.loom.global.type.Enums.Fit;
import com.ssafy.loom.global.type.Enums.Gender;
import jakarta.persistence.Column;
import jakarta.persistence.Convert;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.FetchType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;
import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Map;
import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;

@Entity
@Table(name = "user_information")
@Getter
@NoArgsConstructor(access = AccessLevel.PROTECTED)
public class UserInformation {

    @Id
    @Column(name = "user_id")
    private Integer userId;

    @Enumerated(EnumType.STRING)
    private Gender gender;

    @Enumerated(EnumType.STRING)
    @Column(name = "age_group")
    private AgeGroup ageGroup;

    @Column(name = "height_cm")
    private BigDecimal heightCm;

    @Column(name = "weight_kg")
    private BigDecimal weightKg;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "personal_color_id")
    private PersonalColor personalColor;

    @Enumerated(EnumType.STRING)
    @Column(name = "personal_fit")
    private Fit personalFit;

    /** 취향 벡터 JSONB, 10키 합 1 (#92). 온보딩(USER-02) 전이나 구 배열 값이면 null */
    @Convert(converter = StyleVectorConverter.class)
    @JdbcTypeCode(SqlTypes.JSON)
    private Map<String, Double> style;

    /** 마지막으로 고른 코디 사진 id (#91). 온보딩 전엔 null */
    @JdbcTypeCode(SqlTypes.JSON)
    @Column(name = "onboarding_look_ids")
    private List<Integer> onboardingLookIds;

    @Column(name = "updated_at", nullable = false)
    private LocalDateTime updatedAt;

    /** 가입 시 성별 · 연령대만 채워 만든다 (#73). 나머지는 온보딩(USER-02) 전까지 null. */
    public static UserInformation ofSignup(
            Integer userId, Gender gender, AgeGroup ageGroup, LocalDateTime now) {
        UserInformation info = new UserInformation();
        info.userId = userId;
        info.gender = gender;
        info.ageGroup = ageGroup;
        info.updatedAt = now;
        return info;
    }

    /** 마이페이지 부분 수정 (USER-03, S15P31A104-156 에서 키 · 몸무게 · 핏 확장). null 인 값은 그대로 둔다. */
    public void updateProfile(
            AgeGroup ageGroup,
            BigDecimal heightCm,
            BigDecimal weightKg,
            Fit personalFit,
            PersonalColor personalColor,
            LocalDateTime now) {
        if (ageGroup != null) {
            this.ageGroup = ageGroup;
        }
        if (heightCm != null) {
            this.heightCm = heightCm;
        }
        if (weightKg != null) {
            this.weightKg = weightKg;
        }
        if (personalFit != null) {
            this.personalFit = personalFit;
        }
        if (personalColor != null) {
            this.personalColor = personalColor;
        }
        this.updatedAt = now;
    }

    /** 고른 사진으로 취향을 전체 교체한다 (USER-02 · USER-03, #91 #94). */
    public void applyLooks(List<Integer> lookIds, Map<String, Double> style, LocalDateTime now) {
        this.onboardingLookIds = List.copyOf(lookIds);
        this.style = style;
        this.updatedAt = now;
    }

    /** 피드백 보정한 취향으로 바꾼다 (#93). 고른 사진 id 는 그대로 둔다. */
    public void updateStyle(Map<String, Double> style, LocalDateTime now) {
        this.style = style;
        this.updatedAt = now;
    }

    /** 온보딩 값으로 전체 교체 (USER-02). 성별 · 연령대는 가입 값을 유지한다 (#73). */
    public void applyOnboarding(
            BigDecimal heightCm,
            BigDecimal weightKg,
            Fit personalFit,
            PersonalColor personalColor,
            LocalDateTime now) {
        this.heightCm = heightCm;
        this.weightKg = weightKg;
        this.personalFit = personalFit;
        this.personalColor = personalColor;
        this.updatedAt = now;
    }
}
