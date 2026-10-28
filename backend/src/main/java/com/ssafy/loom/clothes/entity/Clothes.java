package com.ssafy.loom.clothes.entity;

import com.ssafy.loom.global.type.Enums.Fit;
import com.ssafy.loom.global.type.Enums.Season;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.math.BigDecimal;
import java.time.LocalDateTime;
import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;

/** 의류 (#24). 태깅 테이블·적재는 S15P31A104-35. */
@Entity
@Table(name = "clothes")
@Getter
@NoArgsConstructor(access = AccessLevel.PROTECTED)
public class Clothes {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Column(name = "clothes_id")
    private Integer id;

    @Column(name = "clothes_name", nullable = false)
    private String name;

    @Column(nullable = false)
    private BigDecimal price;

    @Column(name = "main_category", nullable = false)
    private String mainCategory;

    @Column(name = "sub_category", nullable = false)
    private String subCategory;

    @JdbcTypeCode(SqlTypes.CHAR)
    @Column(name = "signature_color", nullable = false, length = 7)
    private String signatureColor;

    @Enumerated(EnumType.STRING)
    private Fit fit;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false)
    private Season season;

    @Column(name = "image_url", nullable = false)
    private String imageUrl;

    @Column(name = "purchase_url", nullable = false)
    private String purchaseUrl;

    private String color;

    @Column(name = "created_at", nullable = false)
    private LocalDateTime createdAt;

    @Column(name = "updated_at", nullable = false)
    private LocalDateTime updatedAt;

    @Column(name = "deleted_at")
    private LocalDateTime deletedAt;

    public boolean isAvailable() {
        return deletedAt == null;
    }
}
