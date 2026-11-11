# ERD

Jira S15P31A104-14 "ERD 설계" **확정본** (ERDCloud, 10-27 반영). 테이블 12개 — 의류 태깅 3개는 V5 (#81), `user_styles` · `user_situations` 는 V7 (#82) 에서 폐기.
ERDCloud 가 복합 UNIQUE 를 지원하지 않아 UNIQUE 제약은 비고에 적는다. 구현 시 Migration 에 반드시 포함.

## 회원 · 인증

| 테이블 | 컬럼 | 비고 |
|---|---|---|
| `users` | user_id PK · email VARCHAR(254) · password_hash NULL · provider ENUM(EMAIL,KAKAO,GOOGLE,NAVER) DEFAULT EMAIL · provider_user_id NULL · username VARCHAR(50) · role ENUM(ADMIN,USER) · email_verified_at · onboarding_completed_at · created_at · updated_at · deleted_at | UNIQUE(email) · UNIQUE(provider, provider_user_id) · CHECK 이메일 회원은 password_hash 있음 · provider_user_id 없음, 소셜 회원은 반대 (#84 #86, V8) · username 은 닉네임, 중복 허용 (#14) · soft delete (#11) |
| `user_information` | user_id PK=FK · gender · age_group · height_cm DECIMAL(5,2) · weight_kg DECIMAL(5,2) · personal_color_id FK NULL · personal_fit · style JSONB NULL(10키 취향 벡터, #92) · onboarding_look_ids JSONB NULL · updated_at | gender·age_group은 이메일·소셜 가입 때 저장 (#73·#74). 나머지는 온보딩 입력(USER-02)이며 완료 전 NULL. personal_fit은 **선호 핏** (#51). style 은 고른 코디 사진으로 계산한 10키 취향 벡터 `{"CASUAL_BASIC": 0.18, ...}` (합 1, #92), onboarding_look_ids 는 고른 사진 id (#91) |
| `email_verifications` | verification_id PK · email · purpose ENUM(SIGNUP,PASSWORD_RESET) · secret_hash · attempt_count · expires_at · verified_at · consumed_at · created_at | AUTH-01/02/05. 코드는 HMAC/해시만, 평문 금지 |

## 의류

| 테이블 | 컬럼 | 비고 |
|---|---|---|
| `clothes` | clothes_id PK · product_id VARCHAR(50) · seller VARCHAR(30) · brand_name VARCHAR(100) · clothes_name VARCHAR(200) · price DECIMAL(12,2) · main_category ENUM(TOP,BOTTOM,OUTER) · gender ENUM(MALE,FEMALE,UNISEX) · signature_color CHAR(7) · review_count INT · review_score DECIMAL(2,1) · image_url · purchase_url · fit JSONB · season JSONB · style JSONB · situation JSONB · pattern JSONB · silhouette JSONB · material_texture JSONB · material_composition JSONB NULL · thickness_sheerness_stretch JSONB NULL · visual_attrs JSONB NULL · created_at · updated_at · deleted_at | 크롤러 + Jev 판단 결과를 AI 서버가 직접 저장 (#24 #81). UNIQUE(seller, product_id) · seller 는 무신사 · 지그재그 · EQL · 자라 · 29cm (CHECK 없음) · signature_color `#RRGGBB` 로 퍼컬 매칭 · Jev 컬럼은 `{choice, confidence, probabilities}`, situation 만 상황별 0~1 점수. Migration V5 · `visual_attrs` 는 사진 판정 속성 5개 (아래), 적재 전 NULL, Migration V11 |

### clothes.visual_attrs (V11)

사진에서 본 실제 속성. 값은 AI/데이터 쪽이 외부 upsert (S15P31A104-127). `pattern` · `signature_color` 와 겹치는 `pattern` · `color` · `second` 는 넣지 않는다. 형태: `{"type":"top","length":"regular","sleeve":"long","logo":"large","neck":"crew"}`

| 키 | 값 | 비고 |
|---|---|---|
| `type` | `top` `bottom` `outerwear` `dress` `accessory` | 사진에서 본 실제 종류. `main_category` 와 다를 수 있음 |
| `length` | `regular` `full` `crop` `shorts` `skirt` `mid` | 반바지 필터 |
| `sleeve` | `long` `short` `sleeveless` `null` | 하의는 `null`. 반팔 · 민소매 필터 |
| `logo` | `none` `small` `large` | 속성 취향 |
| `neck` | `crew` `collar` `turtle` `hood` `v_neck` … `null` | 하의는 `null` |

`type` → 추천 후보 매핑 (사진 종류 불일치 필터): `top`→`TOP`, `bottom`→`BOTTOM`, `outerwear`→`OUTER`. `dress` · `accessory` 는 후보에서 제외. `type` 이 `main_category` 와 다르면 그 옷은 후보에서 제외.

## 퍼스널 컬러

| 테이블 | 컬럼 | 비고 |
|---|---|---|
| `personal_color` | personal_color_id PK · code VARCHAR(30) · season ENUM(SPRING,SUMMER,AUTUMN,WINTER) · name_ko · description | 12톤 시드 (#37 #58). UNIQUE(code). code 는 `SPRING_LIGHT` 등 [API.md 4장](../API.md) |
| `personal_color_palette` | palette_id PK · personal_color_id FK · color_name · hex_code CHAR(7) · sort_order | 톤별 메인색 1~8, DB 시드 (#58). UNIQUE(personal_color_id, sort_order) |
| `personal_color_diagnoses` | diagnosis_id PK · user_id FK · status ENUM(PENDING,PROCESSING,COMPLETED,FAILED) · personal_color_id FK NULL · confidence DECIMAL(5,4) · model_version · failure_code · failure_reason · created_at · completed_at | 진단 **이력 보관** (#56). 사진은 미보관 (#39). failure_code 예: FACE_NOT_FOUND, MULTIPLE_FACES |

## 추천

| 테이블 | 컬럼 | 비고 |
|---|---|---|
| `recommendations` | recommendation_id PK · user_id FK · context_snapshot JSON · model_version · created_at | RECOM-01 요청 1회 = 1행. 조건 · 적용 프로필 · 결과 전부 snapshot 에 (#55). 별도 결과 테이블 없음 |
| `recommendation_feedback` | recommendation_feedback_id PK · user_id FK · clothes_id FK · feedback ENUM(LIKE,DISLIKE) · created_at · updated_at | UNIQUE(user_id, clothes_id) · 1회 등록, 변경·취소 불가 (#54) |

## 옷장 · 코디

| 테이블 | 컬럼 | 비고 |
|---|---|---|
| `closet_clothes` | closet_clothes_id PK · user_id FK · clothes_id FK · created_at | 단벌. UNIQUE(user_id, clothes_id) — 중복 저장 409 |
| `closet_outfits` | closet_outfit_id PK · user_id FK · clothes_list JSON · created_at | 세트(추천 결과 묶음, CLOSET-03). 수정 불가 (#31) |
| `cody` | cody_id PK · user_id FK · clothes_list JSON · closet_outfit_id FK NULL (ON DELETE SET NULL, #76) · created_at | 코디(착장 프리셋, OUTFIT). clothes_list 는 카테고리 키 객체 `{"top":101,"bottom":102,"outer":103}` — 슬롯 `top` `bottom` `outer` 중 1개 이상 (#100, 신발 · 모자 없음 #103) |

## 관계 (요약)

```
users 1─1 user_information N─1 personal_color 1─N personal_color_palette
users 1─N personal_color_diagnoses · recommendations · recommendation_feedback
users 1─N closet_clothes N─1 clothes
users 1─N closet_outfits 1─N cody (출처, 선택적)
```

코디·세트의 `clothes_list` 는 FK 없는 JSON ID 참조 — 단벌·세트·코디 삭제는 서로 **완전 독립**, 연쇄 없음 (#60).

## 규칙

- soft delete 는 `users` · `clothes` 만 (`deleted_at`). 옷장·코디·피드백은 hard delete (#60)
- soft delete 된 의류는 신규 추천·저장에서 제외, 과거 추천 조회에선 `available: false`
- API 응답 시각은 UTC ISO 8601 (#52). DB 는 DATETIME — 타임존 처리 구현 시 명시
- ID 생성 전략(AUTO_INCREMENT · BIGINT 여부) · FK ON DELETE · updated_at 자동 갱신 정책은 Migration 작성 때 명시

## 열린 질문

- 이용약관 동의 이력의 저장 위치·버전·동의 시각 등 컬럼 설계 TBD (#73). 위 테이블 목록에는 아직 추가하지 않았다.
- 소셜 제공자 계정 식별자·사용자 연결 관계와 계정 연결 정책에 따른 스키마 확장 TBD (#74).
- refresh token 저장소 없음 — AUTH-06/07 도입 시 테이블 확장 필요 (#53)
- 비동기 진단: 임시 사진 저장 위치 · 큐 · 유실 복구 · 타임아웃 확정 필요
