package com.ssafy.loom.user.entity;

import com.ssafy.loom.color.entity.PersonalColor;
import com.ssafy.loom.global.type.Enums.AgeGroup;
import com.ssafy.loom.global.type.Enums.Fit;
import com.ssafy.loom.global.type.Enums.Gender;
import jakarta.persistence.Column;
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
import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;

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

    /** 마이페이지 부분 수정 (USER-03). null 인 값은 그대로 둔다. */
    public void updateProfile(AgeGroup ageGroup, PersonalColor personalColor, LocalDateTime now) {
        if (ageGroup != null) {
            this.ageGroup = ageGroup;
        }
        if (personalColor != null) {
            this.personalColor = personalColor;
        }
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
