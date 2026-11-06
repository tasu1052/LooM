# USER 회원 탈퇴

색인 · 도메인 공통 규칙은 [user.md](user.md). 결정은 DECISIONS #89.

## USER-05 회원 탈퇴

Method: `DELETE`
URI: `/api/users`
Progress: `진행 중`
인증: `필요`
사용 화면: `마이페이지`

회원의 데이터를 지운다. 같은 이메일 · 같은 소셜 계정으로 새로 가입할 수 있다.

### Request

#### Header

```http
Authorization: Bearer {accessToken}
```

#### Body

해당 없음. 소셜 회원은 비밀번호가 없어 비밀번호를 다시 묻지 않고, 화면의 확인 팝업으로 통일한다.

### 처리 기준

한 트랜잭션에서:

- `users` 행은 남기고(soft delete) 식별 값을 덮어쓴다. 탈퇴 기록만 남는다

| 칸 | 탈퇴 후 |
|---|---|
| `email` | `deleted-{userId}@deleted.invalid` |
| `username` | `탈퇴한 사용자` |
| `password_hash` | 이메일 회원 `WITHDRAWN` (로그인 불가), 소셜 회원 NULL 유지 |
| `provider_user_id` | 소셜 회원 `deleted-{userId}`, 이메일 회원 NULL 유지 |
| `deleted_at` | 탈퇴 시각 |

- 그 회원의 데이터를 삭제한다: `user_information` · `personal_color_diagnoses` · `recommendations` · `recommendation_feedback` · `closet_clothes` · `closet_outfits` · `cody`
- 그 이메일의 `email_verifications` 행을 삭제한다
- 공용 상품 `clothes` 는 지우지 않는다

커밋 뒤 그 사용자의 refresh 를 전부 폐기한다 ([auth-session.md](auth-session.md)). 이미 발급된 access 는 만료(최대 30분)까지 살아 있지만, 회원을 조회하는 API 는 `401` 을 준다.

### Response

#### 204 No Content

본문 없음. `Set-Cookie: loom_refresh=; Path=/api/auth; Max-Age=0; HttpOnly; Secure; SameSite=Strict`

### Exception

| HTTP | Code | 조건 |
|---|---|---|
| `401` | `UNAUTHORIZED` | 토큰 없음 · 만료, 이미 탈퇴 |

### 프론트 처리

```text
회원 탈퇴 버튼 → 확인 팝업 → USER-05 (credentials include) → 세션 비움 → 로그인 화면
실패 → 팝업에 오류, 세션 유지
```

### Backend 메모

```text
Transaction 범위: users 갱신 + 회원 데이터 · email_verifications 삭제. refresh 폐기는 AFTER_COMMIT
멱등성 / 재전송 제한: 두 번째 요청은 401
외부 API: 해당 없음. 제공자 연결 해제는 하지 않는다
```

### 테스트 체크리스트

- [x] 정상 요청 (204, 쿠키 삭제, 개인정보 덮어쓰기, 회원 데이터 · email_verifications 삭제)
- [x] 다른 회원 데이터 · 공용 상품은 유지
- [x] 인증 실패 (토큰 없음, 이미 탈퇴 401)
- [ ] 남의 리소스 접근 — 해당 없음 (토큰의 사용자만)
- [ ] 잘못된 입력값 — 해당 없음
- [x] 동일 요청 재전송 (두 번째 401)
- [x] 재가입 (같은 이메일 사용 가능, 같은 소셜 계정은 SIGNUP_REQUIRED)
- [x] 모든 기기 refresh 폐기
- [ ] Swagger 와 문서 일치
