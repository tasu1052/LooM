package com.ssafy.loom.closet.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.time.LocalDateTime;
import lombok.AccessLevel;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;

/** 옷장 단품. UNIQUE(user_id, clothes_id) · hard delete (#60). */
@Entity
@Table(name = "closet_clothes")
@Getter
@NoArgsConstructor(access = AccessLevel.PROTECTED)
public class ClosetClothes {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Column(name = "closet_clothes_id")
    private Integer id;

    @Column(name = "user_id", nullable = false)
    private Integer userId;

    @Column(name = "clothes_id", nullable = false)
    private Integer clothesId;

    @Column(name = "created_at", nullable = false)
    private LocalDateTime createdAt;

    @Builder
    private ClosetClothes(Integer userId, Integer clothesId) {
        this.userId = userId;
        this.clothesId = clothesId;
        this.createdAt = LocalDateTime.now();
    }
}
