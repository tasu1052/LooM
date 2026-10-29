# ERD

Jira S15P31A104-14 "ERD 설계" **확정본** (ERDCloud, 10-27 반영). 테이블 17개.
ERDCloud 가 복합 UNIQUE 를 지원하지 않아 UNIQUE 제약은 비고에 적는다. 구현 시 Migration 에 반드시 포함.

## 회원 · 인증

| 테이블 | 컬럼 | 비고 |
|---|---|---|
| `users` | user_id PK · email VARCHAR(254) · password_hash · username VARCHAR(50) · role ENUM(ADMIN,USER) · email_verified_at · onboarding_completed_at · created_at · updated_at · deleted_at | UNIQUE(email) · username 은 닉네임, 중복 허용 (#14) · soft delete (#11) |
| `user_information` | user_id PK=FK · gender · age_group · height_cm DECIMAL(5,2) · weight_kg DECIMAL(5,2) · personal_color_id FK NULL · personal_fit · updated_at | gender·age_group은 이메일·소셜 가입 때 저장 (#73·#74). 나머지는 온보딩 입력(USER-02)이며 완료 전 NULL. personal_fit은 **선호 핏** (#51). 스키마·Migration 반영 필요 |
| `user_styles` | user_style_id PK · user_id FK · style ENUM(`Style`) | 선호 스타일 **다중 선택** (#49). 점수 아님 |
| `user_situations` | user_situation_id PK · user_id FK · situation ENUM(`Situation`) | 자주 입는 상황 다중 선택 (#49) |
| `email_verifications` | verification_id PK · email · purpose ENUM(SIGNUP,PASSWORD_RESET) · secret_hash · attempt_count · expires_at · verified_at · consumed_at · created_at | AUTH-01/02/05. 코드는 HMAC/해시만, 평문 금지 |

## 의류

| 테이블 | 컬럼 | 비고 |
|---|---|---|
| `clothes` | clothes_id PK · clothes_name VARCHAR(200) · price DECIMAL(12,2) · main_category ENUM(TOP,BOTTOM) · sub_category VARCHAR(20) · signature_color CHAR(7) · fit ENUM(SLIM,STANDARD,OVER) NULL · season ENUM(SPRING_AUTUMN,SUMMER,WINTER) · image_url · purchase_url · color VARCHAR(50) · created_at · updated_at · deleted_at | 무신사 크롤링 (#24) · 가격 DECIMAL (#61) · signature_color `#RRGGBB` · color 는 색상명 |
| `clothes_styles` | clothes_style_id PK · clothes_id FK · style ENUM(`Style`) | 의류 스타일 태깅 (#49) |
| `clothes_situations` | clothes_situation_id PK · clothes_id FK · situation ENUM(`Situation`) | 의류 상황 태깅 |
| `clothes_personal_colors` | clothes_personal_color_id PK · clothes_id FK · personal_color_id FK | 어울리는 퍼컬 매핑. UNIQUE(clothes_id, personal_color_id) |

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
| `cody` | cody_id PK · user_id FK · clothes_list JSON · closet_outfit_id FK · created_at | 코디(착장 프리셋, OUTFIT). clothes_list 는 카테고리 키 객체 `{"top":101,"bottom":102,"outer":103}` — top·bottom 필수, outer·shoes·hat 선택 (#32) |

## 관계 (요약)

```
users 1─1 user_information N─1 personal_color 1─N personal_color_palette
users 1─N user_styles · user_situations · personal_color_diagnoses · recommendations · recommendation_feedback
clothes 1─N clothes_styles · clothes_situations · clothes_personal_colors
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
- `cody.closet_outfit_id` — ERDCloud 는 NOT NULL, API 명세는 세트 유래 아니면 NULL. **NULL 허용이 맞는지 완전판 확인**
- `clothesGender`(MALE·FEMALE·UNISEX) 가 명세 Enum 에 있으나 `clothes` 에 컬럼 없음 — 추가 여부
- refresh token 저장소 없음 — AUTH-06/07 도입 시 테이블 확장 필요 (#53)
- 비동기 진단: 임시 사진 저장 위치 · 큐 · 유실 복구 · 타임아웃 확정 필요
