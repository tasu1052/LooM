package com.ssafy.loom.clothes.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.Map;
import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;

/**
 * 의류 (#24 #81). 크롤러 + Jev 판단 결과를 AI 서버가 직접 저장한다 (S15P31A104-35). BE 는 읽기만.
 *
 * <p>Jev 판단 컬럼은 필드별 JSONB — {@code {choice, confidence, probabilities}} 구조, situation 만 상황별 0~1 점수.
 */
@Entity
@Table(name = "clothes")
@Getter
@NoArgsConstructor(access = AccessLevel.PROTECTED)
public class Clothes {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Column(name = "clothes_id")
    private Integer id;

    /** 크롤러 productId (ms4613216 등). seller 와 함께 UNIQUE */
    @Column(name = "product_id", nullable = false, length = 50)
    private String productId;

    @Column(nullable = false, length = 30)
    private String seller;

    @Column(name = "brand_name", nullable = false, length = 100)
    private String brandName;

    @Column(name = "clothes_name", nullable = false)
    private String name;

    @Column(nullable = false)
    private BigDecimal price;

    /** TOP · BOTTOM · OUTER */
    @Column(name = "main_category", nullable = false)
    private String mainCategory;

    /** MALE · FEMALE · UNISEX */
    @Column(nullable = false, length = 10)
    private String gender;

    @JdbcTypeCode(SqlTypes.CHAR)
    @Column(name = "signature_color", nullable = false, length = 7)
    private String signatureColor;

    @Column(name = "review_count", nullable = false)
    private int reviewCount;

    @Column(name = "review_score")
    private BigDecimal reviewScore;

    @Column(name = "image_url", nullable = false)
    private String imageUrl;

    @Column(name = "purchase_url", nullable = false)
    private String purchaseUrl;

    @JdbcTypeCode(SqlTypes.JSON)
    @Column(nullable = false)
    private Map<String, Object> fit;

    @JdbcTypeCode(SqlTypes.JSON)
    @Column(nullable = false)
    private Map<String, Object> season;

    @JdbcTypeCode(SqlTypes.JSON)
    @Column(nullable = false)
    private Map<String, Object> style;

    @JdbcTypeCode(SqlTypes.JSON)
    @Column(nullable = false)
    private Map<String, Object> situation;

    @JdbcTypeCode(SqlTypes.JSON)
    @Column(nullable = false)
    private Map<String, Object> pattern;

    @JdbcTypeCode(SqlTypes.JSON)
    @Column(nullable = false)
    private Map<String, Object> silhouette;

    @JdbcTypeCode(SqlTypes.JSON)
    @Column(name = "material_texture", nullable = false)
    private Map<String, Object> materialTexture;

    @JdbcTypeCode(SqlTypes.JSON)
    @Column(name = "material_composition")
    private Map<String, Object> materialComposition;

    @JdbcTypeCode(SqlTypes.JSON)
    @Column(name = "thickness_sheerness_stretch")
    private Map<String, Object> thicknessSheernessStretch;

    /** 사진 판정 속성 {type, length, sleeve, logo, neck}. 적재 전 NULL (S15P31A104-126). */
    @JdbcTypeCode(SqlTypes.JSON)
    @Column(name = "visual_attrs")
    private Map<String, Object> visualAttrs;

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
