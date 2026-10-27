# Loom API 명세서

> 관리 방식: GitLab Merge Request
> 문서 위치: `docs/API.md` (정본)
> Base URL: `/api/v1`

이 문서는 Loom API 계약의 **Git 정본**입니다. API 계약을 변경할 때는 구현 코드, 테스트, Swagger와 이 문서를 **같은 MR에서** 함께 수정합니다.

이 문서는 **공통 계약과 활성 API 목록**만 담습니다. 상세 명세는 `docs/api/<도메인>.md` 에 도메인별로 둡니다. 작성 형식은 `api/README.md`.

| 문서 | 도메인 | 담당 |
|---|---|---|
| `api/auth.md` | AUTH 인증 (7) | TBD |
| `api/user.md` | USER 내 정보·온보딩 (4) | TBD |
| `api/rec.md` | REC 추천 (4) | TBD |
| `api/closet.md` | CLOSET 옷장 (5) | TBD |
| `api/outfit.md` | OUTFIT 코디 조합 (5) | TBD |
| `api/color.md` | COLOR 퍼스널 컬러 (3) | TBD |
| `api/tryon.md` | TRYON 가상 착장 (4) | TBD |

---

# 1. 공통 계약

## 1.1 Base URL `/api/v1`

## 1.2 공통 응답 구조

```json
{
  "success": true,
  "code": "DOMAIN_ACTION_SUCCESS",
  "message": "처리 결과 메시지",
  "data": {},
  "timestamp": "2026-10-26T15:30:00+09:00"
}
```

`code` 는 `<DOMAIN>_<ACTION>_SUCCESS` 또는 ErrorCode · `data` 없으면 `null` · `timestamp` 는 `Asia/Seoul` ISO-8601 · **오류 응답도 동일한 구조**

## 1.3 인증 정책

```http
Authorization: Bearer {accessToken}
```

