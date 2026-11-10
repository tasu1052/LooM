# USER 프로필 조회 · 부분 수정

색인 · 도메인 공통 규칙은 [user.md](user.md).

## USER-01 내 정보 조회

Method: `GET`
URI: `/api/users`
Progress: `진행 중`
인증: `필요`
사용 화면: `세션 복원(전 화면)` · `마이페이지`

내 프로필 전체를 돌려준다. FE 는 새로고침 시 세션 복원에서 `onboardingCompleted` 확인용으로도 호출한다 (#66).

### Request

#### Header

```http
Authorization: Bearer {accessToken}
```

#### Path Variable

해당 없음.

#### Query Parameter

해당 없음.

#### Body

해당 없음.

### 처리 기준

- 사용자는 토큰에서 결정. 읽기 전용
- 온보딩 전에도 `403` 이 아니라 `200` — `information.gender` · `ageGroup` 은 가입 값, 나머지 information 필드는 `null`, `styles` 는 `null`, `situations` 는 빈 배열, `onboardingCompleted` 는 `false` (#73, [spec/07](../spec/07-mypage.md))

### Response

#### 200 OK

```json
{
  "data": {
    "email": "user@example.com",
    "username": "루미", "provider": "EMAIL",
    "information": {
      "gender": "MALE",
      "ageGroup": "EARLY_TWENTIES",
      "heightCm": 172.5,
      "weightKg": null,
      "personalFit": "STANDARD",
      "personalColor": "SUMMER_COOL"
    },
    "styles": { "CASUAL_BASIC": 0.18, "MINIMAL_MODERN": 0.25, "CLASSIC_FORMAL": 0.0, "STREET_HIPHOP": 0.14, "AMEKAJI_WORKWEAR": 0.04, "GORPCORE_OUTDOOR": 0.29, "SPORTY_ATHLEISURE": 0.09, "PREPPY_COLLEGIATE": 0.01, "ROMANTIC_FEMININE": 0.0, "OTHER": 0.0 },
    "situations": [],
    "onboardingCompleted": true,
    "createdAt": "2026-10-27T06:30:00Z"
  }
}
```

| 필드 | 타입 | 설명 |
|---|---|---|
| `email` | String | 가입 이메일 |
| `username` · `provider` | String · `AuthProvider` | 닉네임 · 가입 방식. `EMAIL` 이 아니면(소셜 회원) FE 가 비밀번호 변경 메뉴를 숨긴다 (#86) |
| `information.gender` · `ageGroup` | `Gender` · `AgeGroup` | 가입 시 저장 (#73). `ageGroup` 은 USER-03 으로 변경 |
| `information.heightCm` · `weightKg` | Number \| null | 키(cm) · 몸무게(kg) |
| `information.personalFit` | `Fit` \| null | 선호 핏 |
| `information.personalColor` | `PersonalColor` \| null | 퍼스널 컬러 |
| `styles` · `situations` | `Object<StyleKey, Number>` \| null · `[]` | 취향 벡터(10키, 합 1, #92). 온보딩 전 · 구 형식 값은 `null`. `situations` 는 FE 호환용 항상 `[]` |
| `onboardingCompleted` | Boolean | 온보딩 완료 여부 |
| `createdAt` | String | 가입일 (UTC ISO 8601) |

### Exception

| HTTP | Code | 조건 |
|---|---|---|
| `401` | `UNAUTHORIZED` | 토큰 없음 · 만료 |

### 프론트 처리

```text
세션 복원: 200 → onboardingCompleted 로 보호 화면 분기 / 401 → 세션 폐기 → 로그인
마이페이지: 전체 필드 표시
```

### Backend 메모

```text
Transaction 범위: 읽기 전용
멱등성 / 재전송 제한: 멱등
외부 API: 없음
Index: PK 조회
```

### 테스트 체크리스트

- [ ] 정상 요청 (온보딩 전 · 후)
- [x] 인증 실패 (인증 필요 API 만)
- [x] 남의 리소스 접근 — 해당 없음 (본인 고정)
- [ ] 잘못된 입력값 — 해당 없음
- [x] 데이터 없음 — 해당 없음 (가입 시 생성)
- [x] 동일 요청 재전송 (멱등)
- [x] 외부 API 실패 — 해당 없음
- [ ] Swagger 와 문서 일치

## USER-03 개인정보 부분 수정

Method: `PATCH`
URI: `/api/users`
Progress: `진행 중`
인증: `필요`
사용 화면: `마이페이지`

마이페이지에서 닉네임 · 연령대 · 키 · 몸무게 · 선호 핏 · 취향(코디 사진 다시 고르기, #94) · 퍼스널 컬러를 부분 수정한다 (키 · 몸무게 · 선호 핏은 S15P31A104-156 에서 허용 키 확장, [spec/07](../spec/07-mypage.md)). **상황은 저장하지 않는다** — 추천 요청(RECOM-01)마다 고른다.

### Request

#### Header

```http
Content-Type: application/json
Authorization: Bearer {accessToken}
```

#### Path Variable

해당 없음.

#### Query Parameter

해당 없음.

#### Body

허용 키 7개 중 **최소 1개**. 누락 필드는 유지 ([API.md 1.6](../API.md)).

```json
{ "username": "루미", "heightCm": 172.5, "personalFit": "OVER", "personalColor": "AUTUMN_WARM" }
```

| 필드 | 타입 | 필수 | 설명 |
|---|---|---|---|
| `username` | String | N | 앞뒤 공백 제거 후 1~50자, 중복 허용 (#14) |
| `ageGroup` | `AgeGroup` | N | 4구간 (#68) |
| `heightCm` · `weightKg` | Number | N | [USER-02](user-onboarding.md) 와 같은 범위(키 100~250 · 몸무게 30~200) · 소수 둘째 자리까지. 값 비우기(미입력으로 되돌리기)는 미지원 — null 은 400 |
| `personalFit` | `Fit` | N | `SLIM` `STANDARD` `OVER` |
| `lookIds` | Integer[] | N | 보내면 전체 교체, [USER-02](user-onboarding.md) 와 같은 규칙(3개 이상 · 중복 없음 · 내 성별의 활성 사진). 서버가 `style` 벡터를 **새 사진 + 기존 좋아요를 포함해** 다시 계산하고(#93, -128 에서 확정) `onboarding_look_ids` 를 덮는다 |
| `personalColor` | `PersonalColor` | N | 재진단 결과 또는 직접 선택 (#57) |

### 처리 기준

- 사용자는 토큰에서 결정
- 허용 키 밖 필드(`email` · `gender` 등)가 오면 `400 VALIDATION_ERROR`
- `situations` 는 FE 호환을 위해 받기만 하고 **무시**한다 (저장 안 함, 400 아님). **예외:** `situations` 만 보낸 본문은 "최소 1개" 에 해당하지 않아도 `204` no-op
- 명시적 `null` 은 거부 — 일곱 키 모두 nullable 아님 ([API.md 1.6](../API.md))
- 온보딩 완료 전 호출은 `403 ONBOARDING_REQUIRED` (마이페이지가 온보딩 가드 뒤라 정상 흐름에선 발생 안 함). 400 은 `fields` 에 필드 · 사유 (빈 본문은 `body`)
- Transaction: 변경 필드 갱신 + 배열 교체가 한 트랜잭션

### Response

#### 204 No Content

본문 없음.

### Exception

| HTTP | Code | 조건 |
|---|---|---|
| `400` | `VALIDATION_ERROR` | 빈 본문 · 허용 키 밖 · 명시적 null · `lookIds` 3개 미만 · 중복 · 없는/비활성/다른 성별 사진 · enum 밖 값 · 없는 퍼스널 컬러 · 구 `styles` 키 |
| `401` | `UNAUTHORIZED` | 토큰 없음 · 만료 |
| `403` | `ONBOARDING_REQUIRED` | 온보딩 완료 전 |

### 프론트 처리

```text
변경 폼 저장 → 204 → 화면 상태 갱신(재조회 없이 입력값 반영)
400 → fields 의 사유를 해당 입력에 표시
```

### Backend 메모

```text
Transaction 범위: user/user_information 갱신 (lookIds 는 style 벡터 재계산 + onboarding_look_ids 전체 교체, #92)
멱등성 / 재전송 제한: 같은 본문 재호출은 같은 결과
외부 API: 없음
Index: PK 조회
```

### 테스트 체크리스트

- [x] 정상 요청 (단일 키 · 복수 키 · 배열 교체)
- [ ] 인증 실패 (인증 필요 API 만)
- [ ] 남의 리소스 접근 — 해당 없음 (본인 고정)
- [x] 잘못된 입력값 (빈 본문 · 허용 키 밖 · null · 중복)
- [ ] 데이터 없음 — 해당 없음
- [ ] 동일 요청 재전송
- [ ] 외부 API 실패 — 해당 없음
- [ ] Swagger 와 문서 일치
