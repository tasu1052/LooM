package com.ssafy.loom.user.entity;

import com.ssafy.loom.global.type.Enums.Gender;
import jakarta.persistence.Column;
import jakarta.persistence.Convert;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.time.LocalDateTime;
import java.util.Map;
import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;
import org.hibernate.annotations.Immutable;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;

/** 온보딩에서 고르는 코디 사진 (#91). 유저와 무관한 고정 데이터라 읽기만 한다. */
@Entity
@Immutable
@Table(name = "onboarding_looks")
@Getter
@NoArgsConstructor(access = AccessLevel.PROTECTED)
public class OnboardingLook {

    @Id
    @Column(name = "onboarding_look_id")
    private Integer id;

    @Enumerated(EnumType.STRING)
    private Gender gender;

    @Column(name = "image_url")
    private String imageUrl;

    /** 스타일 확률 10키. 응답으로 내려주지 않고 취향 계산에만 쓴다 (#91) */
    @Convert(converter = LookStyleConverter.class)
    @JdbcTypeCode(SqlTypes.JSON)
    @Column(name = "style")
    private Map<String, Double> probabilities;

    @Column(name = "sort_order")
    private Integer sortOrder;

    @Column(name = "is_active")
    private boolean active;

    @Column(name = "deleted_at")
    private LocalDateTime deletedAt;

    /** 내 성별의 활성 사진만 고를 수 있다 (#91). */
    public boolean isSelectableBy(Gender gender) {
        return active && deletedAt == null && this.gender == gender;
    }
}
