-- 사진에서 본 의류 속성 (S15P31A104-126). 값은 AI/데이터 쪽이 외부 upsert 로 채운다 (S15P31A104-127, #81).
-- dev 프로필은 Flyway 를 적용하지 않으므로, 머지 직전에 RDS 에 같은 ALTER 를 먼저 적용한다 (IF NOT EXISTS 라 다시 실행해도 안전).
ALTER TABLE clothes ADD COLUMN IF NOT EXISTS visual_attrs JSONB;

COMMENT ON COLUMN clothes.visual_attrs IS '사진 판정 속성 {type, length, sleeve, logo, neck}. type: top|bottom|outerwear|dress|accessory (main_category 와 다를 수 있음), length: regular|full|crop|shorts|skirt|mid, sleeve: long|short|sleeveless|null(하의), logo: none|small|large, neck: crew|collar|turtle|hood|v_neck…|null(하의). 적재 전 NULL';
