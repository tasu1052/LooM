# API 명세 작업 가이드

> 공통 계약(응답 구조 · 인증 · Enum · ErrorCode · 활성 API 목록)은 [../API.md](../API.md).
> 이 문서는 **어떤 형식으로** 쓰는지만 다룹니다.

## 파일 규칙

- 도메인 하나 = `docs/api/<domain>.md` 하나 (`auth.md` `user.md` `rec.md` `closet.md` `outfit.md` `color.md` `tryon.md`)
- 파일이 **200줄을 넘으면** 하위 도메인으로 나눈다 (`rec.md` 가 색인, 상세는 `rec-item.md` `rec-set.md`). 기준은 API 개수가 아니라 줄 수
- 도메인 파일 맨 위에 담당 API 표, 맨 아래에 `## 체크리스트`
- 실제 토큰 · API Key 금지. `{accessToken}` 같은 변수명
- 아직 정하지 않은 값은 `TBD`. 추측하지 않는다

## 상세 명세 템플릿

API 하나당 아래 블록 하나. **절을 생략하지 않는다.** 해당 없으면 "해당 없음".

````markdown
## AUTH-01 인증 이메일 요청

Method: `POST`
URI: `/api/auth/email-verifications`
Progress: `시작 전`
인증: `없음`
사용 화면: `회원가입`

이 API 가 어떤 사용자 행동에서 쓰이는지 한두 문장.

### Request

#### Header
```http
Content-Type: application/json
```

#### Path Variable

| 필드 | 타입 | 필수 | 설명 |
|---|---|---|---|

#### Query Parameter

| 필드 | 타입 | 필수 | 기본값 | 설명 |
|---|---|---|---|---|

#### Body

```json
{ "email": "user@example.com" }
```

| 필드 | 타입 | 필수 | 설명 |
|---|---|---|---|
| `email` | String | Y | 가입할 이메일 |

### 처리 기준

- 권한 · 소유권 검사
- 중복 요청 정책 (재전송 제한, 멱등성)
- 외부 API(메일 · AI · 데카르트) 실패 시 정책
- Transaction 범위

### Response

#### 202 Accepted

성공은 `{ "data": … }` 래핑, 본문 없는 성공은 `204` ([API.md 1.2](../API.md)).

```json
{
  "data": { "expiresIn": 300 }
}
```

| 필드 | 타입 | 설명 |
|---|---|---|
| `expiresIn` | Integer | 인증 코드 유효 시간(초) |

### Exception

오류 형식은 `{ "error": { "code", "message", "fields" }, "requestId" }` ([API.md 1.2](../API.md)). 코드는 [API.md 5장](../API.md) 값만.

| HTTP | Code | 조건 |
|---|---|---|
| `400` | `VALIDATION_ERROR` | 이메일 형식 오류 |
| `429` | `RATE_LIMITED` | 재전송 60초 제한 |

### 프론트 처리

```text
이메일 입력 → 요청 → 성공 시 코드 입력 화면 + 타이머(expiresIn)
409 → "이미 가입된 이메일" 안내 + 로그인 링크
```

### Backend 메모

```text
Transaction 범위:
멱등성 / 재전송 제한:
외부 API:
Index:
```

### AI 메모

> AI 를 쓰지 않는 API 는 이 절을 삭제한다.

```text
모델 · 버전:
입력:
출력:
Timeout · Fallback:
```

### 테스트 체크리스트

- [ ] 정상 요청
- [ ] 인증 실패 (인증 필요 API 만)
- [ ] 남의 리소스 접근
- [ ] 잘못된 입력값
- [ ] 데이터 없음
- [ ] 동일 요청 재전송
- [ ] 외부 API 실패
- [ ] Swagger 와 문서 일치
````

## 도메인 파일 꼬리

```markdown
## 체크리스트

- [ ] 담당 API 전부 위 템플릿으로 작성
- [ ] URI · Method 가 `docs/API.md` 3장과 일치
- [ ] Enum · ErrorCode 가 `docs/API.md` 4·5장 값만 사용
- [ ] 다른 도메인이 의존하는 필드명 충돌 없음
```
