package com.ssafy.loom.outfit.entity;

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

/** 코디(착장 프리셋), 테이블 cody. clothes_list 는 세트와 같은 슬롯 키 객체 (#32) · 수정 보류 (#63) · hard delete (#60). */
@Entity
@Table(name = "cody")
@Getter
@NoArgsConstructor(access = AccessLevel.PROTECTED)
public class Outfit {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Column(name = "cody_id")
    private Integer id;

    @Column(name = "user_id", nullable = false)
    private Integer userId;

    @JdbcTypeCode(SqlTypes.JSON)
    @Column(name = "clothes_list")
    private Map<String, Integer> clothesList;

    /** 세트 유래일 때만. 세트가 지워지면 DB 가 NULL 로 (#76). */
    @Column(name = "closet_outfit_id")
    private Integer closetOutfitId;

    @Column(name = "created_at", nullable = false)
    private LocalDateTime createdAt;

    @Builder
    private Outfit(Integer userId, Map<String, Integer> clothesList, Integer closetOutfitId) {
        this.userId = userId;
        this.clothesList = clothesList;
        this.closetOutfitId = closetOutfitId;
        this.createdAt = LocalDateTime.now();
    }
}
