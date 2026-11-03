package com.ssafy.loom.user.entity;

import com.ssafy.loom.color.entity.PersonalColor;
import com.ssafy.loom.global.type.Enums.AgeGroup;
import com.ssafy.loom.global.type.Enums.Fit;
import com.ssafy.loom.global.type.Enums.Gender;
import com.ssafy.loom.global.type.Enums.Style;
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
import java.util.List;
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

    /** 선호 스타일 배열 JSONB (#82). 온보딩(USER-02) 전엔 null. 1개 이상 · 중복 없음은 API 가 검증 */
    @JdbcTypeCode(SqlTypes.JSON)
    private List<Style> style;

    @Column(name = "updated_at", nullable = false)
    private LocalDateTime updatedAt;

    public List<Style> styles() {
        return style == null ? List.of() : style;
    }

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

    /** 마이페이지 부분 수정 (USER-03). null 인 값은 그대로 둔다. 스타일은 보내면 전체 교체. */
    public void updateProfile(
            AgeGroup ageGroup, PersonalColor personalColor, List<Style> styles, LocalDateTime now) {
        if (ageGroup != null) {
            this.ageGroup = ageGroup;
        }
        if (personalColor != null) {
            this.personalColor = personalColor;
        }
        if (styles != null) {
            this.style = List.copyOf(styles);
        }
        this.updatedAt = now;
    }

    /** 온보딩 값으로 전체 교체 (USER-02). 성별 · 연령대는 가입 값을 유지한다 (#73). */
    public void applyOnboarding(
            BigDecimal heightCm,
            BigDecimal weightKg,
            Fit personalFit,
            PersonalColor personalColor,
            List<Style> styles,
            LocalDateTime now) {
        this.heightCm = heightCm;
        this.weightKg = weightKg;
        this.personalFit = personalFit;
        this.personalColor = personalColor;
        this.style = List.copyOf(styles);
        this.updatedAt = now;
    }
}
