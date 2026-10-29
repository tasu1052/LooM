package com.ssafy.loom.recommend.entity;

import com.ssafy.loom.global.type.Enums.Feedback;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.time.LocalDateTime;
import lombok.AccessLevel;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;

/** 1회 등록, 변경·취소 불가 (#54). */
@Entity
@Table(name = "recommendation_feedback")
@Getter
@NoArgsConstructor(access = AccessLevel.PROTECTED)
public class RecommendationFeedback {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Column(name = "recommendation_feedback_id")
    private Integer id;

    @Column(name = "user_id", nullable = false)
    private Integer userId;

    @Column(name = "clothes_id", nullable = false)
    private Integer clothesId;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false)
    private Feedback feedback;

    @Column(name = "created_at", nullable = false)
    private LocalDateTime createdAt;

    @Column(name = "updated_at", nullable = false)
    private LocalDateTime updatedAt;

    @Builder
    private RecommendationFeedback(Integer userId, Integer clothesId, Feedback feedback) {
        this.userId = userId;
        this.clothesId = clothesId;
        this.feedback = feedback;
        this.createdAt = LocalDateTime.now();
        this.updatedAt = this.createdAt;
    }
}