- 헤더 토큰 방식. access **30분** · refresh **14일**, 둘 다 응답 **body** ([DECISIONS #3](DECISIONS.md)). AUTH-06 으로 재발급, AUTH-07 로 refresh 무효화.
- 공개 API(아래 표)를 제외한 모든 API는 인증 필수.
- 실제 토큰·API Key를 문서 예시에 적지 않는다. `{accessToken}` 같은 변수명만.

### 공개 API

| API | Method | URI |
|---|---|---|
| AUTH-01 인증 이메일 요청 | `POST` | TBD |
| AUTH-02 인증 코드 확인 | `POST` | TBD |
| AUTH-03 회원가입 | `POST` | TBD |
| AUTH-04 로그인 | `POST` | TBD |
| AUTH-05 비밀번호 재설정 | `POST` | TBD |
| AUTH-06 토큰 재발급 | `POST` | TBD |

## 1.4 날짜 · 파일

- 날짜 `2026-10-26`, 시각 `2026-10-26T15:30:00+09:00`
- 이미지 업로드(COLOR-01 얼굴 사진)는 `multipart/form-data`. 허용 포맷·최대 용량 **TBD**.
- 응답의 이미지는 URL 문자열. 저장소 **GCS** (#10). 의류 이미지는 크롤링 원본 URL 또는 GCS 사본 **TBD**.

## 1.5 비동기 작업

COLOR(퍼스널 컬러 진단)는 AI 호출이 길어 **접수 → 상태 조회** 모델을 쓴다. TRYON 은 WebRTC 실시간 영상이라 이 모델이 아니다 (#34) — 세션 생성 후 시그널링, 상세는 `api/tryon.md`.

```json
{ "jobId": "…", "status": "PENDING | RUNNING | DONE | FAILED", "result": null }
```

- 접수 API는 `202 Accepted` + `jobId`
- 상태 조회 API는 `DONE` 일 때만 `result` 채움
- 폴링 간격 **TBD** (초안 2초)

## 1.6 페이지네이션 (`page=0&size=20`)

```json
{ "content": [], "page": 0, "size": 20, "totalElements": 0, "totalPages": 0 }
```

## 1.7 변경 관리

Method/URI → Request/Response/ErrorCode 영향 확인 → 이 문서 · `docs/api/<도메인>.md` · 구현 · 테스트 · Swagger 를 **같은 MR** 에서 수정. DB 변경은 새 Migration.

---

# 2. 도메인

| Domain | 범위 |
|---|---|
| `AUTH` | 이메일 인증 · 회원가입 · 로그인 · 토큰 · 비밀번호 재설정 |
| `USER` | 내 정보 · 온보딩 · 프로필 · 비밀번호 변경 · 탈퇴 |
| `REC` | 단계별 단품 추천 생성 · 결과 조회 · 피드백 (#26) |
| `CLOSET` | 옷장 조회 · 단품/세트 추가·삭제 |
| `OUTFIT` | 내 코디 조합 CRUD |
| `COLOR` | 퍼스널 컬러 진단 접수 · 상태/결과 · 프로필 저장 |
| `TRYON` | 가상 착장 세션 (데카르트 Lucy VTON, 웹캠 WebRTC) |

---

# 3. 활성 API 목록 (33개)

상태: `시작 전` · `진행 중` · `완료` · `보류`. Method 는 초안. URI·Method 는 상세 명세 작성 시 채우고 여기와 `docs/api/` 를 동시에 맞춘다.

| ID | API | Method | URI | 상태 |
|---|---|---|---|---|
| AUTH-01 | 인증 이메일 요청 | `POST` | TBD | 시작 전 |
| AUTH-02 | 인증 코드 확인 | `POST` | TBD | 시작 전 |
| AUTH-03 | 유저 생성(회원가입) | `POST` | TBD | 시작 전 |
| AUTH-04 | 로그인 | `POST` | TBD | 시작 전 |
| AUTH-05 | 비밀번호 재설정 | `POST` | TBD | 시작 전 |
| AUTH-06 | 토큰 재발급 | `POST` | TBD | 시작 전 |
| AUTH-07 | 로그아웃 | `POST` | TBD | 시작 전 |
| USER-01 | 내 정보 조회 | `GET` | TBD | 시작 전 |
| USER-02 | 온보딩 저장 | `POST` | TBD | 시작 전 |
| USER-03 | 프로필 변경 | `PATCH` | TBD | 시작 전 |
| USER-04 | 비밀번호 변경 | `PATCH` | TBD | 시작 전 |
| USER-05 | 회원 탈퇴 (soft) | `DELETE` | TBD | 시작 전 |
| REC-01 | 단계별 추천 생성 (카테고리 + 이미 고른 단품 + 상황 태그) → 후보 8개 | `POST` | TBD | 시작 전 |
| REC-02 | 추천 결과 조회 | `GET` | TBD | 시작 전 |
| REC-03 | 피드백 등록/변경 | `PUT` | TBD | 시작 전 |
| REC-04 | 피드백 취소 | `DELETE` | TBD | 시작 전 |
| CLOSET-01 | 옷장 조회 | `GET` | TBD | 시작 전 |
| CLOSET-02 | 단품 추가 | `POST` | TBD | 시작 전 |
| CLOSET-03 | 세트 추가 (단계별 추천 결과 묶음, 구성 단품도 함께) | `POST` | TBD | 시작 전 |
| CLOSET-04 | 옷장 단품 삭제 | `DELETE` | TBD | 시작 전 |
| CLOSET-05 | 옷장 세트 삭제 | `DELETE` | TBD | 시작 전 |
| OUTFIT-01 | 내 코디 조합 생성 | `POST` | TBD | 시작 전 |
| OUTFIT-02 | 내 코디 목록 | `GET` | TBD | 시작 전 |
| OUTFIT-03 | 내 코디 상세 | `GET` | TBD | 시작 전 |
| OUTFIT-04 | 코디 수정 | `PUT` | TBD | 시작 전 |
| OUTFIT-05 | 코디 삭제 | `DELETE` | TBD | 시작 전 |
| COLOR-01 | 진단 접수(사진 업로드) | `POST` | TBD | 시작 전 |
| COLOR-02 | 진단 상태/결과 조회 | `GET` | TBD | 시작 전 |
| COLOR-03 | 퍼컬 프로필 저장 | `PUT` | TBD | 시작 전 |
| TRYON-01 | 착장 세션 생성 (코디 ID, WebRTC 시그널링 정보 반환) | `POST` | TBD | 시작 전 |
| TRYON-02 | 세션 상태 조회 | `GET` | TBD | 시작 전 |
| TRYON-03 | 착장 대상 교체 | `PATCH` | TBD | 시작 전 |
| TRYON-04 | 세션 종료 | `DELETE` | TBD | 시작 전 |

---

# 4. Enum (전 도메인 공통)

새 값이 필요하면 **여기에 먼저 추가**하고 사용자에게 알린다.

| Enum | 값 | 비고 |
|---|---|---|
| `ItemCategory` | `TOP` `BOTTOM` `OUTER` `SHOES` `HAT` | 기본 TOP·BOTTOM, 1차 OUTER, 2차 SHOES·HAT (#27). 단계별 추천 순서도 이 순 |
| `Style` | `FORMAL_CLASSIC` `CASUAL_DAILY` `STREET_HIPHOP` `AMEKAJI_GORPCORE` | 온보딩 점수 키 (#20·#21) |
| `Situation` | `DAILY` `WORK` `FORMAL` `DATE` `EXERCISE` `TRAVEL` | 온보딩 점수 키 · 추천 태그 (#28) |
| `AgeGroup` | `TEENS` `TWENTIES` `THIRTIES` `FORTIES` `FIFTIES` `SIXTIES_PLUS` | 10대 ~ 60대 이상 |
| `Gender` | `MALE` `FEMALE` | #43 |
| `FitPreference` | `SLIM` `REGULAR` `OVER` | 선호 핏 (#43 → #48). 체형 아님 |
| `PersonalColor` | `SPRING_BRIGHT` `SPRING_WARM` `SPRING_LIGHT` `SUMMER_LIGHT` `SUMMER_COOL` `SUMMER_MUTE` `AUTUMN_MUTE` `AUTUMN_WARM` `AUTUMN_DARK` `WINTER_DARK` `WINTER_COOL` `WINTER_BRIGHT` | 12톤 (#37). 한글: 봄 브라이트 · 봄 웜 · 봄 라이트 · 여름 라이트 · 여름 쿨 · 여름 뮤트 · 가을 뮤트 · 가을 웜 · 가을 다크 · 겨울 다크 · 겨울 쿨 · 겨울 브라이트 |
| `Feedback` | `LIKE` `DISLIKE` | REC-03 |
| `JobStatus` | `PENDING` `RUNNING` `DONE` `FAILED` | COLOR |
| `TryonStatus` | `CONNECTING` `STREAMING` `ENDED` `FAILED` | TRYON. 초안 |

---

# 5. ErrorCode

| HTTP | Code | Domain | 의미 |
|---|---|---|---|
| `400` | `COMMON_INVALID_REQUEST` | Common | 입력값 오류 (`data.field`, `data.reason`) |
| `401` | `AUTH_ACCESS_TOKEN_INVALID` | AUTH | 토큰 없음·만료·위조 |
| `401` | `AUTH_REFRESH_TOKEN_INVALID` | AUTH | 재발급 불가, 재로그인 |
| `401` | `AUTH_CREDENTIALS_INVALID` | AUTH | 이메일/비밀번호 불일치 (사유 구분 없음) |
| `400` | `AUTH_VERIFICATION_CODE_INVALID` | AUTH | 인증 코드 불일치·만료 |
| `409` | `AUTH_EMAIL_DUPLICATED` | AUTH | 이미 가입된 이메일 |
| `403` | `COMMON_ACCESS_DENIED` | Common | 남의 리소스 |
| `404` | `COMMON_NOT_FOUND` | Common | 리소스 없음 (`data.resource`) |
| `409` | `COMMON_STATE_CONFLICT` | Common | 현재 상태와 요청 충돌 |
| `503` | `AI_SERVICE_UNAVAILABLE` | COLOR · REC | AI 서버 실패 |
| `503` | `TRYON_PROVIDER_UNAVAILABLE` | TRYON | Lucy VTON 연결 실패 |
| `409` | `TRYON_SESSION_ACTIVE` | TRYON | 이미 진행 중인 세션 있음 (#35) |
| `409` | `USER_ONBOARDING_REQUIRED` | USER | 온보딩 미완료 (#22) |

실제 ErrorCode enum 과 항상 일치. 도메인 전용 코드는 여기에 추가.

---

# 6. 문서 작성 완료 체크리스트

- [ ] Method / URI 가 실제 Controller 와 일치
- [ ] 인증 필요 여부 확인
- [ ] Request / Response 필드와 DTO 일치
- [ ] Enum · ErrorCode 가 이 문서와 일치
- [ ] 외부 API(메일 · AI · 데카르트) 실패 정책 작성
- [ ] 프론트 처리 작성
- [ ] Swagger 확인
- [ ] 3장 목록 최신화
