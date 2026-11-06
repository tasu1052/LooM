# AUTH 세션 유지 (AUTH-06 · 07)

refresh token 으로 로그인을 14일 유지하고, 로그아웃으로 끊는다 (#87 #88). 공통 규칙은 [auth.md](auth.md), 도입 배경은 [plans/auth-refresh.md](../plans/auth-refresh.md).

## refresh 쿠키 공통

| 항목 | 기준 |
|---|---|
| 값 | 불투명 랜덤 32바이트 (base64url). JWT 아님. Redis 에 **SHA-256 hex** 만 키로 저장 (원문 저장 금지) |
| 발급 | AUTH-04 · AUTH-08(`LOGIN`) · AUTH-09 성공 응답에 새 family 로 `Set-Cookie`. **응답 body 에는 넣지 않는다** |
| 쿠키 | `loom_refresh={refreshToken}; Path=/api/auth; Max-Age=1209600; HttpOnly; Secure; SameSite=Strict`. 로그인 유지를 안 하면 `Max-Age` 가 없는 세션 쿠키 (#90) |
| 로그인 유지 | AUTH-04 · 08 · 09 의 `rememberMe`. `true` 면 14일, 없거나 `false` 면 브라우저를 끌 때까지. 선택값은 Redis 에 두고 재발급 때 이어받는다. 필드가 없는 기존 토큰은 14일로 본다 |
| 수명 | 14일. 재발급할 때마다 회전하고 만료는 **재발급 시각 + 14일** (슬라이딩) |
| family | 로그인 1회 = `family_id`(UUID) 1개. 회전해도 유지. 폐기는 family 단위 (로그아웃 · 재사용 탐지) |
| 출처 | 운영은 FE `https://loom.ai.kr` ↔ API `https://api.loom.ai.kr` — **교차 출처 · 같은 사이트**. `SameSite=Strict` 쿠키가 실린다. CORS `allowCredentials=true` + 허용 출처 정확히 지정, FE 는 AUTH-06 · 07 만 `credentials: 'include'` |
| 개발 | Vite `/api` 프록시로 동일 출처. http 라 `Secure` 는 프로필 설정 `loom.auth.refresh-cookie.secure=false` |
| CSRF | Spring `csrf` 는 끈 채로 둔다. 쿠키를 읽는 API 가 AUTH-06 · 07 둘뿐이고 `SameSite=Strict`. 2차 방어로 `X-Loom-Client: web` 헤더 필수 (커스텀 헤더 → 교차 출처는 preflight). CORS `allowedHeaders` 에 추가 |
| 전체 폐기 | AUTH-05 재설정 · USER-04 변경 성공 시 그 사용자의 family 를 **전부** 삭제 (비밀번호 커밋 직후) |
| 저장소 | **Redis** (#87). 만료는 TTL 로 자동 삭제 — 정리 배치 없음. 키는 아래 표 |

| Redis 키 | 값 | TTL |
|---|---|---|
| `refresh:{sha256}` | Hash `userId` · `familyId` · `remember`(로그인 유지) · `rotatedAt`(회전 시각, 없으면 미사용) | 14일 |
| `refresh-family:{familyId}` | `userId`. **이 키가 있어야 family 가 살아 있다.** 폐기 = 삭제 | 14일, 회전마다 연장 |
| `user-families:{userId}` | Set — 그 사용자의 familyId 들 (전체 폐기용) | 14일, 발급마다 연장 |

## AUTH-06 토큰 재발급

Method: `POST`
URI: `/api/auth/refresh`
Progress: `진행 중`
인증: `없음` (refresh 쿠키)
사용 화면: `전체 (앱 시작 · 보호 API 401 · 만료 60초 전)`

access(30분)가 만료되기 전이나 401 을 받은 뒤, 그리고 새 탭 · 브라우저 재시작으로 sessionStorage 가 비었을 때 로그인을 복원한다.

### Request

#### Header
```http
Cookie: loom_refresh={refreshToken}
X-Loom-Client: web
```

#### Path Variable

해당 없음

#### Query Parameter

해당 없음

#### Body

해당 없음

### 처리 기준

- 쿠키 · `X-Loom-Client` 헤더가 없으면 `401`
- `refresh:{sha256}` 조회. 없음(만료 포함) · `refresh-family:{familyId}` 없음(폐기) → `401` + 쿠키 삭제
- `HSETNX rotatedAt` 가 실패하면(이미 회전됨) **재사용**
  - 회전 후 **10초 이내**: `401` 만 응답, family 는 유지 (동시 요청 경합)
  - 10초 초과: 탈취로 보고 `refresh-family:{familyId}` 삭제 → `401` + 쿠키 삭제
- 사용자가 탈퇴(soft delete) → `401` + 쿠키 삭제
- 정상: `HSETNX rotatedAt = now` 성공 → 같은 family 로 새 `refresh:{sha256}` (TTL 14일) + family · user-families TTL 연장, 새 access 발급. 이전 키는 10초 유예 판단용으로 남겨 두고 TTL 로 사라진다

### Response

#### 200 OK

AUTH-04 와 같은 모양 + 새 `Set-Cookie`.

```json
{ "data": { "accessToken": "{accessToken}", "expiresIn": 1800, "onboardingCompleted": true } }
```

| 필드 | 타입 | 설명 |
|---|---|---|
| `accessToken` | String | 새 access JWT (30분) |
| `expiresIn` | Integer | 초. 1800 |
| `onboardingCompleted` | Boolean | AUTH-04 와 같다 |

### Exception

| HTTP | Code | 조건 |
|---|---|---|
| `401` | `UNAUTHORIZED` | 쿠키 · 헤더 없음, 없는 토큰, 만료, 폐기, 재사용, 탈퇴 회원 |

### 프론트 처리

```text
앱 시작: sessionStorage 에 access 가 없거나 만료 → AUTH-06 1회 → 200 signIn / 401 anonymous
보호 API 401 → AUTH-06 → 200 이면 원요청 1회 재시도 / 401 이면 signOut → 로그인
만료 60초 전 타이머 → AUTH-06 (signOut 대신)
single-flight: 탭 안은 진행 중 Promise 공유, 탭 사이는 navigator.locks('loom-refresh')
AUTH-06 자신의 401 에는 재발급을 다시 시도하지 않는다 (무한 반복 금지)
```

### Backend 메모

```text
Transaction 범위: DB 없음. 회전 판정은 HSETNX 한 번으로 원자적 (동시 요청 중 하나만 성공)
멱등성 / 재전송 제한: 같은 토큰 두 번째 요청은 재사용 규칙 (10초 유예)
외부 API: 해당 없음
Index: 해당 없음 (Redis 키 조회). 회원 정보만 users PK 조회
```

### 테스트 체크리스트

- [ ] 정상 요청 (200, 이전 키 rotatedAt, 새 키 TTL 14일, 새 쿠키 속성 HttpOnly · Path · Max-Age · SameSite)
- [ ] 인증 실패 (쿠키 없음 · 헤더 없음 · 만료 · 폐기 · 탈퇴 회원 → 401)
- [ ] 남의 리소스 접근 — 해당 없음 (쿠키가 곧 사용자)
- [ ] 잘못된 입력값 (형식이 깨진 쿠키 → 401)
- [ ] 데이터 없음 (DB 에 없는 토큰 → 401)
- [ ] 동일 요청 재전송 (10초 이내 family 유지 · 10초 후 family 폐기, `Clock` 고정)
- [ ] 외부 API 실패 — 해당 없음
- [ ] Swagger 와 문서 일치

## AUTH-07 로그아웃

Method: `POST`
URI: `/api/auth/logout`
Progress: `진행 중`
인증: `없음` (refresh 쿠키. access 가 만료돼도 로그아웃할 수 있어야 한다)
사용 화면: `마이페이지 · 헤더 로그아웃`

이 기기의 로그인(family)을 끊는다. 다른 기기는 유지된다.

### Request

#### Header
```http
Cookie: loom_refresh={refreshToken}
X-Loom-Client: web
```

#### Path Variable

해당 없음

#### Query Parameter

해당 없음

#### Body

해당 없음

### 처리 기준

- 쿠키의 `refresh-family:{familyId}` 를 삭제하고 `Max-Age=0` 쿠키로 덮어쓴다
- 쿠키가 없거나 무효 · 만료 · 이미 폐기여도 `204` (멱등). 헤더가 없어도 쿠키 삭제만 하고 `204`
- 이미 발급된 access 는 만료(최대 30분)까지 유효하다. 블랙리스트는 두지 않는다

### Response

#### 204 No Content

본문 없음. `Set-Cookie: loom_refresh=; Path=/api/auth; Max-Age=0; HttpOnly; Secure; SameSite=Strict`

### Exception

해당 없음 (항상 `204`)

### 프론트 처리

```text
로그아웃 버튼 → AUTH-07 → 결과와 상관없이 signOut → 로그인 화면
```

### Backend 메모

```text
Transaction 범위: DB 없음. Redis DEL 1회
멱등성 / 재전송 제한: 항상 204
외부 API: 해당 없음
Index: 해당 없음 (Redis 키)
```

### 테스트 체크리스트

- [ ] 정상 요청 (204, refresh-family 키 삭제, 쿠키 Max-Age=0, 이후 AUTH-06 401)
- [ ] 인증 실패 — 해당 없음 (쿠키 없어도 204)
- [ ] 남의 리소스 접근 — 다른 family(다른 기기)는 유지
- [ ] 잘못된 입력값 (깨진 쿠키 → 204)
- [ ] 데이터 없음 (없는 토큰 → 204)
- [ ] 동일 요청 재전송 (두 번째도 204)
- [ ] 외부 API 실패 — 해당 없음
- [ ] Swagger 와 문서 일치
