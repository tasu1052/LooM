package com.ssafy.loom.recommend.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.time.LocalDateTime;
import java.util.Map;
import lombok.AccessLevel;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;

/** 요청 1회 = 1행. 조건·프로필·결과 전부 snapshot (#55). 과거 추천은 불변. */
@Entity
@Table(name = "recommendations")
@Getter
@NoArgsConstructor(access = AccessLevel.PROTECTED)
public class Recommendation {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Column(name = "recommendation_id")
    private Integer id;

    @Column(name = "user_id", nullable = false)
    private Integer userId;

    @JdbcTypeCode(SqlTypes.JSON)
    @Column(name = "context_snapshot")
    private Map<String, Object> contextSnapshot;

    @Column(name = "model_version")
    private String modelVersion;

    @Column(name = "created_at", nullable = false)
    private LocalDateTime createdAt;

    @Builder
    private Recommendation(
            Integer userId, Map<String, Object> contextSnapshot, String modelVersion) {
        this.userId = userId;
        this.contextSnapshot = contextSnapshot;
        this.modelVersion = modelVersion;
        this.createdAt = LocalDateTime.now();
    }
}
