# USER 온보딩 저장

색인 · 도메인 공통 규칙은 [user.md](user.md).

## USER-02 온보딩 저장

Method: `PUT`
URI: `/api/users/onboarding`
Progress: `진행 중`
인증: `필요`
사용 화면: `온보딩 ①②③ 완료 시 1회`

온보딩 세 단계(기본 정보 · 취향 · 퍼스널 컬러)의 입력을 마지막에 **한 번에 전체 교체 저장**한다 ([spec/02](../spec/02-onboarding.md)). 중간 단계는 서버에 저장하지 않는다.

> **상황은 받지 않는다.** 상황 · 예산은 추천 요청(RECOM-01)마다 고른다 (2026-11-03 확정). 새 취향 화면은 옷 ID를 선택하므로 `styles` 와 맞지 않는다 — 옷 ID 저장 계약이 구현되기 전까지 목업 선택 흐름의 완료 요청은 차단한다.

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
  "styles": ["CASUAL_DAILY"],
  "personalColor": "SUMMER_COOL"
}
```

| 필드 | 타입 | 필수 | 설명 |
|---|---|---|---|
| `heightCm` | Number \| null | N | 키(cm). 선택 입력, **100~250**, 소수 둘째 자리까지 |
| `weightKg` | Number \| null | N | 몸무게(kg). 선택 입력, **30~200**, 소수 둘째 자리까지 |
| `personalFit` | `Fit` | Y | 선호 핏 (#51) |
| `styles` | `Style[]` | Y | 1개 이상, 중복 없음 |
| `personalColor` | `PersonalColor` | Y | 진단 결과 또는 직접 선택 (#57) |

`gender` · `ageGroup` 은 **받지 않는다** — 가입(AUTH-03) 값 유지 (#73). 보내면 `400` (`fields` 에 `gender` · `ageGroup`). 그 밖의 모르는 키는 다른 API 와 같이 무시한다.

### 처리 기준

- 사용자는 토큰에서 결정
- 전체 교체: `user_information` 의 키 · 몸무게 · 선호 핏 · 퍼스널 컬러를 요청 값으로 덮고, `user_styles` 행을 전부 지우고 다시 만든다. `situations` 를 보내도 무시하고 `user_situations` 는 건드리지 않는다
- `personalColor` 는 `personal_color.code` 와 매칭해 FK 저장. 없는 코드는 `400` (`fields` 에 `personalColor`, USER-03 과 같은 모양)
- 최초 성공 시 `users.onboarding_completed_at` 설정, 이후 재호출은 완료 시각 유지
- Transaction: 위 전체가 한 트랜잭션

### Response

#### 200 OK

[USER-01](user-profile.md)과 같은 프로필 구조. `onboardingCompleted` 는 항상 `true`.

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
    "styles": ["CASUAL_DAILY"],
    "situations": [],
    "onboardingCompleted": true,
    "createdAt": "2026-10-27T06:30:00Z"
  }
}
```

### Exception

| HTTP | Code | 조건 |
|---|---|---|
| `400` | `VALIDATION_ERROR` | 필수 누락 · 빈 배열 · 배열 중복 · enum 밖 값 · 범위 밖 · 소수 셋째 자리 이상 · 없는 퍼스널 컬러 코드 · `gender`/`ageGroup` 포함 |
| `401` | `UNAUTHORIZED` | 토큰 없음 · 만료 · 탈퇴 회원 |

### 프론트 처리

```text
온보딩 ③ 진단 결과 [저장] → PUT → 성공 시 session.verify(token, true) + 초안 삭제 → 메인 홈 (/home) → 추천
실패 시 결과 화면 유지 + 오류 안내, 재시도 가능
```

### Backend 메모

```text
Transaction 범위: user_information 갱신 + styles 전체 교체 + 최초 완료 시각
멱등성 / 재전송 제한: 같은 본문 재호출은 같은 결과 (완료 시각만 유지)
외부 API: 없음
Index: user_styles(user_id)
```

### 테스트 체크리스트

- [x] 정상 요청 (최초 완료 · 재호출 전체 교체)
- [x] 인증 실패 (인증 필요 API 만)
- [x] 남의 리소스 접근 — 해당 없음 (본인 고정)
- [x] 잘못된 입력값 (빈 배열 · 중복 · enum 밖 · gender/ageGroup 포함)
- [x] 데이터 없음 — 해당 없음
- [x] 동일 요청 재전송
- [x] 외부 API 실패 — 해당 없음
- [ ] Swagger 와 문서 일치
