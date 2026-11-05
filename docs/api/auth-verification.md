# AUTH 이메일 인증 (AUTH-01 · 02)

공통 규칙(이메일 정규화 · 코드 · 토큰 · 메일)은 [auth.md](auth.md). 회원가입과 비밀번호 재설정이 같이 쓴다 (#16).

## AUTH-01 인증 이메일 요청

Method: `POST`
URI: `/api/auth/email-verifications`
Progress: `진행 중`
인증: `없음`
사용 화면: `회원가입` · `비밀번호 찾기`

이메일을 입력하고 [인증번호 받기]를 누를 때. 6자리 코드를 메일로 보낸다.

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
{ "email": "user@example.com", "purpose": "SIGNUP" }
```

| 필드 | 타입 | 필수 | 설명 |
|---|---|---|---|
| `email` | String | Y | 이메일. 정규화 후 처리 |
| `purpose` | `VerificationPurpose` | Y | `SIGNUP` · `PASSWORD_RESET` |

### 처리 기준

- `SIGNUP` + 이미 가입된 이메일(탈퇴 포함) → `409 EMAIL_ALREADY_EXISTS`
- `PASSWORD_RESET` + 가입되지 않은 이메일 → `404 RESOURCE_NOT_FOUND` (#70). 탈퇴(soft delete) 회원도 미가입으로 본다
- `PASSWORD_RESET` + 소셜 회원 → `409 SOCIAL_ACCOUNT`, 메일 안 보냄. message 에 가입 방식 ("카카오로 가입된 계정이에요. 카카오로 로그인해 주세요", #86)
- 같은 (email, purpose) 의 마지막 요청이 60초 안이면 `429 RATE_LIMITED`. 응답 전에 검사하고 행을 만들지 않는다
- 통과하면 이전에 발급한 미사용 코드는 `expires_at = now` 로 끝내고, 새 행을 만든다: `secret_hash = HMAC(code)` · `expires_at = now + 5분` · `attempt_count = 0`
- 메일은 트랜잭션 커밋 **후** 비동기로 보낸다. 발송 실패는 응답을 바꾸지 않고 로그만 남긴다 → 사용자는 60초 뒤 재요청
- 로그에 코드 금지. 자동 테스트(test 프로필)만 메일 대신 로그로 코드를 출력한다 (#76)

### Response

#### 202 Accepted

```json
{ "data": { "expiresIn": 300 } }
```

| 필드 | 타입 | 설명 |
|---|---|---|
| `expiresIn` | Integer | 코드 유효 시간(초). 항상 300 |

### Exception

| HTTP | Code | 조건 |
|---|---|---|
| `400` | `VALIDATION_ERROR` | 이메일 형식 오류 · purpose 누락 · 값 오류 |
| `404` | `RESOURCE_NOT_FOUND` | PASSWORD_RESET 인데 미가입 이메일 |
| `409` | `EMAIL_ALREADY_EXISTS` | SIGNUP 인데 가입된 이메일 |
| `409` | `SOCIAL_ACCOUNT` | PASSWORD_RESET 인데 소셜로 가입한 회원 |
| `429` | `RATE_LIMITED` | 60초 안 재요청 |

### 프론트 처리

```text
요청 → 202 → 코드 입력칸 + expiresIn 타이머, [재요청] 60초 비활성
409 → "이미 가입된 이메일이에요" + 로그인 링크 / 404 → "가입되지 않은 이메일이에요"
429 → "잠시 후 다시 시도해주세요" (남은 시간은 FE 타이머 기준)
```

### Backend 메모

```text
Transaction 범위: 가입 여부 확인 + 이전 코드 만료 + 새 행 저장. 메일은 AFTER_COMMIT 이벤트 + @Async
멱등성 / 재전송 제한: (email, purpose) 최신 created_at 기준 60초. 동시 요청 2건은 둘 다 통과할 수 있음 — 허용 (최신 코드만 유효)
외부 API: Gmail SMTP (spring-boot-starter-mail). 타임아웃 connection · read 5초
Index: email_verifications (email, purpose, created_at DESC) — V4 마이그레이션에서 추가
```

### 테스트 체크리스트

- [x] 정상 요청 (SIGNUP · PASSWORD_RESET 각각 202, 행 저장 · 평문 코드 없음)
- [x] 인증 실패 — 해당 없음 (공개 API)
- [x] 남의 리소스 접근 — 해당 없음
- [x] 잘못된 입력값 (이메일 형식, purpose 누락)
- [x] 데이터 없음 (PASSWORD_RESET 미가입 404)
- [x] 동일 요청 재전송 (60초 안 429, 60초 뒤 202 + 이전 코드 무효)
- [x] 외부 API 실패 (메일 실패해도 202)
- [ ] Swagger 와 문서 일치 — Swagger(springdoc) 미도입, 도입 후 확인

## AUTH-02 인증 코드 확인

Method: `POST`
URI: `/api/auth/email-verifications/confirm`
Progress: `진행 중`
인증: `없음`
사용 화면: `회원가입` · `비밀번호 찾기`

메일로 받은 6자리 코드를 입력하고 [확인]을 누를 때. 맞으면 가입 · 재설정에 쓸 verificationToken 을 준다.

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
{ "email": "user@example.com", "purpose": "SIGNUP", "code": "123456" }
```

| 필드 | 타입 | 필수 | 설명 |
|---|---|---|---|
| `email` | String | Y | AUTH-01 과 같은 이메일 |
| `purpose` | `VerificationPurpose` | Y | AUTH-01 과 같은 purpose |
| `code` | String | Y | 숫자 6자리 (`^\d{6}$`) |

### 처리 기준

- (email, purpose) 의 **가장 최근** 행만 본다. 없거나 `expires_at` 지남 · 이미 확인됨 · `attempt_count >= 5` → `400 VERIFICATION_FAILED`
- 코드는 HMAC 끼리 상수 시간 비교. 틀리면 `attempt_count + 1` 저장 후 `400 VERIFICATION_FAILED`. 5번째로 틀리면 그 코드는 끝 — 새로 요청해야 한다
- 맞으면 `verified_at = now`, 새 verificationToken 을 만들어 `secret_hash = HMAC(token)` · `expires_at = now + 10분` 으로 바꾼다 (#71)
- 남은 시도 횟수는 응답에 넣지 않는다 (TBD — 화면에서 필요하면 추가)

### Response

#### 200 OK

```json
{ "data": { "verificationToken": "{verificationToken}", "expiresIn": 600 } }
```

| 필드 | 타입 | 설명 |
|---|---|---|
| `verificationToken` | String | 일회용. AUTH-03 · 05 에 그대로 보낸다 |
| `expiresIn` | Integer | 토큰 유효 시간(초). 항상 600 |

### Exception

| HTTP | Code | 조건 |
|---|---|---|
| `400` | `VALIDATION_ERROR` | 형식 오류 (code 가 숫자 6자리 아님 등) |
| `400` | `VERIFICATION_FAILED` | 코드 불일치 · 만료 · 5회 초과 · 요청 기록 없음 |

### 프론트 처리

```text
200 → 토큰을 메모리에만 보관(영속 저장 금지, #66) → 비밀번호 · 닉네임 단계
400 VERIFICATION_FAILED → "인증번호가 맞지 않거나 만료되었어요" + [재요청]
```

### Backend 메모

```text
Transaction 범위: 행 조회(비관적 잠금 SELECT … FOR UPDATE) + attempt_count 또는 verified/토큰 갱신
멱등성 / 재전송 제한: 같은 코드로 두 번 확인하면 두 번째는 verified_at 이 있어 400
외부 API: 해당 없음
Index: AUTH-01 과 같은 (email, purpose, created_at DESC)
```

### 테스트 체크리스트

- [x] 정상 요청 (200, verified_at · 토큰 HMAC 저장, 응답 토큰 평문은 DB 에 없음)
- [x] 인증 실패 — 해당 없음 (공개 API)
- [x] 남의 리소스 접근 — 다른 이메일 · purpose 의 코드로 확인 시 400
- [x] 잘못된 입력값 (code 5자리 · 문자)
- [x] 데이터 없음 (요청 기록 없음 400)
- [x] 동일 요청 재전송 (확인된 코드 재사용 400, 5회 실패 후 맞는 코드도 400, 만료 400)
- [x] 외부 API 실패 — 해당 없음
- [ ] Swagger 와 문서 일치 — Swagger(springdoc) 미도입, 도입 후 확인
