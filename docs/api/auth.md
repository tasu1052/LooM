# AUTH 인증

화면 흐름은 [spec/01-auth.md](../spec/01-auth.md), 공통 계약은 [API.md](../API.md). 200줄 규칙으로 상세를 셋으로 나눴다.

| ID | API | Method | URI | 인증 | 상세 |
|---|---|---|---|---|---|
| AUTH-01 | 인증 이메일 요청 | `POST` | `/api/auth/email-verifications` | 없음 | [auth-verification.md](auth-verification.md) |
| AUTH-02 | 인증 코드 확인 → verificationToken | `POST` | `/api/auth/email-verifications/confirm` | 없음 | [auth-verification.md](auth-verification.md) |
| AUTH-03 | 회원가입 | `POST` | `/api/auth/signup` | 없음 | [auth-account.md](auth-account.md) |
| AUTH-04 | 로그인 | `POST` | `/api/auth/login` | 없음 | [auth-account.md](auth-account.md) |
| AUTH-05 | 비밀번호 재설정 | `POST` | `/api/auth/password-reset` | 없음 | [auth-password.md](auth-password.md) |
| AUTH-06 · 07 | 토큰 재발급 · 로그아웃 | | | | **보류** (#53) |

## 도메인 공통 규칙

| 항목 | 기준 |
|---|---|
| 이메일 정규화 | 앞뒤 공백 제거 + 소문자. 저장 · 조회 · 중복 검사 모두 정규화한 값으로 (`User@Loom.style` = `user@loom.style`). 형식은 `@Email`, 최대 254자 |
| 비밀번호 | 8~64자, **영문 1자 이상 + 숫자 1자 이상 필수**, 특수문자 허용(필수 아님). 공백 · 한글 등 ASCII 출력 문자 밖은 금지 (#13 #70). 정규식 `^(?=.*[A-Za-z])(?=.*\d)[\x21-\x7E]{8,64}$`. BCrypt 저장 |
| 닉네임(`username`) | 앞뒤 공백 제거 후 1~50자 (`users.username` VARCHAR(50)). 중복 허용 (#14). 최소 · 최대 길이 화면 기준은 **TBD** |
| 인증 코드 | 6자리 숫자, 유효 5분, 재요청 60초, 실패 5회면 무효 (#12). 평문 저장 금지 — 서버 비밀키 HMAC-SHA256 을 `email_verifications.secret_hash` 에 |
| verificationToken | AUTH-02 성공 시 발급하는 **일회용 랜덤 토큰**(32바이트, base64url). 유효 10분 (#71). 같은 행의 `secret_hash` 를 토큰 HMAC 으로 교체하고, 가입 · 재설정에 쓰면 `consumed_at` 기록. 이메일 · purpose · verificationId 에 결속 |
| accessToken | JWT HS256, `sub`=userId, `role` 클레임, 30분. refresh 없음 (#53). 검증 · 401 처리는 S15P31A104-34 |
| 메일 발송 | Gmail SMTP, 발신 계정은 환경변수 (#17). **dev · prod 모두 실제 발송, 자동 테스트만 로그 출력** (#76). 발송은 커밋 후 비동기 — 응답은 접수(202)만 뜻한다 |
| 비밀값 | `JWT_SECRET` · `VERIFICATION_SECRET` · `MAIL_USERNAME` · `MAIL_PASSWORD` 는 환경변수만. 로그 · 응답에 코드 · 토큰 · 비밀번호를 남기지 않는다 (자동 테스트의 메일 대체 로그만 예외) |

## 이 도메인의 ErrorCode

[API.md 5장](../API.md)에 함께 등록.

| HTTP | Code | 쓰는 곳 |
|---|---|---|
| `400` | `VALIDATION_ERROR` | 형식 오류 전부 (`fields` 에 필드 · 사유) |
| `400` | `VERIFICATION_FAILED` | 인증 코드 불일치 · 만료 · 5회 초과, verificationToken 무효 · 만료 · 재사용 (AUTH-02 · 03 · 05) |
| `401` | `UNAUTHORIZED` | 로그인 실패 (사유 구분 없음, AUTH-04) |
| `404` | `RESOURCE_NOT_FOUND` | PASSWORD_RESET 인데 가입되지 않은 이메일 (AUTH-01 · 05, #70) |
| `409` | `EMAIL_ALREADY_EXISTS` | SIGNUP 인데 이미 가입된 이메일 (AUTH-01 · 03) |
| `429` | `RATE_LIMITED` | 60초 안 재요청 (AUTH-01) |

## 체크리스트

- [x] 담당 API 전부 위 템플릿으로 작성 (AUTH-01 ~ 05. 06 · 07 은 보류라 제외)
- [x] URI · Method 가 `docs/API.md` 3장과 일치
- [x] Enum · ErrorCode 가 `docs/API.md` 4·5장 값만 사용 (`VERIFICATION_FAILED` · `EMAIL_ALREADY_EXISTS` 를 5장에 추가)
- [x] 다른 도메인이 의존하는 필드명 충돌 없음 — `onboardingCompleted` 는 USER-01 과 같은 이름
