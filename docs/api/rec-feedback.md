# RECOM-03 · 04 좋아요 · 싫어요

> 색인 [rec.md](rec.md) · 공통 계약 [../API.md](../API.md) · Jira S15P31A104-54 · S15P31A104-128 · 결정 #30 #54 #62 #93

두 API 는 `feedback` 값만 다르다 (`LIKE` · `DISLIKE`). 의류 1개당 사용자 1명이 **1회만** 등록, 변경 · 취소 불가 (#54). 등록된 피드백은 두 곳에 쓰인다.

- **취향 벡터 보정 (#93, 좋아요만):** 좋아요 등록과 같은 트랜잭션에서 `user_information.style` 을 고른 사진 + 지금까지의 좋아요로 다시 계산한다 (좋아요 무게 `loom.recommend.like-weight` 기본 0.5). 다음 추천부터 반영. **싫어요는 취향을 바꾸지 않는다** — "이 옷이 별로" 이지 "이 스타일이 싫다" 가 아니므로
- **AI 가중치:** RECOM-01 호출 시 AI 에 전달되어 해당 옷 점수에 곱한다 (LIKE ×1.1 · DISLIKE ×0.5, [rec.md BE↔AI](rec.md))

## RECOM-03 좋아요 등록

Method: `POST`
URI: `/api/clothes/{clothesId}/like`
Progress: `진행 중`
인증: `필요`
사용 화면: `코디 추천` (단계 카드)

### Request

#### Header
```http
Authorization: Bearer {accessToken}
```

#### Path Variable

| 필드 | 타입 | 필수 | 설명 |
|---|---|---|---|
| `clothesId` | Long | Y | 추천받은 의류 id |

#### Query Parameter

해당 없음

#### Body

해당 없음

### 처리 기준

- `clothes` 에 없거나 soft delete 된 의류 → `404 RESOURCE_NOT_FOUND`
- 같은 사용자 · 같은 의류에 이미 행이 있으면 (LIKE 든 DISLIKE 든) → `409 FEEDBACK_ALREADY_EXISTS`. 반대 값으로 바꾸기 · 취소 모두 불가 (#54)
- 통과하면 `recommendation_feedback` 에 `feedback = LIKE` 1행 INSERT
- 동시 요청이 `UNIQUE(user_id, clothes_id)` 에 걸리면 같은 `409`
- 추천 결과(`recommendations`) 와 무관. 추천 없이도 등록 가능 (의류 단위)
- Transaction: 존재 확인 + INSERT + 취향 벡터 재계산 한 트랜잭션. 고른 사진이 없는 사용자는 벡터를 바꾸지 않는다 (#93)

### Response

#### 204 No Content

본문 없음.

### Exception

| HTTP | Code | 조건 |
|---|---|---|
| `400` | `VALIDATION_ERROR` | clothesId 가 숫자가 아님 |
| `401` | `UNAUTHORIZED` | 토큰 없음 · 만료 |
| `404` | `RESOURCE_NOT_FOUND` | 의류 없음 · 삭제됨 |
| `409` | `FEEDBACK_ALREADY_EXISTS` | 이미 좋아요 또는 싫어요 등록됨 |

### 프론트 처리

```text
카드의 [좋아요] 탭 → 204 면 버튼 고정(비활성) 표시, 반대 버튼도 비활성
409 → 이미 등록된 상태로 표시 (어느 쪽인지는 응답에 없음 — 카드 상태는 FE 가 기억, TBD: 조회 API 필요 시 논의)
404 → "판매 종료된 상품" 처리
```

### Backend 메모

```text
Transaction 범위: FeedbackService.register (readOnly=false) → TasteService.refresh 로 user_information.style 갱신
멱등성 / 재전송 제한: 멱등 아님 — 2회째는 409
외부 API: 없음
Index: UNIQUE(user_id, clothes_id) 가 조회 인덱스 겸함
```

### AI 메모

> 해당 없음 — AI 는 RECOM-01 의 `likes` · `dislikes` 와 BE 가 보정한 `user.styles` 를 받기만 한다.

### 테스트 체크리스트

- [x] 정상 요청 (204)
- [ ] 인증 실패 (JWT -34 이후)
- [x] 남의 리소스 접근 (해당 없음 — 의류는 공용)
- [x] 잘못된 입력값 (id 숫자 아님 → 400)
- [x] 데이터 없음 (404)
- [x] 동일 요청 재전송 (409)
- [x] 외부 API 실패 (해당 없음)
- [ ] Swagger 와 문서 일치

## RECOM-04 싫어요 등록

Method: `POST`
URI: `/api/clothes/{clothesId}/dislike`
Progress: `진행 중`
인증: `필요`
사용 화면: `코디 추천` (단계 카드)

### Request

#### Header
```http
Authorization: Bearer {accessToken}
```

#### Path Variable

| 필드 | 타입 | 필수 | 설명 |
|---|---|---|---|
| `clothesId` | Long | Y | 추천받은 의류 id |

#### Query Parameter

해당 없음

#### Body

해당 없음

### 처리 기준

RECOM-03 과 동일, `feedback = DISLIKE` 로 INSERT. 이미 LIKE 가 있어도 `409` (뒤집기 불가, #54).
취향 벡터는 다시 계산하지 않는다 (#93) — 그 옷만 RECOM-01 에서 AI 가 ×0.5.

### Response

#### 204 No Content

본문 없음.

### Exception

RECOM-03 과 동일.

### 프론트 처리

```text
RECOM-03 과 동일. DISLIKE 한 의류는 다음 추천에서 제외되지 않고 점수만 낮아짐 (#30) — 다시 나올 수 있음을 안내하지 않아도 됨
```

### Backend 메모

```text
RECOM-03 과 동일 (같은 FeedbackService.register, 값만 DISLIKE). TasteService.refresh 는 호출하지 않음
```

### AI 메모

> 해당 없음.

### 테스트 체크리스트

- [x] 정상 요청 (204)
- [ ] 인증 실패 (JWT -34 이후)
- [x] 남의 리소스 접근 (해당 없음)
- [x] 잘못된 입력값 (id 숫자 아님 → 400)
- [x] 데이터 없음 (404)
- [x] 동일 요청 재전송 (409)
- [x] 외부 API 실패 (해당 없음)
- [ ] Swagger 와 문서 일치
