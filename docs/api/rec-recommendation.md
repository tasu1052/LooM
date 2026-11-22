# RECOM-01 · 02 추천 생성 · 조회

> 색인 [rec.md](rec.md) · 공통 계약 [../API.md](../API.md) · Jira S15P31A104-53 · 결정 #28 #44 #45 #46 #55 #62

## RECOM-01 추천 생성

Method: `POST`
URI: `/api/recommendations`
Progress: `진행 중`
인증: `필요` (온보딩 완료)
사용 화면: `코디 추천`

단계별 추천의 한 단계. 상의 → 하의 → (아우터 → 신발 → 모자) 순서로 호출하며 앞 단계에서 고른 단품을 `selectedItems` 로 누적해 보낸다 (#46). 요청 1회 = `recommendations` 1행, 동기 (#55).

### Request

#### Header
```http
Authorization: Bearer {accessToken}
Content-Type: application/json
```

#### Path Variable

해당 없음

#### Query Parameter

해당 없음

#### Body

```json
{
  "category": "BOTTOM",
  "situation": "WORK",
  "season": "SUMMER",
  "budget": 50000,
  "selectedItems": [101]
}
```

| 필드 | 타입 | 필수 | 설명 |
|---|---|---|---|
| `category` | `Category` + `ALL` | Y | 이번 단계 카테고리 |
| `situation` | `Situation` | N | 있으면 온보딩 상황보다 우선 (#28) |
| `season` | `Season` | N | 점수 반영 + 따뜻한 계절이 아니면 반팔 · 반바지 제외 (자세히 [rec.md](rec.md)) |
| `budget` | Decimal ≥ 0 | N | 예산 상한 (KRW) |
| `selectedItems` | Long[] ≤ 5 | N | 앞 단계에서 고른 clothesId 누적 (#46) |

### 처리 기준

- 온보딩 미완료 → `403 ONBOARDING_REQUIRED`
- 프로필(성별 · 연령대 · 선호 핏 · styles · situations · 퍼컬) + 본인 피드백(LIKE/DISLIKE clothesId) 을 AI `/recommend` 에 전달 ([rec.md BE↔AI](rec.md))
- AI 응답의 clothesId 로 `clothes` 조회해 이름 · 가격 · 이미지 · 구매 링크 채움. DB 에 없거나 soft delete 면 `available: false`
- 조건 · 적용 프로필 · 결과 전부 `context_snapshot` JSON 에 저장 (#55). 별도 결과 테이블 없음
- AI 실패 · 타임아웃(3초) → `503 AI_SERVICE_UNAVAILABLE`, 저장 없음
- Transaction: AI 호출 포함 한 트랜잭션. 실패 시 아무것도 남지 않음
- 멱등 아님. 같은 조건 재요청은 새 행 (#29)

### Response

#### 201 Created

```json
{
  "data": {
    "recommendationId": 7,
    "context": {
      "category": "BOTTOM",
      "situation": "WORK",
      "season": "SUMMER",
      "budget": "50000",
      "selectedItems": [101],
      "profile": {
        "gender": "MALE",
        "ageGroup": "TWENTIES",
        "personalFit": "SLIM",
        "styles": { "CASUAL_BASIC": 0.18, "MINIMAL_MODERN": 0.25, "OTHER": 0.0 },
        "situations": ["DAILY", "WORK"],
        "personalColor": "SPRING_LIGHT"
      },
      "modelVersion": "rec-v0.4"
    },
    "items": [
      {
        "clothesId": 203,
        "name": "와이드 슬랙스",
        "price": "49000.00",
        "imageUrl": "https://…",
        "purchaseUrl": "https://…",
        "score": 0.85,
        "available": true
      }
    ],
    "createdAt": "2026-10-28T03:12:00Z"
  }
}
```

| 필드 | 타입 | 설명 |
|---|---|---|
| `recommendationId` | Long | RECOM-02 조회 키 |
| `context` | Object | 요청 조건 + 적용된 프로필 + AI 산식 버전. 스냅샷이라 이후 프로필이 바뀌어도 불변 |
| `items` | Object[] ≤ 40 | 점수 내림차순 (#96). 필터 후 40개 미만이면 그만큼만 |
| `items[].price` | String | KRW 문자열 (#61) |
| `items[].available` | Boolean | 응답 시점 기준 구매 가능 (DB 존재 · 미삭제) |
| `createdAt` | String | UTC ISO 8601 |

### Exception

| HTTP | Code | 조건 |
|---|---|---|
| `400` | `VALIDATION_ERROR` | category 누락 · enum 외 값 · budget 음수 · selectedItems 6개 이상 |
| `401` | `UNAUTHORIZED` | 토큰 없음 · 만료 |
| `403` | `ONBOARDING_REQUIRED` | 온보딩 미완료 (#62) |
| `503` | `AI_SERVICE_UNAVAILABLE` | AI 호출 실패 · 3초 타임아웃 |

### 프론트 처리

```text
단계 진입 → category + 누적 selectedItems 로 호출 → 8 카드 → 1개 선택 → 다음 단계
items 는 최대 40개다. 화면은 점수 상위 8개를 먼저 보여주고, "다른 추천 보기" 는 API 를 다시 부르지 않고 이미 본 카드를 뺀 나머지에서 8개를 무작위로 보여준다 (#96). 8개 이하면 그대로 표시. 0개면 "조건에 맞는 옷이 없어요" + 조건 완화 유도
403 → 온보딩으로 이동 · 503 → "잠시 후 다시 시도" + 재시도 버튼
```

### Backend 메모

```text
Transaction 범위: create() 전체 (AI 호출 포함, readOnly=false)
멱등성 / 재전송 제한: 없음 — 요청마다 새 행
외부 API: AiRecommendClient (RestClient, connect/read 3s)
Index: recommendations(user_id) — RECOM-02 본인 조회용, Migration 때 추가 TBD
```

### AI 메모

```text
모델 · 버전: FastAPI /recommend, modelVersion 응답값을 저장 (rec-v0.4)
입력: profile · category · selectedItems · situation · season · budget · likes · dislikes
출력: items[clothesId, score, coverage, breakdown]
Timeout · Fallback: 3초 · 폴백 없음 → 503
```

### 테스트 체크리스트

- [x] 정상 요청
- [ ] 인증 실패 (JWT -34 이후)
- [x] 남의 리소스 접근 (해당 없음 — 생성)
- [x] 잘못된 입력값
- [x] 데이터 없음 (AI id 가 DB 에 없으면 available false)
- [x] 동일 요청 재전송 (새 행)
- [x] 외부 API 실패 (503)
- [ ] Swagger 와 문서 일치

## RECOM-02 추천 결과 조회

Method: `GET`
URI: `/api/recommendations/{recommendationId}`
Progress: `진행 중`
인증: `필요`
사용 화면: `코디 추천` (단계 재조회)

과거 추천 스냅샷을 그대로 돌려준다. `available` 만 조회 시점 기준으로 다시 계산 (API.md 1.6).

### Request

#### Header
```http
Authorization: Bearer {accessToken}
```

#### Path Variable

| 필드 | 타입 | 필수 | 설명 |
|---|---|---|---|
| `recommendationId` | Long | Y | RECOM-01 응답의 id |

#### Query Parameter

해당 없음

#### Body

해당 없음

### 처리 기준

- 본인 소유만. 타인 소유 · 없음 모두 `404 RESOURCE_NOT_FOUND` (#62)
- snapshot 불변. AI 재호출 없음

### Response

#### 200 OK

RECOM-01 과 동일 구조.

### Exception

| HTTP | Code | 조건 |
|---|---|---|
| `401` | `UNAUTHORIZED` | 토큰 없음 · 만료 |
| `404` | `RESOURCE_NOT_FOUND` | 없음 · 타인 소유 |

### 프론트 처리

```text
뒤로가기로 이전 단계 재표시 시 사용. available=false 카드는 비활성 표시
```

### Backend 메모

```text
Transaction 범위: readOnly
멱등성: GET
외부 API: 없음
Index: recommendations(user_id)
```

### AI 메모

> 해당 없음 — 저장된 스냅샷만 읽는다.

### 테스트 체크리스트

- [x] 정상 요청
- [ ] 인증 실패 (JWT -34 이후)
- [x] 남의 리소스 접근 (404)
- [x] 잘못된 입력값 (id 숫자 아님 → 400)
- [x] 데이터 없음 (404)
- [x] 동일 요청 재전송
- [x] 외부 API 실패 (해당 없음)
- [ ] Swagger 와 문서 일치
