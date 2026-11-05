# AUTH 비밀번호 재설정 (AUTH-05)

공통 규칙(이메일 정규화 · 비밀번호 · 토큰)은 [auth.md](auth.md). 토큰 검증은 [auth-account.md](auth-account.md) AUTH-03 과 같다.

## AUTH-05 비밀번호 재설정

Method: `POST`
URI: `/api/auth/password-reset`
Progress: `진행 중`
인증: `없음` (verificationToken 으로 증명)
사용 화면: `비밀번호 찾기`

AUTH-01 · 02 를 purpose=PASSWORD_RESET 으로 마친 뒤 새 비밀번호를 넣을 때 (#16).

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
{ "email": "user@example.com", "newPassword": "{password}", "verificationToken": "{verificationToken}" }
```

| 필드 | 타입 | 필수 | 설명 |
|---|---|---|---|
| `email` | String | Y | 인증한 이메일 |
| `newPassword` | String | Y | 가입과 같은 규칙 |
| `verificationToken` | String | Y | AUTH-02 (purpose=PASSWORD_RESET) 응답값 |

### 처리 기준

- 토큰 검증은 AUTH-03 과 같고 purpose 만 `PASSWORD_RESET`. 아니면 `400 VERIFICATION_FAILED`
- 대상 사용자는 검증된 이메일로 서버가 찾는다 (userId 안 받음). 없거나 탈퇴 → `404 RESOURCE_NOT_FOUND`
- 소셜 회원(`users.provider` ≠ EMAIL) → `409 SOCIAL_ACCOUNT` (#86). 보통 AUTH-01 에서 먼저 막힌다
- `password_hash` 교체 + `consumed_at = now` 를 한 트랜잭션에서. 커밋 후 그 사용자의 refresh family 를 **전부** Redis 에서 삭제 (#87)
- 이미 발급된 accessToken 은 만료(최대 30분)까지 유효하다 (블랙리스트 없음)

### Response

#### 204 No Content

본문 없음.

### Exception

| HTTP | Code | 조건 |
|---|---|---|
| `400` | `VALIDATION_ERROR` | 이메일 · 새 비밀번호 형식 |
| `400` | `VERIFICATION_FAILED` | 토큰 무효 · 만료 · 재사용 |
| `404` | `RESOURCE_NOT_FOUND` | 사용자 없음 · 탈퇴 |
| `409` | `SOCIAL_ACCOUNT` | 소셜로 가입한 회원 |

### 프론트 처리

```text
204 → "비밀번호를 바꿨어요" → 로그인 화면
400 VERIFICATION_FAILED → 인증 단계로 되돌림
```

### Backend 메모

```text
Transaction 범위: 토큰 검증(행 잠금) + users.password_hash UPDATE + consumed_at
멱등성 / 재전송 제한: 같은 토큰 두 번째 요청 400
외부 API: 해당 없음
Index: users(email) UNIQUE
```

### 테스트 체크리스트

- [x] 정상 요청 (204, 새 비밀번호로 로그인 성공 · 이전 비밀번호 401)
- [x] 인증 실패 — 토큰 무효 400, SIGNUP 토큰으로 재설정 400
- [x] 남의 리소스 접근 — 다른 이메일 토큰 400
- [x] 잘못된 입력값 (새 비밀번호 규칙 위반)
- [x] 데이터 없음 (탈퇴 회원 404)
- [x] 동일 요청 재전송 (같은 토큰 400)
- [x] 외부 API 실패 — 해당 없음
- [ ] Swagger 와 문서 일치
