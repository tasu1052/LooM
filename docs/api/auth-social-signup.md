# AUTH 소셜 첫 가입 (AUTH-09)

소셜 공통 규칙(번호표 · 이메일 · 계정 연결)은 [auth-social.md](auth-social.md), 쿠키는 [auth-session.md](auth-session.md).

## AUTH-09 소셜 첫 가입

Method: `POST`
URI: `/api/auth/oauth/signup`
Progress: `진행 중`
인증: `없음` (signupToken 으로 증명)
사용 화면: `소셜 첫 가입 추가 정보`

AUTH-08 이 `SIGNUP_REQUIRED` 를 준 뒤 닉네임 · 성별 · 연령대 · 약관 동의를 받아 가입하고 바로 로그인한다 (#74 #85).

### Request

#### Header
```http
Content-Type: application/json
```

#### Path Variable

해당 없음 (`signup` 은 provider 가 아니다. provider 는 번호표에 결속)

#### Query Parameter

해당 없음

#### Body

```json
{ "signupToken": "{signupToken}", "username": "루미", "gender": "FEMALE", "ageGroup": "EARLY_TWENTIES", "termsAgreed": true, "rememberMe": true }
```

| 필드 | 타입 | 필수 | 설명 |
|---|---|---|---|
| `signupToken` | String | Y | AUTH-08 응답값 |
| `username` | String | Y | AUTH-03 과 같은 규칙 ([auth.md](auth.md)) |
| `gender` | `Gender` | Y | |
| `ageGroup` | `AgeGroup` | Y | |
| `termsAgreed` | Boolean | Y | `true` 만 (#75) |
| `rememberMe` | Boolean | N | 로그인 유지. 기본 false ([auth-session.md](auth-session.md)) |

### 처리 기준

- 번호표: Redis `GETDEL oauth-signup:{sha256}` 로 꺼내면서 지운다 (1회용, 동시 요청 중 하나만 성공). 없음(만료 · 재사용 포함) → `400 OAUTH_SIGNUP_TOKEN_INVALID`
- 한 트랜잭션: 같은 이메일 · 같은 (provider, provider_user_id) 재확인 (있으면 `409`) → `users`(provider · provider_user_id · `password_hash` NULL · `email_verified_at = now`) + `user_information`(gender · age_group) INSERT. 입력값 검증(400)은 번호표를 꺼내기 **전에** 해서 형식 오류로 번호표가 사라지지 않게 한다
- 가입 즉시 로그인: access + refresh 쿠키. 이메일 가입(#15)과 다르다

### Response

#### 201 Created

```json
{ "data": { "accessToken": "{accessToken}", "expiresIn": 1800, "onboardingCompleted": false } }
```

| 필드 | 타입 | 설명 |
|---|---|---|
| `accessToken` · `expiresIn` | | AUTH-04 와 같다 |
| `onboardingCompleted` | Boolean | 항상 false → 온보딩으로 |

### Exception

| HTTP | Code | 조건 |
|---|---|---|
| `400` | `VALIDATION_ERROR` | 필드 누락 · 형식 · `termsAgreed` false |
| `400` | `OAUTH_SIGNUP_TOKEN_INVALID` | 번호표 없음 · 만료 · 재사용 |
| `409` | `EMAIL_ALREADY_EXISTS` | 번호표 발급 후 같은 이메일 · 같은 제공자 계정이 먼저 가입됨 |

### 프론트 처리

```text
201 → signIn → /onboarding
400 OAUTH_SIGNUP_TOKEN_INVALID → "시간이 지나 다시 로그인해 주세요" → 로그인 화면
signupToken 없이 진입 → 로그인 화면
```

### Backend 메모

```text
Transaction 범위: 중복 재확인 + users · user_information INSERT (번호표 GETDEL 은 그 직전)
멱등성 / 재전송 제한: 같은 번호표 두 번째 요청 400
외부 API: 해당 없음
Index: users(email) UNIQUE · users(provider, provider_user_id) UNIQUE
```

### 테스트 체크리스트

- [ ] 정상 요청 (201, users · user_information 행, password_hash NULL, 쿠키)
- [ ] 인증 실패 (번호표 무효 · 만료 400)
- [ ] 남의 리소스 접근 — 해당 없음
- [ ] 잘못된 입력값 (필드 누락, termsAgreed false)
- [ ] 데이터 없음 (없는 번호표 400)
- [ ] 동일 요청 재전송 (같은 번호표 두 번째 400, 동시 가입 409)
- [ ] 외부 API 실패 — 해당 없음
- [ ] Swagger 와 문서 일치
