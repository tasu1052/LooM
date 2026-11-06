# AUTH 소셜 로그인 (AUTH-08)

카카오 · 구글 · 네이버 (#83~#86). 화면 흐름은 [spec/01-auth.md](../spec/01-auth.md), 공통 규칙은 [auth.md](auth.md), 쿠키는 [auth-session.md](auth-session.md), 첫 가입 AUTH-09 는 [auth-social-signup.md](auth-social-signup.md).

## 소셜 공통

| 항목 | 기준 |
|---|---|
| 흐름 | FE 가 제공자 로그인 화면으로 보내고 **FE 콜백** `{origin}/oauth/callback/{provider}` 이 code 를 받는다 → AUTH-08 로 전달 → BE 가 code 를 제공자 토큰으로 바꿔 사용자 정보를 읽는다 (#83) |
| redirect_uri | dev `http://localhost:5173/oauth/callback/{provider}` · prod `https://loom.ai.kr/oauth/callback/{provider}`. BE 는 환경변수 값으로 교환하고 FE 와 **글자 하나까지** 같아야 한다 |
| state | FE 가 랜덤 생성 → sessionStorage → 콜백에서 비교. 불일치면 AUTH-08 을 부르지 않는다. 네이버는 토큰 교환에 필요해 BE 로도 보낸다 |
| 비밀값 | `KAKAO_*` · `GOOGLE_*` · `NAVER_*` `CLIENT_ID` · `CLIENT_SECRET` 는 BE 환경변수만. FE 는 `VITE_*_CLIENT_ID` 만 (공개값) |
| 회원 식별 | `(users.provider, users.provider_user_id)` UNIQUE. 이메일은 식별에 쓰지 않는다 (#84) |
| 이메일 | 필수. 제공자가 **인증한** 이메일만 (구글 `email_verified` · 카카오 `is_email_valid` + `is_email_verified`). 네이버는 인증 여부 값을 주지 않아 이메일이 있으면 인증으로 본다. 정규화는 [auth.md](auth.md) 와 같다 |
| 계정 연결 | 없음. 같은 이메일이 다른 방식(이메일 · 다른 제공자)으로 가입돼 있으면 `409` (#84) |
| signupToken | 랜덤 32바이트(base64url). Redis `oauth-signup:{sha256}` → provider · provider_user_id · email · suggestedUsername, **TTL 10분 · 1회용** (#85). 같은 제공자 계정의 앞 번호표는 `oauth-signup-active:{provider}:{providerUserId}` 로 찾아 지운다 |
| 소셜 회원 비밀번호 | 없음 (`password_hash` NULL). AUTH-04 `401`, AUTH-01(PASSWORD_RESET) · AUTH-05 · USER-04 `409 SOCIAL_ACCOUNT` (#86) |

## AUTH-08 소셜 로그인

Method: `POST`
URI: `/api/auth/oauth/{provider}`
Progress: `진행 중`
인증: `없음`
사용 화면: `소셜 로그인 콜백`

콜백 화면이 받은 code 로 로그인하거나, 처음 온 사용자에게 가입용 signupToken 을 준다.

### Request

#### Header
```http
Content-Type: application/json
```

#### Path Variable

| 필드 | 타입 | 필수 | 설명 |
|---|---|---|---|
| `provider` | String | Y | `kakao` · `google` · `naver` (소문자, `AuthProvider` 의 EMAIL 제외 값) |

#### Query Parameter

해당 없음

#### Body

```json
{ "code": "{authorizationCode}", "state": "{state}", "rememberMe": true }
```

| 필드 | 타입 | 필수 | 설명 |
|---|---|---|---|
| `code` | String | Y | 제공자가 콜백에 준 일회용 code |
| `state` | String | 네이버만 Y | 콜백의 state. 카카오 · 구글은 무시 |
| `rememberMe` | Boolean | N | 로그인 유지. 기본 false ([auth-session.md](auth-session.md)) |

### 처리 기준

- code 교환 → 사용자 정보. 제공자 4xx → `400 OAUTH_CODE_INVALID`, 5xx · 타임아웃(5초) → `503 OAUTH_PROVIDER_UNAVAILABLE`
- `(provider, provider_user_id)` 회원이 있으면 로그인. USER-05 로 탈퇴한 회원은 회원번호가 덮어써져 여기에 걸리지 않고 첫 가입으로 간다 (#89)
- 없으면
  - 이메일 없음 · 미인증 → `400 OAUTH_EMAIL_REQUIRED`
  - 같은 이메일 회원 존재 → `409 EMAIL_ALREADY_EXISTS`. message 에 가입 방식 ("이미 카카오로 가입된 이메일이에요")
  - 그 외 → signupToken 발급. 같은 (provider, provider_user_id) 의 미사용 번호표는 Redis 에서 지운다 (새 번호표를 먼저 저장한 뒤 앞 번호표 삭제)
- 제공자 access token 은 저장하지 않는다 (사용자 정보 1회 조회 후 버림)

### Response

#### 200 OK

기존 회원 — AUTH-04 와 같은 필드 + refresh `Set-Cookie`:

```json
{ "data": { "status": "LOGIN", "accessToken": "{accessToken}", "expiresIn": 1800, "onboardingCompleted": true } }
```

처음 온 사용자 — 쿠키 없음:

```json
{ "data": { "status": "SIGNUP_REQUIRED", "signupToken": "{signupToken}", "email": "user@example.com", "suggestedUsername": "루미" } }
```

| 필드 | 타입 | 설명 |
|---|---|---|
| `status` | `OAuthLoginStatus` | `LOGIN` · `SIGNUP_REQUIRED` |
| `accessToken` · `expiresIn` · `onboardingCompleted` | | `LOGIN` 일 때만. AUTH-04 와 같다 |
| `signupToken` | String | `SIGNUP_REQUIRED` 일 때만. AUTH-09 에 그대로 |
| `email` | String | `SIGNUP_REQUIRED` 일 때만. 가입 화면 표시용 (수정 불가) |
| `suggestedUsername` | String \| null | 제공자 닉네임. 없으면 null (네이버는 받지 않음). 닉네임 칸 기본값 |

### Exception

| HTTP | Code | 조건 |
|---|---|---|
| `400` | `VALIDATION_ERROR` | code 누락, 네이버인데 state 누락 |
| `400` | `OAUTH_CODE_INVALID` | code 만료 · 재사용 · 위조, redirect_uri 불일치 |
| `400` | `OAUTH_EMAIL_REQUIRED` | 이메일 미동의 · 미인증 (첫 가입일 때만) |
| `404` | `RESOURCE_NOT_FOUND` | 지원하지 않는 provider |
| `409` | `EMAIL_ALREADY_EXISTS` | 같은 이메일이 다른 방식으로 가입됨 |
| `503` | `OAUTH_PROVIDER_UNAVAILABLE` | 제공자 장애 · 타임아웃 |

### 프론트 처리

```text
콜백: error 파라미터(사용자 취소) → 로그인 / state 불일치 → 로그인 + 오류 안내
LOGIN → signIn → onboardingCompleted 로 /onboarding 또는 /home
SIGNUP_REQUIRED → 소셜 가입 화면 (signupToken · email · suggestedUsername 은 화면 state, URL 금지)
409 → message 표시 + 로그인 화면 / 400 OAUTH_EMAIL_REQUIRED → "이메일 제공에 동의해 주세요" / 400 · 503 → 다시 시도
```

### Backend 메모

```text
Transaction 범위: 제공자 호출은 트랜잭션 밖. 이후 users 조회(읽기) + Redis 번호표 저장 (또는 refresh 발급)
멱등성 / 재전송 제한: 같은 code 재전송은 제공자가 거절 → 400
외부 API: kauth.kakao.com · kapi.kakao.com / oauth2.googleapis.com / nid.naver.com · openapi.naver.com. 타임아웃 5초, 재시도 없음
Index: users(provider, provider_user_id) UNIQUE
```

### 테스트 체크리스트

- [ ] 정상 요청 (기존 회원 LOGIN + 쿠키, 처음 온 사용자 SIGNUP_REQUIRED + Redis 번호표 TTL 10분)
- [ ] 인증 실패 — 해당 없음 (탈퇴 회원은 첫 가입으로 간다, #89)
- [ ] 남의 리소스 접근 — 해당 없음
- [ ] 잘못된 입력값 (code 누락, 네이버 state 누락, 없는 provider 404)
- [ ] 데이터 없음 (이메일 없음 · 미인증 400)
- [ ] 동일 요청 재전송 (같은 사용자 두 번째 번호표 → 앞 번호표 무효)
- [ ] 외부 API 실패 (제공자 4xx → 400, 5xx · 타임아웃 → 503, 목 서버)
- [ ] Swagger 와 문서 일치
