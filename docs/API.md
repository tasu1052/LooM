# Loom API 명세서
> 관리 방식: GitLab Merge Request
> 문서 위치: `docs/API.md` (정본) · 원출처: 팀 Notion "API 명세서" (10-27 동기화)
> Base URL: `/api`

이 문서는 Loom API 계약의 **Git 정본**입니다. API 계약을 변경할 때는 구현 코드, 테스트, Swagger와 이 문서를 **같은 MR에서** 함께 수정합니다.

이 문서는 **공통 계약과 활성 API 목록**만 담습니다. 상세 명세는 `docs/api/<도메인>.md` 에 도메인별로 둡니다. 작성 형식은 `api/README.md`.

| 문서 | 도메인 | 담당 |
|---|---|---|
| `api/auth.md` | AUTH 인증 (9) | 이영주 |
| `api/user.md` | USER 내 정보·온보딩 (6) | 채원찬 |
| `api/rec.md` | RECOM 추천 (4) | TBD |
| `api/closet.md` | CLOSET 옷장 (5) | 채원찬 |
| `api/outfit.md` | OUTFIT 코디 (4) | 채원찬 |
| `api/color.md` | COLOR 퍼스널 컬러 (2) | 채원찬 |
| `api/tryon.md` | TRYON 가상 착장 (1) | TBD |

---

# 1. 공통 계약

## 1.1 Base URL `/api`

## 1.2 공통 응답 구조 (#52)

성공은 `data` 래핑, 본문 없는 성공은 `204 No Content`.

```json
{ "data": { } }
```

오류는 `error` 객체 + `requestId`. `fields` 는 입력값 오류일 때만.

```json
{
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "입력값을 확인해주세요.",
    "fields": [{ "field": "email", "reason": "이메일 형식 오류" }]
  },
  "requestId": "…"
}
```

