-- 의류 스키마를 크롤러 + Jev 판단 결과 기준으로 재정의 (S15P31A104-35, #81).
-- 저장은 AI 서버가 직접 한다. clothes 는 아직 비어 있어 NOT NULL 추가 · 타입 변경이 가능하다.

-- Jev 판단은 필드별 JSONB 컬럼으로 — 태깅 테이블 폐기 (#49 변경)
DROP TABLE clothes_personal_colors;
DROP TABLE clothes_situations;
DROP TABLE clothes_styles;

ALTER TABLE clothes
    DROP COLUMN sub_category,
    DROP COLUMN color,
    DROP CONSTRAINT clothes_main_category_check,
    ADD CONSTRAINT clothes_main_category_check CHECK (main_category IN ('TOP', 'BOTTOM', 'OUTER')),
    ALTER COLUMN season TYPE JSONB USING NULL::jsonb,
    ALTER COLUMN fit    TYPE JSONB USING NULL::jsonb,
    ALTER COLUMN fit    SET NOT NULL,
    ADD COLUMN product_id   VARCHAR(50)  NOT NULL,
    ADD COLUMN seller       VARCHAR(30)  NOT NULL,
    ADD COLUMN brand_name   VARCHAR(100) NOT NULL,
    ADD COLUMN gender       VARCHAR(10)  NOT NULL CHECK (gender IN ('MALE', 'FEMALE', 'UNISEX')),
    ADD COLUMN review_count INT          NOT NULL DEFAULT 0,
    ADD COLUMN review_score DECIMAL(2, 1),
    ADD COLUMN style                       JSONB NOT NULL,
    ADD COLUMN situation                   JSONB NOT NULL,
    ADD COLUMN pattern                     JSONB NOT NULL,
    ADD COLUMN silhouette                  JSONB NOT NULL,
    ADD COLUMN material_texture            JSONB NOT NULL,
    ADD COLUMN material_composition        JSONB,
    ADD COLUMN thickness_sheerness_stretch JSONB,
    ADD CONSTRAINT clothes_seller_product_id_key UNIQUE (seller, product_id);

COMMENT ON COLUMN clothes.product_id IS '크롤러 productId (ms4613216 등). seller 와 함께 재적재 upsert 키';
COMMENT ON COLUMN clothes.seller IS '무신사 · 지그재그 · EQL · 자라 · 29cm. 몰 추가 가능해 CHECK 없음';
COMMENT ON COLUMN clothes.signature_color IS 'Jev colorHex #RRGGBB. 퍼컬 매칭은 이 값으로 AI 가 계산';
COMMENT ON COLUMN clothes.fit IS 'Jev 판단 {choice: SLIM|STANDARD|OVER, confidence, probabilities}';
COMMENT ON COLUMN clothes.season IS 'Jev 판단 {choice: SPRING_AUTUMN|SUMMER|WINTER, confidence, probabilities}';
COMMENT ON COLUMN clothes.style IS 'Jev 판단 {choice: Style enum, confidence, probabilities}';
COMMENT ON COLUMN clothes.situation IS 'Situation enum 6개별 0~1 점수 {DAILY: 0.9, WORK: 0.77, ...}';
COMMENT ON COLUMN clothes.pattern IS 'Jev 판단 {choice: SOLID|STRIPE|CHECK|PRINT|OTHER, ...}';
COMMENT ON COLUMN clothes.silhouette IS 'Jev 판단. 상의 BOXY|CROP|STANDARD|LOOSE, 하의 STRAIGHT|WIDE|SLIM|TAPERED';
COMMENT ON COLUMN clothes.material_texture IS 'Jev 판단 {choice: KNIT|WOVEN|DENIM|JERSEY|LEATHER|OTHER, ...}';
