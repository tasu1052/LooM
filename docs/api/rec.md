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
    "styles": { "CASUAL_BASIC": 0.18, "MINIMAL_MODERN": 0.25, "CLASSIC_FORMAL": 0.0, "STREET_HIPHOP": 0.14, "AMEKAJI_WORKWEAR": 0.04, "GORPCORE_OUTDOOR": 0.29, "SPORTY_ATHLEISURE": 0.09, "PREPPY_COLLEGIATE": 0.01, "ROMANTIC_FEMININE": 0.0, "OTHER": 0.0 },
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
| `user.styles` | `Object<StyleKey, Number>` \| null | N | 취향 벡터 (#92). **10키 전부**, 각 0~1, 합 1(오차 ±0.001). 어기면 `422`. 배열(구 `Style[]`)은 받지 않는다. `null`·생략은 unknown — 스타일 항목이 점수에서 빠진다. 피드백 보정은 BE 가 하고 보정된 벡터를 보낸다 (#93) |
| `user.situations` | `Situation[]` | N | 다중 선택 (#49) |
| `user.personalFit` | `Fit` | N | |
| `user.personalColor` | `PersonalColor` | N | 12톤 코드 |
| `category` | `Category` + `ALL` | Y | `ALL` 은 main_category 필터 없음. TOP · BOTTOM · OUTER (신발 · 모자는 없음, #103) |
| `selectedItems` | Long[] | N | 앞 단계에서 고른 clothesId 누적 (#46). 결과에서 제외 + 조합 점수 |
| `situation` | `Situation` | N | 있으면 `user.situations` 보다 우선 (#28). 그 상황의 적합도가 0.5 미만인 옷은 제외 (#99) |
| `season` | `Season` | N | 점수에 반영 (#98). 따뜻한 계절(`SUMMER`)이 아니면 반팔 · 민소매 상의와 반바지를 제외 (#106) |
| `budget` | Decimal ≥ 0 | N | `price >= budget` 제외 ("N원 미만", -20) |
| `likes` · `dislikes` | Long[] | N | 피드백 clothesId. LIKE ×1.1 · DISLIKE ×0.5, 제외 아님 (#30) |

### Response `200`

```json
{
  "modelVersion": "rec-v0.4",
  "category": "BOTTOM",
  "elapsedMs": 41,
  "items": [
    {
      "clothesId": 203,
      "score": 0.85,
      "coverage": 1.0,
      "breakdown": { "style": 1.0, "fit": 1.0, "situation": 1.0, "personalColor": 0.62, "season": 0.8, "combo": 1.0 }
    }
  ]
}
```

| 필드 | 타입 | 설명 |
|---|---|---|
| `items` | Object[] ≤ 40 | 점수 내림차순, 동점은 clothesId 오름차순 (#96, -21). 필터 후 40개 미만이면 그만큼만 — 조건 완화 없음 (-20). FE 는 8개씩 보여준다 |
| `items[].score` | 0~1 | 알려진 항목 가중 평균 |
| `items[].coverage` | 0~1 | 정보 충족률 = 알려진 항목 가중치 합 / 전체 (-21) |
| `items[].breakdown` | Object | style 은 `Σ 취향[k] × 옷 style.probabilities[k]` (10키 전체, OTHER 포함, 0~1 연속값), fit · situation · personalColor 도 0~1 연속값(아래 산식), combo 는 1(공유) · 0, null 은 unknown. `season` 은 요청 `season` 이 있고 옷에 계절 확률이 있을 때만 값이 있고 나머지는 null. `combo` 는 `selectedItems` 있을 때만 |
| `modelVersion` | String | 산식 버전. BE 는 `recommendations.model_version` 에 저장 (#55) |

### 산식 (rec-v0.4)

- 하드 필터 (점수 전에 제외, 조건 완화 없음): ① 이미 고른 단품 ② 성별 — `clothes.gender` 가 `user.gender` 또는 `UNISEX` 가 아니면 제외 (`user.gender` 가 없으면 필터 없음) ③ 예산 `price >= budget` ④ 요청 `situation` 의 적합도 < 0.5 (점수가 없는 옷은 통과, #99) ⑤ 따뜻한 계절의 두꺼운 아우터 — `main_category = OUTER` 이고 `season.probabilities.WINTER` > 0.5 (#98) ⑥ 사진 종류 불일치 (#106) — `visual_attrs.type` 이 `dress` · `accessory` 이거나 `top`→TOP · `bottom`→BOTTOM · `outerwear`→OUTER 매핑이 `main_category` 와 다르면 제외 (계절 무관) ⑦ 따뜻한 계절이 **아닐 때** 반팔 · 민소매 상의 (`main_category = TOP` 이고 `visual_attrs.sleeve` 가 `short` · `sleeveless`, 또는 이름에 반팔 · 반소매 · 민소매 · 슬리브리스) ⑧ 따뜻한 계절이 **아닐 때** 반바지 (`main_category = BOTTOM` 이고 `visual_attrs.length = shorts`, 또는 이름에 반바지 · 쇼츠 · 하프팬츠). 운동 상황이어도 예외 없음
  - ⑥~⑧ 은 판정이 없는 옷(`visual_attrs` 가 NULL 이거나 해당 키가 없음, 이름에 키워드 없음)은 통과
  - 요청 `season` 과 의류 `season.choice` 가 달라도 **제외하지 않는다** (rec-v0.4, 계절은 점수로 반영)
- 따뜻한 계절 = 요청 `season` 이 있으면 `SUMMER` 일 때만, 없으면 오늘(KST)이 5~9월 (#98)
- 가중치 style 0.35 · fit 0.25 · situation 0.25 · personalColor 0.15 (-21 초기값) · combo 0.10 (selectedItems 있을 때만)
- 의류 데이터는 V5 JSONB (#81): style · fit · season 은 Jev `choice`, situation 은 상황별 0~1 점수, 퍼컬은 `signature_color`
- style = `Σ 취향[k] × 옷 style.probabilities[k]` (10키 전체, OTHER 포함, #92). 옷에 probabilities 가 없거나 `user.styles` 가 null 이면 unknown. 표준 예시: 취향 (미니멀 .5 · 캐주얼 .3 · 클래식 .2) × 옷 (.6 · .2 · .15) = 0.39
- fit = 일치 1, 불일치 0.35. 옷 fit 이나 `user.personalFit` 이 없으면 unknown
- situation = 요청 `situation` 이 있으면 그 상황의 Jev 점수, 없으면 옷의 알려진 상황 점수 평균. 옷에 점수가 없으면(요청 상황만 빠진 경우 포함) 0.5. `user.situations` 는 쓰지 않는다
- personalColor = `1 − (사용자 톤 팔레트(톤당 8색, V6 시드) 중 `signature_color` 와 가장 가까운 색까지의 RGB 거리 ÷ 300)`, 0 아래로 내리지 않음. 퍼스널컬러나 옷 색이 없으면 0.5
- season = 요청 `season` 이 있을 때만 `clothes.season.probabilities[요청 season]`. 기본 점수(위 가중 평균)에 `최종 = (기본 + 0.25 × season) ÷ 1.25` 로 섞는다. 요청 `season` 이 없거나 옷에 계절 확률이 없으면 섞지 않는다. 좋아요 ×1.1 · 싫어요 ×0.5 는 그 뒤에 곱한다 (#98)
- style · fit 의 unknown(어느 쪽이든 값 없음) 은 분모에서 제외. situation · personalColor 는 중립값 0.5 로 채워 항상 알려진 값으로 센다. 그래서 coverage 는 style · fit 이 둘 다 없을 때 0.4 까지 내려간다
- combo = 선택 단품과 스타일 태그(`style.choice`) 공유 또는 같은 season. **TBD** — AI 측 조합 산식 확정 시 교체
- 후보가 40개를 넘으면 점수순 상위 `POOL_N`(120) 안에서 **점수 가중 무작위 비복원 추출**로 40개를 고른다 (#102, -159) — "다른 추천 보기" 재호출마다 조합이 달라진다. 가중치 = `exp(score / 0.2)`, 반환 정렬은 점수 내림차순 유지. 후보 ≤ 40 이면 전부 반환하며 그때만 결정적
- 응답에 의류 상세(이름 · 가격 · 이미지) 없음. BE 가 `clothes` 로 채움 (RECOM-01 응답)

### 실패 정책

| 상황 | AI 응답 | BE 처리 |
|---|---|---|
| 요청 스키마 오류 (category 외 값 · `user.styles` 가 10키·합 1 이 아님 · 배열 등) | `422` | 500 로그 — BE 버그 |
| DB 연결 실패 · 타임아웃 | `500` | `503 AI_SERVICE_UNAVAILABLE` |
| 후보 0개 | `200` `items: []` | RECOM-01 도 빈 배열 그대로 (조건 완화 없음) |

### 환경

`backend_ai/.env` `DATABASE_URL` — BE 와 같은 RDS (SSH 터널, `backend/.env.example` 참고). 조회 전용.

## 체크리스트

- [x] 담당 API 전부 위 템플릿으로 작성
- [x] URI · Method 가 `docs/API.md` 3장과 일치
- [x] Enum · ErrorCode 가 `docs/API.md` 4·5장 값만 사용
- [ ] 다른 도메인이 의존하는 필드명 충돌 없음