- 필드 표기: JSON 은 camelCase, DB 컬럼은 snake_case 매핑
- 시간은 **UTC ISO 8601** 문자열 · ID 는 양의 정수 · 가격은 **KRW 문자열** (소수 정밀도 보존, #61)
- Content-Type `application/json`. 얼굴 사진 업로드(COLOR-01)만 `multipart/form-data`

## 1.3 인증 정책 (#87 #88)

```http
Authorization: Bearer {accessToken}
```

- 서버가 토큰에서 userId 를 결정한다. 요청에서 userId 를 받지 않는다.
- access **30분**, 응답 body 로 주고 FE 는 sessionStorage 에 둔다. refresh **14일**은 `HttpOnly` 쿠키 `loom_refresh` (`Path=/api/auth`) 로만 주고 AUTH-06 이 회전 재발급한다 ([api/auth-session.md](api/auth-session.md)).
- 운영은 FE `loom.ai.kr` ↔ API `api.loom.ai.kr` 교차 출처. 쿠키를 쓰는 AUTH-06 · 07 만 CORS credentials 와 `X-Loom-Client: web` 헤더를 쓴다.
- 공개 API 는 AUTH-01 ~ AUTH-09. 그 외 전부 인증 필수.
- 타인 소유 리소스는 존재를 노출하지 않도록 **404** 처리.
- 실제 토큰·API Key 를 문서 예시에 적지 않는다. Decart 영구 키(`dct_*`)는 서버 환경변수로만.

## 1.4 비동기 작업

COLOR(퍼스널 컬러 진단)만 **접수 → 폴링** 모델. 접수는 `202 Accepted` + `diagnosisId`, COLOR-02 로 상태 조회 (`DiagnosisStatus`). TRYON은 WebSocket 시그널링과 WebRTC 영상 연결을 사용한다 (#80).

## 1.5 목록 조회 공통

- `page` 기본 0 · `size` 기본 20, 최대 100 · 정렬 기본 createdAt DESC, id DESC · 범위 밖은 빈 배열

```json
{ "items": [], "page": 0, "size": 20, "totalElements": 0, "totalPages": 0 }
```

## 1.6 수정·삭제 공통

- PATCH: 누락 필드 유지 · 명시적 `null` 은 nullable 필드만 허용 · 배열은 전체 교체(중복 400)
- soft delete(`users` · `clothes`, #60)된 데이터는 신규 처리에서 제외 · 과거 추천 조회 시 삭제 상품은 `available: false`

## 1.7 변경 관리

Method/URI → Request/Response/ErrorCode 영향 확인 → 이 문서 · `docs/api/<도메인>.md` · Notion · 구현 · 테스트 · Swagger 를 **같은 MR** 에서 수정. DB 변경은 새 Migration.

---

# 2. 도메인

| Domain | 범위 |
|---|---|
| `AUTH` | 이메일 인증 · 회원가입(가입 프로필·이용약관 동의) · 로그인 · 소셜 로그인/첫 가입(카카오 · 구글 · 네이버) · 비밀번호 재설정 · 토큰 재발급 · 로그아웃 |
| `USER` | 내 정보 조회 · 온보딩 저장 · 온보딩 코디 사진 목록 · 부분 수정 · 비밀번호 변경 |
| `RECOM` | 추천 생성 · 결과 조회 · 좋아요/싫어요 (구 REC, #54 #55) |
| `CLOSET` | 옷장 조회 · 단품/세트 추가·삭제 |
| `OUTFIT` | 코디(착장 프리셋) 생성 · 목록 · 상세 · 삭제 |
| `COLOR` | 퍼스널 컬러 진단 접수 · 상태/결과 조회 |
| `TRYON` | Decart 실시간 착장 시그널링 프록시 (#80) |

---

# 3. 활성 API 목록 (31개)

상태: `시작 전` · `진행 중` · `완료` · `보류`.

| ID | API | Method | URI | 인증 | 상태 |
|---|---|---|---|---|---|
| AUTH-01 | 인증 이메일 요청 | `POST` | `/auth/email-verifications` | X | 진행 중 |
| AUTH-02 | 인증 코드 확인 → verificationToken 발급 | `POST` | `/auth/email-verifications/confirm` | X | 진행 중 |
| AUTH-03 | 유저 생성(성별·연령대·`termsAgreed`, #73·#75) | `POST` | `/auth/signup` | X | 진행 중 |
| AUTH-04 | 로그인 | `POST` | `/auth/login` | X | 진행 중 |
| AUTH-05 | 비밀번호 재설정 (verificationToken) | `POST` | `/auth/password-reset` | X | 진행 중 |
| AUTH-06 | 토큰 재발급 (refresh 쿠키 회전, #87) | `POST` | `/auth/refresh` | X | 진행 중 |
| AUTH-07 | 로그아웃 (refresh 쿠키 기준, #87) | `POST` | `/auth/logout` | X | 진행 중 |
| AUTH-08 | 소셜 로그인 · 첫 가입 번호표 (#83~#85) | `POST` | `/auth/oauth/{provider}` | X | 진행 중 |
| AUTH-09 | 소셜 첫 가입 (#74 #85) | `POST` | `/auth/oauth/signup` | X | 진행 중 |
| USER-01 | 내 정보 조회 (온보딩 전에도 가입 성별·연령대 반환, #73) | `GET` | `/users` | O | 진행 중 |
| USER-02 | 온보딩 저장 (전체 교체, 취향은 `lookIds` #91, 가입 성별·연령대는 받지 않음 #73) | `PUT` | `/users/onboarding` | O | 진행 중 |
| USER-03 | 개인정보 부분 수정 (취향은 `lookIds` #94) | `PATCH` | `/users` | O | 진행 중 |
| USER-04 | 비밀번호 변경 | `PUT` | `/users/password` | O | 진행 중 |
| USER-05 | 회원 탈퇴 (개인정보 덮어쓰기, 재가입 가능 #89) | `DELETE` | `/users` | O | 진행 중 |
| USER-06 | 온보딩 코디 사진 목록 (내 성별 · 활성 사진, #91) | `GET` | `/users/onboarding/looks` | O | 진행 중 |
| RECOM-01 | 추천 생성 (단벌·단계별 공용, 동기) | `POST` | `/recommendations` | O | 진행 중 |
| RECOM-02 | 추천 결과 조회 | `GET` | `/recommendations/{recommendationId}` | O | 진행 중 |
| RECOM-03 | 좋아요 등록 (1회, 변경 불가) | `POST` | `/clothes/{clothesId}/like` | O | 진행 중 |
| RECOM-04 | 싫어요 등록 (1회, 변경 불가) | `POST` | `/clothes/{clothesId}/dislike` | O | 진행 중 |
| CLOSET-01 | 옷장 조회 (type=ALL\|SINGLE\|SET, category 필터) | `GET` | `/closet` | O | 진행 중 |
| CLOSET-02 | 단품 추가 (중복 409) | `POST` | `/closet/clothes` | O | 진행 중 |
| CLOSET-03 | 추천 세트 추가 (구성 단품 자동 저장) | `POST` | `/closet/outfits` | O | 진행 중 |
| CLOSET-04 | 옷장 단품 삭제 (연쇄 없음) | `DELETE` | `/closet/clothes/{closetClothesId}` | O | 진행 중 |
| CLOSET-05 | 옷장 세트 삭제 (연쇄 없음) | `DELETE` | `/closet/outfits/{closetOutfitId}` | O | 진행 중 |
| OUTFIT-01 | 코디 생성 (옷장 단벌 조합 또는 세트 유래) | `POST` | `/outfits` | O | 진행 중 |
| OUTFIT-02 | 코디 목록 | `GET` | `/outfits` | O | 진행 중 |
| OUTFIT-03 | 코디 상세 | `GET` | `/outfits/{outfitId}` | O | 진행 중 |
| OUTFIT-05 | 코디 삭제 (hard, 연쇄 없음) | `DELETE` | `/outfits/{outfitId}` | O | 진행 중 |
| COLOR-01 | 진단 접수 (사진 업로드, 202) | `POST` | `/personal-color/diagnoses` | O | 진행 중 |
| COLOR-02 | 진단 상태/결과 조회 (폴링) | `GET` | `/personal-color/diagnoses/{diagnosisId}` | O | 진행 중 |
| TRYON-01 | 착장 시그널링 프록시, 인증 후 30초 종료 (#80) | `WS` | `/try-on/signal` | O | 진행 중 |

### 제거·보류 (구 목록 대비)

| 구 ID | 사유 |
|---|---|
| REC-03/04 피드백 PUT·DELETE | RECOM-03/04 POST 1회 등록으로 대체, 변경·취소 불가 (#54) |
| OUTFIT-04 코디 수정 | 명세에서 빠짐 → 보류, 코디는 삭제 후 재생성 (#63) |
| COLOR-03 퍼컬 프로필 저장 | USER-02/03 의 `personalColor` 로 통합 (#57) |
| TRYON-02~04 세션 상태·교체·종료 | 별도 HTTP 세션 API 없음. 시그널링 프록시 연결 종료로 처리 (#80) |

---

# 4. Enum (전 도메인 공통)

새 값이 필요하면 **여기에 먼저 추가**하고 사용자에게 알린다.

| Enum | 값 | 비고 |
|---|---|---|
| `Category` | `TOP` `BOTTOM` `OUTER` `SHOES` `HAT` | RECOM-01 요청의 category 는 `ALL` 추가 허용. DB `main_category` 는 TOP·BOTTOM 만 |
| `StyleKey` | `CASUAL_BASIC` `MINIMAL_MODERN` `CLASSIC_FORMAL` `STREET_HIPHOP` `AMEKAJI_WORKWEAR` `GORPCORE_OUTDOOR` `SPORTY_ATHLEISURE` `PREPPY_COLLEGIATE` `ROMANTIC_FEMININE` `OTHER` | 취향 벡터 · 의류 스타일 확률의 **키** (#92). 요청 타입이 아니라 응답 `styles` 객체의 키 10개이며 `OTHER` 를 뺄 수 없다. 구 `Style` enum 은 삭제 |
| `Situation` | `DAILY` `WORK` `FORMAL` `DATE` `EXERCISE` `TRAVEL` | 다중 선택 · 추천 조건 |
| `AgeGroup` | `UNDER_20` `EARLY_TWENTIES` `LATE_TWENTIES` `THIRTIES_PLUS` | 10대 · 20대 초반 · 20대 후반 · 30대 이상, 4구간 (#68) |
| `Gender` | `MALE` `FEMALE` | |
| `Fit` | `SLIM` `STANDARD` `OVER` | 사용자 선호 핏(personalFit) · 의류 fit 공용 (#51) |
| `Season` | `SPRING_AUTUMN` `SUMMER` `WINTER` | 의류 시즌 |
| `PersonalColor` | `SPRING_LIGHT` `SPRING_WARM` `SPRING_BRIGHT` `SUMMER_LIGHT` `SUMMER_COOL` `SUMMER_SOFT` `AUTUMN_SOFT` `AUTUMN_WARM` `AUTUMN_DEEP` `WINTER_DEEP` `WINTER_COOL` `WINTER_BRIGHT` | 12톤 (#37 #58). 한글명·팔레트는 `personal_color`·`personal_color_palette` 시드 |
| `Feedback` | `LIKE` `DISLIKE` | RECOM-03/04 |
| `ClosetType` | `ALL` `SINGLE` `SET` | CLOSET-01 `type` 쿼리 · 응답 `items[].type` 은 SINGLE·SET 만 |
| `DiagnosisStatus` | `PENDING` `PROCESSING` `COMPLETED` `FAILED` | COLOR (#56) |
| `VerificationPurpose` | `SIGNUP` `PASSWORD_RESET` | AUTH-01/02 |
| `AuthProvider` | `EMAIL` `KAKAO` `GOOGLE` `NAVER` | `users.provider` (#84). AUTH-08 경로는 소문자 `kakao` · `google` · `naver` |
| `OAuthLoginStatus` | `LOGIN` `SIGNUP_REQUIRED` | AUTH-08 응답 `status` |
| `Role` | `ADMIN` `USER` | users.role |
| `ClothesGender` | `MALE` `FEMALE` `UNISEX` | `clothes.gender` (#81) |

---

# 5. ErrorCode

공통 오류. 도메인 전용 코드(409 등)는 각 상세 명세에 적고 여기에도 추가한다.

| HTTP | Code | 의미 |
|---|---|---|
| `400` | `VALIDATION_ERROR` | 입력값 오류 (`error.fields` 에 필드·사유) |
| `400` | `VERIFICATION_FAILED` | 인증 코드 불일치 · 만료 · 5회 초과, verificationToken 무효 · 재사용 (AUTH-02/03/05) |
| `400` | `OAUTH_CODE_INVALID` | 소셜 제공자 code 만료 · 재사용 · 위조 (AUTH-08) |
| `400` | `OAUTH_EMAIL_REQUIRED` | 소셜 제공자 이메일 미동의 · 미인증 (AUTH-08) |
| `400` | `OAUTH_SIGNUP_TOKEN_INVALID` | signupToken 없음 · 만료 · 재사용 (AUTH-09) |
| `401` | `UNAUTHORIZED` | 토큰 없음·만료·위조, 로그인 실패, refresh 무효 (AUTH-06) |
| `403` | `ONBOARDING_REQUIRED` | 온보딩 미완료 — 추천 등 핵심 기능 차단 (#22) |
| `404` | `RESOURCE_NOT_FOUND` | 리소스 없음 · **타인 소유 리소스 포함** (존재 비노출) |
| `409` | `EMAIL_ALREADY_EXISTS` | 이미 가입된 이메일 (AUTH-01 SIGNUP · AUTH-03), 다른 방식으로 가입된 이메일 (AUTH-08/09) |
| `409` | `SOCIAL_ACCOUNT` | 소셜 회원의 비밀번호 재설정 · 변경 (AUTH-01 PASSWORD_RESET · AUTH-05 · USER-04, #86) |
| `409` | `ALREADY_SAVED` | 옷장 중복 저장 (CLOSET-02/03) |
| `409` | `FEEDBACK_ALREADY_EXISTS` | 피드백 중복 등록 (RECOM-03/04) |
| `429` | `RATE_LIMITED` | 재전송 제한 등 (AUTH-01 60초) |
| `500` | `INTERNAL_ERROR` | 서버 오류 |
| `503` | `AI_SERVICE_UNAVAILABLE` | AI 서버 실패 (COLOR · RECOM) |
| `503` | `TRYON_PROVIDER_UNAVAILABLE` | 착장 제공자 오류 코드 (WebSocket 오류는 연결 종료로 처리) |
| `503` | `OAUTH_PROVIDER_UNAVAILABLE` | 소셜 제공자 장애 · 타임아웃 (AUTH-08) |

실제 ErrorCode enum 과 항상 일치. 409 도메인 코드 명칭은 상세 명세 작성 시 확정.

---

# 6. 문서 작성 완료 체크리스트

- [ ] Method / URI 가 실제 Controller 와 일치
- [ ] 인증 필요 여부 확인
- [ ] Request / Response 필드와 DTO 일치
- [ ] Enum · ErrorCode 가 이 문서와 일치
- [ ] 외부 API(메일 · AI · Decart) 실패 정책 작성
- [ ] 프론트 처리 작성
- [ ] Swagger 확인
- [ ] 3장 목록 · Notion 최신화
