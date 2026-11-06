# RECOM 추천

> 공통 계약 [../API.md](../API.md) · 템플릿 [README.md](README.md) · 화면 [spec/03](../spec/03-recommend.md) · 에픽 S15P31A104-4

| ID | 이름 | Method | URI | 인증 | Progress | Jira |
|---|---|---|---|---|---|---|
| RECOM-01 | 추천 생성 (동기) | `POST` | `/api/recommendations` | O | 진행 중 | -53 |
| RECOM-02 | 추천 결과 조회 | `GET` | `/api/recommendations/{recommendationId}` | O | 진행 중 | -53 |
| RECOM-03 | 좋아요 | `POST` | `/api/clothes/{clothesId}/like` | O | 진행 중 | -54 |
| RECOM-04 | 싫어요 | `POST` | `/api/clothes/{clothesId}/dislike` | O | 진행 중 | -54 |

RECOM-01/02 상세는 [rec-recommendation.md](rec-recommendation.md), RECOM-03/04 는 [rec-feedback.md](rec-feedback.md).

## BE ↔ AI (FastAPI `/recommend`, Jira -52)

BE(RECOM-01) 가 내부 호출. 외부 노출 없음, 인증 없음 (내부망). 코드 `backend_ai/app/api/routes/recommend.py`.

Method: `POST` · URI: `{AI_BASE_URL}/recommend` · Progress: `구현` · Timeout: BE 측 3초 (ticket: 응답 ≤ 2초)

### Request

```json
{
  "user": {
    "gender": "MALE",
    "ageGroup": "TWENTIES",
    "personalFit": "SLIM",
    "styles": ["CASUAL_DAILY"],
    "situations": ["DAILY", "WORK"],
    "personalColor": "SPRING_LIGHT"
  },
  "category": "BOTTOM",
  "selectedItems": [101],
  "situation": "WORK",
  "season": "SUMMER",
  "budget": 50000,
  "likes": [55],
  "dislikes": [77]
}
```

| 필드 | 타입 | 필수 | 설명 |
|---|---|---|---|
| `user` | Object | Y | 적용 프로필. 모든 하위 필드 선택 — 없는 값은 "unknown" 으로 정규화 (-21) |
| `user.styles` · `user.situations` | `Style[]` · `Situation[]` | N | 다중 선택 (#49) |
| `user.personalFit` | `Fit` | N | |
| `user.personalColor` | `PersonalColor` | N | 12톤 코드 |
| `category` | `Category` + `ALL` | Y | `ALL` 은 main_category 필터 없음. OUTER·SHOES·HAT 은 DB 에 행이 없어 빈 결과 |
| `selectedItems` | Long[] | N | 앞 단계에서 고른 clothesId 누적 (#46). 결과에서 제외 + 조합 점수 |
| `situation` | `Situation` | N | 있으면 `user.situations` 보다 우선 (#28) |
| `season` | `Season` | N | 하드 필터 (season 이 NULL 인 의류는 통과) |
| `budget` | Decimal ≥ 0 | N | `price > budget` 제외 (-20) |
| `likes` · `dislikes` | Long[] | N | 피드백 clothesId. LIKE ×1.1 · DISLIKE ×0.5, 제외 아님 (#30) |

### Response `200`

```json
{
  "modelVersion": "rec-v0.2",
  "category": "BOTTOM",
  "elapsedMs": 41,
  "items": [
    {
      "clothesId": 203,
      "score": 0.85,
      "coverage": 1.0,
      "breakdown": { "style": 1.0, "fit": 1.0, "situation": 1.0, "personalColor": 0.0, "combo": 1.0 }
    }
  ]
}
```

| 필드 | 타입 | 설명 |
|---|---|---|
| `items` | Object[] ≤ 8 | 점수 내림차순, 동점은 clothesId 오름차순 (#44, -21). 필터 후 8개 미만이면 그만큼만 — 조건 완화 없음 (-20) |
| `items[].score` | 0~1 | 알려진 항목 가중 평균 |
| `items[].coverage` | 0~1 | 정보 충족률 = 알려진 항목 가중치 합 / 전체 (-21) |
| `items[].breakdown` | Object | style · fit · personalColor · combo 는 1(일치) · 0(불일치), situation 은 Jev 점수 0~1 연속값, null 은 unknown. `combo` 는 `selectedItems` 있을 때만 |
| `modelVersion` | String | 산식 버전. BE 는 `recommendations.model_version` 에 저장 (#55) |

### 산식 (rec-v0.2)

- 가중치 style 0.35 · fit 0.25 · situation 0.25 · personalColor 0.15 (-21 초기값) · combo 0.10 (selectedItems 있을 때만)
- 의류 데이터는 V5 JSONB (#81): style · fit · season 은 Jev `choice`, situation 은 상황별 0~1 점수, 퍼컬은 `signature_color`
- style 일치 = 구 `Style` enum 을 Jev StyleKey 로 매핑(CASUAL_DAILY→CASUAL_BASIC · FORMAL_CLASSIC→CLASSIC_FORMAL · AMEKAJI_GORPCORE→AMEKAJI_WORKWEAR+GORPCORE_OUTDOOR) 후 `style.choice` 와 교집합. #92 벡터 전환 시 교체
- situation = 대상 상황(요청 situation 또는 user.situations) 중 Jev 점수 최댓값 (0~1 연속)
- personalColor = `signature_color` 가 사용자 톤 팔레트(톤당 8색, V6 시드) 중 하나와 RGB 거리 ≤ 80 이면 1 (초기값, 미튜닝)
- unknown(어느 쪽이든 값 없음) 은 분모에서 제외. 전부 unknown 이면 score 0 · coverage 0
- combo = 선택 단품과 스타일 태그 공유 또는 같은 season. **TBD** — AI 측 조합 산식 확정 시 교체
- 결정적 (같은 입력 = 같은 결과). 재요청 시 섞기(#29) 는 허용이지 의무 아님 — 미구현
- 응답에 의류 상세(이름 · 가격 · 이미지) 없음. BE 가 `clothes` 로 채움 (RECOM-01 응답)

### 실패 정책

| 상황 | AI 응답 | BE 처리 |
|---|---|---|
| 요청 스키마 오류 (category 외 값 등) | `422` | 500 로그 — BE 버그 |
| DB 연결 실패 · 타임아웃 | `500` | `503 AI_SERVICE_UNAVAILABLE` |
| 후보 0개 | `200` `items: []` | RECOM-01 도 빈 배열 그대로 (조건 완화 없음) |

### 환경

`backend_ai/.env` `DATABASE_URL` — BE 와 같은 RDS (SSH 터널, `backend/.env.example` 참고). 조회 전용.

## 체크리스트

- [x] 담당 API 전부 위 템플릿으로 작성
- [x] URI · Method 가 `docs/API.md` 3장과 일치
- [x] Enum · ErrorCode 가 `docs/API.md` 4·5장 값만 사용
- [ ] 다른 도메인이 의존하는 필드명 충돌 없음
