# 01. 회원가입 · 로그인

API: AUTH-01 ~ AUTH-07 · 상세 명세 `api/auth.md` · 에픽 S15P31A104-2 · 결정 [#12~#17 #53 #63](../DECISIONS.md)

## 회원가입

```
이메일 입력 → [인증 메일 요청] → 코드 입력 → [코드 확인 → verificationToken] → 비밀번호 · 닉네임 입력 → [가입] → 로그인 화면
```

| 단계 | 동작 | 규칙 |
|---|---|---|
| 인증 메일 요청 (AUTH-01) | Gmail SMTP 로 6자리 코드 발송 **접수** (202 — 전달 완료 아님) | purpose=SIGNUP 은 가입된 이메일 거부. 재요청 60초 제한 (#12, 429) |
| 코드 확인 (AUTH-02) | 코드 일치 시 일회용 **verificationToken** 발급 | 유효 5분. 5회 실패 시 코드 무효 (#12). 토큰은 이메일 · purpose · verificationId 에 결속 |
| 유저 생성 (AUTH-03) | verificationToken + 비밀번호 + 닉네임 | 비밀번호 8~64자 영문+숫자 (#13). 닉네임 중복 허용 (#14) |

- 코드는 `email_verifications.secret_hash` 에 HMAC/해시로만 저장 ([erd.md](../design/erd.md))
- 가입 후 **자동 로그인 없음** — 로그인 토큰을 반환하지 않고 AUTH-04 를 호출한다 (#15). 첫 로그인 후 온보딩 ([02](02-onboarding.md))

## 로그인 (AUTH-04)

- 이메일 + 비밀번호 → `accessToken`(30분) 응답 body + `onboardingCompleted` 플래그 → FE 가 온보딩/홈 분기
- **refresh 없음이 기본안** (#53): access 만료 시 재로그인
- 실패 사유 구분 없음 → `401 UNAUTHORIZED`. 탈퇴(soft delete) 회원도 같은 401

## 토큰 재발급 (AUTH-06) · 로그아웃 (AUTH-07) — **보류**

둘 다 **선행 조건** 해결 후 도입 (#53): refresh token 회전·폐기 저장소(ERD 확장), 쿠키/CSRF 정책, AUTH-04 응답에 refreshToken 추가.
그 전까지 로그아웃은 FE 의 access 폐기만 가능 (서버는 만료까지 유효).

## 비밀번호 찾기 (AUTH-05)

AUTH-01/02 를 **그대로 재사용** (#16), `purpose=PASSWORD_RESET` — 가입된 이메일만 허용.

```
이메일 입력 → AUTH-01 (purpose=PASSWORD_RESET) → AUTH-02 → verificationToken → 새 비밀번호 입력 → AUTH-05
```

- Bearer 대신 **verificationToken** 으로 인증 증명. 대상 사용자는 검증된 이메일로 서버가 결정 (userId 안 받음)
- 새 비밀번호 규칙은 가입과 동일

## 회원 탈퇴 — **보류** (#63)

활성 명세에서 제외. `users.deleted_at` 은 ERD 에 있으므로 도입 시 soft delete 로 재논의.

## 화면

회원가입 · 로그인 · 비밀번호 찾기 3개. 와이어프레임 Jira S15P31A104-12 (완료), 목업 -13 (진행 중).
