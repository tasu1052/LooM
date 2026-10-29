# 01. 회원가입 · 로그인

API: AUTH-01 ~ AUTH-07 · 소셜 가입 API 계약 TBD · 상세 명세 `api/auth.md` · 에픽 S15P31A104-2 · 결정 [#12~#17 #53 #63 #73~#75](../DECISIONS.md)

## 이메일 회원가입

```
이메일 입력 → [인증 메일 요청] → 코드 입력 → [코드 확인 → verificationToken]
→ 비밀번호 · 닉네임 · 성별 · 연령대 입력 → 이용약관 동의 → [가입] → 로그인 화면
```

| 단계 | 동작 | 규칙 |
|---|---|---|
| 인증 메일 요청 (AUTH-01) | Gmail SMTP 로 6자리 코드 발송 **접수** (202 — 전달 완료 아님) | purpose=SIGNUP 은 가입된 이메일 거부. 재요청 60초 제한 (#12, 429) |
| 코드 확인 (AUTH-02) | 코드 일치 시 일회용 **verificationToken** 발급 | 인증 코드는 유효 5분, 5회 실패 시 무효 (#12). verificationToken 유효 10분 (#71). 토큰은 이메일 · purpose · verificationId 에 결속 |
| 유저 생성 (AUTH-03) | verificationToken + 비밀번호 + 닉네임 + 성별 + 연령대 + `termsAgreed: true` | 비밀번호 8~64자 영문+숫자 필수, 공백·비ASCII 금지 (#13·#70). 닉네임 중복 허용 (#14). 성별·연령대·이용약관 동의 필수 (#73, #75) |

- 코드는 `email_verifications.secret_hash` 에 HMAC/해시로만 저장 ([erd.md](../design/erd.md))
- 이메일 가입 후 **자동 로그인 없음** — 로그인 토큰을 반환하지 않고 AUTH-04 를 호출한다 (#15). 첫 로그인 후 온보딩 ([02](02-onboarding.md))

## 가입 프로필 · 이용약관 (#73)

이메일 가입과 소셜 첫 가입에 공통 적용한다.

| 항목 | 입력 기준 |
|---|---|
| 닉네임 (`username`) | 필수, 중복 허용 (#14) |
| 성별 (`gender`) | 필수, `Gender`: MALE · FEMALE |
| 연령대 (`ageGroup`) | 필수, `AgeGroup`: UNDER_20 · EARLY_TWENTIES · LATE_TWENTIES · THIRTIES_PLUS (#68) |
| 이용약관 동의 (`termsAgreed`) | 필수 Boolean. `true`만 가입 가능 (#75) |

- 성별·연령대는 가입 완료 시 저장하며 온보딩에서 다시 입력받지 않는다.
- 이용약관 본문·링크·버전, 동의 이력 저장 방식은 TBD.
- 별도 선택 동의 항목의 종류와 도입 여부는 TBD.

## 소셜 로그인 · 첫 가입 추가 정보 (#74)

```
소셜 제공자 인증 → 기존 가입 계정 여부 확인
→ 기존 회원: 로그인 처리 → onboardingCompleted에 따라 온보딩/홈
→ 첫 가입: 닉네임 · 성별 · 연령대 입력 → 이용약관 동의 → 가입 완료 → 온보딩
```

- 첫 가입 사용자는 추가 정보와 동의를 모두 제출해야 가입을 완료할 수 있다.
- 제공자가 전달한 닉네임·성별·연령대가 있어도 가입 추가 정보 화면에서 확인·입력한다.
- 기존 회원에게 가입용 추가 정보·동의를 매 로그인마다 다시 요구하지 않는다. 약관 개정 시 재동의 정책은 TBD.
- 제공자 지원 범위, 인증·콜백·가입 완료 API, 계정 연결 정책, 첫 가입 완료 후 토큰 발급 시점은 TBD. 소셜 인증 흐름에 비밀번호 입력을 요구하지 않는다.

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

회원가입 · 로그인 · 비밀번호 찾기 · 소셜 첫 가입 추가 정보. 와이어프레임 Jira S15P31A104-12 (완료), 목업 -13 (진행 중). 가입 필드와 동의는 #73·#74 기준으로 목업과 구현을 맞춘다.
