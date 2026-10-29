package com.ssafy.loom.closet.entity;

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

/** 옷장 세트. clothes_list 는 카테고리 키 객체 {"top":101,"bottom":102} (#31) · 수정 불가 · hard delete (#60). */
@Entity
@Table(name = "closet_outfits")
@Getter
@NoArgsConstructor(access = AccessLevel.PROTECTED)
public class ClosetOutfit {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Column(name = "closet_outfit_id")
    private Integer id;

    @Column(name = "user_id", nullable = false)
    private Integer userId;

    @JdbcTypeCode(SqlTypes.JSON)
    @Column(name = "clothes_list")
    private Map<String, Integer> clothesList;

    @Column(name = "created_at", nullable = false)
    private LocalDateTime createdAt;

    @Builder
    private ClosetOutfit(Integer userId, Map<String, Integer> clothesList) {
        this.userId = userId;
        this.clothesList = clothesList;
        this.createdAt = LocalDateTime.now();
    }
}
