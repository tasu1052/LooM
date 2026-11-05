# USER 비밀번호 변경

색인 · 도메인 공통 규칙은 [user.md](user.md). 비밀번호 규칙은 [auth.md 도메인 공통 규칙](auth.md)을 그대로 쓴다.

## USER-04 비밀번호 변경

Method: `PUT`
URI: `/api/users/password`
Progress: `진행 중`
인증: `필요`
사용 화면: `마이페이지`

로그인한 사용자가 현재 비밀번호를 확인하고 새 비밀번호로 바꾼다. 비밀번호를 잊은 경우는 AUTH-05(재설정) 흐름.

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
{ "currentPassword": "{currentPassword}", "newPassword": "{newPassword}" }
```

| 필드 | 타입 | 필수 | 설명 |
|---|---|---|---|
| `currentPassword` | String | Y | 현재 비밀번호 |
| `newPassword` | String | Y | 8~64자, 영문 1 + 숫자 1 필수 (#13 #70, [auth.md](auth.md) 정규식) |

### 처리 기준

- 사용자는 토큰에서 결정
- 소셜 회원(`provider` ≠ EMAIL)은 비밀번호가 없어 `409 SOCIAL_ACCOUNT` — 현재 비밀번호 검사 전에 막는다 (#86). FE 는 USER-01 `provider` 로 메뉴를 숨긴다
- `currentPassword` 가 BCrypt 해시와 불일치하면 `401 UNAUTHORIZED` — 토큰 만료 401 과 code 를 구분하지 않는다 (FE 가 USER-01 재확인으로 구분, 아래 프론트 처리)
- `newPassword` 형식 위반은 `400 VALIDATION_ERROR`. 새 비밀번호가 현재 비밀번호와 같아도 허용한다
- 변경 후 기존 accessToken 폐기 정책 **미확정** ([spec/07](../spec/07-mypage.md), #53 보류) — 그 전까지 기존 토큰은 만료까지 유효
- 비밀번호 값은 로그 · 응답에 남기지 않는다

### Response

#### 204 No Content

본문 없음.

### Exception

| HTTP | Code | 조건 |
|---|---|---|
| `400` | `VALIDATION_ERROR` | 새 비밀번호 형식 위반 · 필수 누락 |
| `401` | `UNAUTHORIZED` | 토큰 없음 · 만료, 또는 현재 비밀번호 불일치 |
| `409` | `SOCIAL_ACCOUNT` | 소셜 회원 (비밀번호 없음) |

### 프론트 처리

```text
호출 시 signOutOnUnauthorized: false 필수 — 공통 client 의 401 자동 로그아웃을 끈다 (안 끄면 비밀번호 한 번 틀림 = 로그아웃)
저장 → 204 → "변경되었습니다" 안내
401 → USER-01 로 세션 생존 확인: 살아 있으면 "현재 비밀번호 불일치" 표시,
      USER-01 도 401 이면 세션 폐기 → 로그인 (features/mypage/api.ts 구현 기준)
```

### Backend 메모

```text
Transaction 범위: password_hash 갱신
멱등성 / 재전송 제한: 없음 (같은 요청 재전송 시 current 불일치로 401)
외부 API: 없음
Index: PK 조회
```

### 테스트 체크리스트

- [x] 정상 요청
- [x] 인증 실패 (인증 필요 API 만)
- [x] 남의 리소스 접근 — 해당 없음 (본인 고정)
- [x] 잘못된 입력값 (형식 위반 · 누락)
- [x] 데이터 없음 — 해당 없음
- [x] 동일 요청 재전송 (변경 후 재전송 → 401)
- [x] 외부 API 실패 — 해당 없음
- [ ] Swagger 와 문서 일치
