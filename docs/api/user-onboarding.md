# USER 온보딩 저장

색인 · 도메인 공통 규칙은 [user.md](user.md). 온보딩 ② 에서 보여줄 코디 사진 목록은 [user-looks.md](user-looks.md) (USER-06).

## USER-02 온보딩 저장

Method: `PUT`
URI: `/api/users/onboarding`
Progress: `진행 중`
인증: `필요`
사용 화면: `온보딩 ①②③ 완료 시 1회`

온보딩 세 단계(기본 정보 · 취향 · 퍼스널 컬러)의 입력을 마지막에 **한 번에 전체 교체 저장**한다 ([spec/02](../spec/02-onboarding.md)). 중간 단계는 서버에 저장하지 않는다.

> **취향은 `styles` 가 아니라 `lookIds`(고른 코디 사진 id)로 받는다** (#91 #92). 서버가 고른 사진들의 스타일 확률을 평균 내 `style` 벡터로 저장한다. **상황은 받지 않는다** — 상황 · 예산은 추천 요청(RECOM-01)마다 고른다 (2026-11-03 확정).

### Request

#### Header

```http
Content-Type: application/json
Authorization: Bearer {accessToken}
```

#### Path Variable

| 필드 | 타입 | 필수 | 설명 |
|---|---|---|---|

#### Query Parameter

| 필드 | 타입 | 필수 | 기본값 | 설명 |
|---|---|---|---|---|

#### Body

```json
{
  "heightCm": 172.5,
  "weightKg": null,
  "personalFit": "STANDARD",
  "lookIds": [3, 17, 21],
  "personalColor": "SUMMER_COOL"
}
```

| 필드 | 타입 | 필수 | 설명 |
|---|---|---|---|
| `heightCm` | Number \| null | N | 키(cm). 선택 입력, **100~250**, 소수 둘째 자리까지 |
| `weightKg` | Number \| null | N | 몸무게(kg). 선택 입력, **30~200**, 소수 둘째 자리까지 |
| `personalFit` | `Fit` | Y | 선호 핏 (#51) |
| `lookIds` | Integer[] | Y | 고른 코디 사진 id. **3개 이상**, 중복 없음, 상한 **TBD**. [USER-06](user-looks.md) 이 내려준 `lookId` 만 허용 |
| `personalColor` | `PersonalColor` | Y | 진단 결과 또는 직접 선택 (#57) |

`gender` · `ageGroup` 은 **받지 않는다** — 가입(AUTH-03) 값 유지 (#73). 보내면 `400` (`fields` 에 `gender` · `ageGroup`). 구 `styles` 도 **받지 않는다** — 보내면 `400` (`fields` 에 `styles`, USER-03 과 같다). `situations` 는 FE 호환을 위해 무시한다. 그 밖의 모르는 키는 다른 API 와 같이 무시하고, `lookIds` 가 없으면 `400`.

### 처리 기준

- 사용자는 토큰에서 결정
- 전체 교체: `user_information` 의 키 · 몸무게 · 선호 핏 · 퍼스널 컬러 · `style`(JSONB 10키 벡터, #92) · `onboarding_look_ids` 를 요청 값으로 덮는다
- `lookIds` 검증: 3개 이상 · 중복 없음, 그리고 **존재하고 활성(`is_active`)이며 삭제되지 않았고 내 성별과 같은 사진**. 하나라도 어기면 `400` (`fields` 에 `lookIds`). 없는 id · 비활성 · 다른 성별은 같은 사유로 응답해 존재를 노출하지 않는다
- 취향 벡터: 고른 사진들의 `onboarding_looks.style.probabilities`(10키)를 키별로 **평균**해 `style` 에 저장한다. 키는 항상 10개(OTHER 포함, 제거하지 않음), 합 1. 사진 확률의 합이 이미 1 이라 따로 정규화하지 않는다. 소수 자릿수 · 반올림 규칙은 **TBD**
- `onboarding_look_ids` 는 고른 id 그대로 저장한다 (온보딩 시점 원본 기록). 이후 피드백 보정은 `style` 만 바꾼다 (#93)
- `personalColor` 는 `personal_color.code` 와 매칭해 FK 저장. 없는 코드는 `400` (`fields` 에 `personalColor`, USER-03 과 같은 모양)
- 최초 성공 시 `users.onboarding_completed_at` 설정, 이후 재호출은 완료 시각 유지
- Transaction: 위 전체가 한 트랜잭션

### Response

#### 200 OK

[USER-01](user-profile.md)과 같은 프로필 구조. `onboardingCompleted` 는 항상 `true`. `styles` 는 서버가 계산한 10키 벡터.

```json
{
  "data": {
    "email": "user@example.com",
    "username": "루미",
    "information": {
      "gender": "MALE",
      "ageGroup": "EARLY_TWENTIES",
      "heightCm": 172.5,
      "weightKg": null,
      "personalFit": "STANDARD",
      "personalColor": "SUMMER_COOL"
    },
    "styles": {
      "CASUAL_BASIC": 0.18, "MINIMAL_MODERN": 0.25, "CLASSIC_FORMAL": 0.0,
      "STREET_HIPHOP": 0.14, "AMEKAJI_WORKWEAR": 0.04, "GORPCORE_OUTDOOR": 0.29,
      "SPORTY_ATHLEISURE": 0.09, "PREPPY_COLLEGIATE": 0.01, "ROMANTIC_FEMININE": 0.0,
      "OTHER": 0.0
    },
    "situations": [],
    "onboardingCompleted": true,
    "createdAt": "2026-10-27T06:30:00Z"
  }
}
```

### Exception

| HTTP | Code | 조건 |
|---|---|---|
| `400` | `VALIDATION_ERROR` | 필수 누락(`lookIds` 포함) · 구 `styles` 포함 · `lookIds` 3개 미만 · 중복 · 없는/비활성/다른 성별 사진 · enum 밖 값 · 범위 밖 · 소수 셋째 자리 이상 · 없는 퍼스널 컬러 코드 · `gender`/`ageGroup` 포함 |
| `401` | `UNAUTHORIZED` | 토큰 없음 · 만료 · 탈퇴 회원 |

### 프론트 처리

```text
온보딩 ② USER-06 으로 사진 목록 → 3장 이상 선택 → 초안(localStorage)에 lookIds 보관
온보딩 ③ 진단 결과 [저장] → PUT → 성공 시 session.verify(token, true) + 초안 삭제 → 메인 홈 (/home) → 추천
실패 시 결과 화면 유지 + 오류 안내, 재시도 가능. lookIds 400 이면 ② 로 돌아가 다시 고르게 한다
```

### Backend 메모

```text
Transaction 범위: user_information 갱신(style · onboarding_look_ids 포함) + 최초 완료 시각
멱등성 / 재전송 제한: 같은 본문 재호출은 같은 결과 (완료 시각만 유지)
외부 API: 없음
Index: PK 조회, onboarding_looks 는 IN (id...) 조회 (사진 수십 장)
```

### 테스트 체크리스트

- [ ] 정상 요청 (최초 완료 · 재호출 전체 교체 · 평균 합 1 · 10키)
- [ ] 인증 실패 (인증 필요 API 만)
- [x] 남의 리소스 접근 — 해당 없음 (본인 고정)
- [ ] 잘못된 입력값 (lookIds 3개 미만 · 중복 · 없는 id · 비활성 · 다른 성별 · gender/ageGroup/구 styles 포함)
- [x] 데이터 없음 — 해당 없음
- [ ] 동일 요청 재전송
- [x] 외부 API 실패 — 해당 없음
- [ ] Swagger 와 문서 일치
