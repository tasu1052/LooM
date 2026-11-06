# AUTH 계정 (AUTH-03 · 04)
공통 규칙(이메일 정규화 · 비밀번호 · 토큰)은 [auth.md](auth.md).

## AUTH-03 회원가입

Method: `POST`
URI: `/api/auth/signup`
Progress: `진행 중`
인증: `없음` (verificationToken 으로 이메일 소유 증명)
사용 화면: `회원가입`

이메일 인증을 마친 뒤 비밀번호 · 닉네임 · 성별 · 연령대와 이용약관 동의를 제출한다 (#73·#75). 가입 후 자동 로그인하지 않는다 (#15).

### Request

#### Header
```http
Content-Type: application/json
```

#### Path Variable

해당 없음

#### Query Parameter

해당 없음

#### Body

```json
{
  "email": "user@example.com",
  "password": "{password}",
  "username": "지수",
  "gender": "FEMALE",
  "ageGroup": "EARLY_TWENTIES",
  "termsAgreed": true,
  "verificationToken": "{verificationToken}"
}
```

| 필드 | 타입 | 필수 | 설명 |
|---|---|---|---|
| `email` | String | Y | AUTH-01 · 02 와 같은 이메일 |
| `password` | String | Y | 8~64자, 영문 + 숫자 필수, 특수문자 허용 |
| `username` | String | Y | 닉네임 1~50자, 중복 허용 |
| `gender` | Gender | Y | MALE · FEMALE |
| `ageGroup` | AgeGroup | Y | API.md에 정의된 4구간 |
| `termsAgreed` | Boolean | Y | true 필수 |
| `verificationToken` | String | Y | AUTH-02 (purpose=SIGNUP) 응답값 |

### 처리 기준

- 형식 검사(이메일 · 비밀번호 규칙 · 닉네임 길이)를 먼저 하고, 그다음 토큰을 본다
- 토큰은 (email, SIGNUP) 의 최근 **확인된 · 미사용 · 미만료** 행의 `secret_hash` 와 HMAC 상수 시간 비교. 아니면 `400 VERIFICATION_FAILED`
- 이미 가입된 이메일 (`users.email` UNIQUE. USER-05 로 탈퇴한 이메일은 비어 있어 다시 가입할 수 있다, #89) → `409 EMAIL_ALREADY_EXISTS`. 동시 가입은 DB UNIQUE 위반을 잡아 같은 409
- 저장: `password_hash = BCrypt` · `role = USER` · `email_verified_at = now` · `onboarding_completed_at = null`
- 가입 시 `user_information`에 성별과 연령대를 저장한다. 약관 본문·버전 및 동의 이력 저장 방식은 TBD (#73).
- 성별·연령대 누락 또는 이용약관 미동의는 `400 VALIDATION_ERROR`로 거부한다.
- 같은 트랜잭션에서 verification 행 `consumed_at = now` → 토큰 재사용 불가
- 토큰을 응답하지 않는다 (#15)

### Response

#### 201 Created

```json
{ "data": { "userId": 1 } }
```

| 필드 | 타입 | 설명 |
|---|---|---|
| `userId` | Integer | 만든 사용자 ID |

### Exception

| HTTP | Code | 조건 |
|---|---|---|
| `400` | `VALIDATION_ERROR` | 이메일 · 비밀번호 · 닉네임 형식 (`fields` 에 사유) |
| `400` | `VERIFICATION_FAILED` | 토큰 없음 · 불일치 · 만료 · 재사용 · 다른 이메일의 토큰 |
| `409` | `EMAIL_ALREADY_EXISTS` | 이미 가입된 이메일 |

### 프론트 처리

```text
201 → "가입이 완료됐어요" → 로그인 화면 (이메일 채워서)
400 VERIFICATION_FAILED → 인증 단계로 되돌림 / 400 VALIDATION_ERROR → fields 를 각 Input error 로
409 → "이미 가입된 이메일이에요" + 로그인 링크
```

### Backend 메모

```text
Transaction 범위: 토큰 검증(행 잠금) + users INSERT + consumed_at 갱신
멱등성 / 재전송 제한: 같은 토큰 두 번째 요청은 consumed_at 때문에 400
외부 API: 해당 없음
Index: users(email) UNIQUE (V1 에 있음)
```

### 테스트 체크리스트

- [x] 정상 요청 (201, BCrypt 저장, consumed_at 기록)
- [x] 인증 실패 — 토큰 없음 · 불일치 · 만료 400
- [x] 남의 리소스 접근 — 다른 이메일로 발급된 토큰 400
- [x] 잘못된 입력값 (비밀번호 7자 · 숫자 없음 · 공백 포함, 닉네임 공백만)
- [x] 데이터 없음 — 해당 없음
- [x] 동일 요청 재전송 (같은 토큰 400, 가입된 이메일 409)
- [x] 외부 API 실패 — 해당 없음
- [ ] Swagger 와 문서 일치

## AUTH-04 로그인

Method: `POST`
URI: `/api/auth/login`
Progress: `진행 중`
인증: `없음`
사용 화면: `로그인`

이메일 · 비밀번호로 로그인. accessToken 과 온보딩 완료 여부를 준다.

### Request

#### Header
```http
Content-Type: application/json
```

#### Path Variable

해당 없음

#### Query Parameter

해당 없음

#### Body

```json
{ "email": "user@example.com", "password": "{password}", "rememberMe": true }
```

| 필드 | 타입 | 필수 | 설명 |
|---|---|---|---|
| `email` | String | Y | 정규화 후 조회 |
| `password` | String | Y | 형식 검사 없이 BCrypt 비교만 (규칙이 바뀌어도 기존 회원 로그인 가능) |
| `rememberMe` | Boolean | N | 로그인 유지. 기본 false ([auth-session.md](auth-session.md)) |

### 처리 기준

- 회원 없음 · 탈퇴(`deleted_at`) · 소셜 회원(`password_hash` NULL, #86) · 비밀번호 불일치 → 전부 `401 UNAUTHORIZED`, 같은 메시지 (사유 비노출)
- 회원이 없어도 BCrypt 비교를 한 번 해서 응답 시간 차이를 줄인다
- 성공: access JWT 30분 body + 새 family 의 refresh `Set-Cookie` ([auth-session.md](auth-session.md), #87). 실패 횟수 제한은 **TBD**

### Response

#### 200 OK

```json
{ "data": { "accessToken": "{accessToken}", "expiresIn": 1800, "onboardingCompleted": false } }
```

| 필드 | 타입 | 설명 |
|---|---|---|
| `accessToken` | String | `Authorization: Bearer {accessToken}` |
| `expiresIn` | Integer | 초. 1800 |
| `onboardingCompleted` | Boolean | `onboarding_completed_at` 이 있으면 true → FE 가 온보딩 · 홈 분기 |

### Exception

| HTTP | Code | 조건 |
|---|---|---|
| `400` | `VALIDATION_ERROR` | email · password 누락 · 이메일 형식 |
| `401` | `UNAUTHORIZED` | 회원 없음 · 탈퇴 · 소셜 회원 · 비밀번호 불일치 |

### 프론트 처리

```text
200 → session.signIn(data) (frontend-foundation.md) → onboardingCompleted 로 /onboarding 또는 /
401 → "이메일 또는 비밀번호를 확인해주세요" (폼 안에서 처리, 세션 폐기 아님)
```

### Backend 메모

```text
Transaction 범위: 읽기 전용
멱등성 / 재전송 제한: 해당 없음 (TBD: 실패 횟수 제한)
외부 API: 해당 없음
Index: users(email) UNIQUE
```

### 테스트 체크리스트

- [x] 정상 요청 (200, 토큰 sub = userId, onboardingCompleted 반영)
- [x] 인증 실패 (비밀번호 불일치 · 없는 이메일 · 탈퇴 회원 → 같은 401)
- [x] 남의 리소스 접근 — 해당 없음
- [x] 잘못된 입력값 (필드 누락)
- [x] 데이터 없음 — 없는 이메일 401
- [x] 동일 요청 재전송 — 해당 없음 (로그인은 매번 독립. 같은 초 안에는 같은 토큰이 나올 수 있음)
- [x] 외부 API 실패 — 해당 없음
- [ ] Swagger 와 문서 일치
