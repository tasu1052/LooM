# USER 내 정보 · 온보딩

화면 흐름은 [spec/02-onboarding.md](../spec/02-onboarding.md) · [spec/07-mypage.md](../spec/07-mypage.md), 공통 계약은 [API.md](../API.md). 200줄 규칙으로 상세를 나눴다.

| ID | API | Method | URI | 인증 | 상세 |
|---|---|---|---|---|---|
| USER-01 | 내 정보 조회 | `GET` | `/api/users` | 필요 | [user-profile.md](user-profile.md) |
| USER-02 | 온보딩 저장 (전체 교체) | `PUT` | `/api/users/onboarding` | 필요 | [user-onboarding.md](user-onboarding.md) |
| USER-03 | 개인정보 부분 수정 | `PATCH` | `/api/users` | 필요 | [user-profile.md](user-profile.md) |
| USER-04 | 비밀번호 변경 | `PUT` | `/api/users/password` | 필요 | [user-password.md](user-password.md) |
| USER-05 | 회원 탈퇴 | `DELETE` | `/api/users` | 필요 | [user-withdraw.md](user-withdraw.md) |
| USER-06 | 온보딩 코디 사진 목록 조회 (#91) | `GET` | `/api/users/onboarding/looks` | 필요 | [user-looks.md](user-looks.md) |

이 문서의 계약은 FE 구현(`features/auth/api.ts` · `features/mypage/api.ts` · `features/onboarding/api.ts`, S15P31A104-36 · 49 · 51)과 함께 확정했다. BE(S15P31A104-42 · 47) 구현이 달라져야 하면 이 문서와 FE 를 같은 MR 에서 고친다.

## 도메인 공통 규칙

| 항목 | 기준 |
|---|---|
| 프로필 응답 구조 | USER-01 의 `email` · `username` · `provider` · `information{...}` · `styles{}` · `situations[]` · `onboardingCompleted` · `createdAt`. 다른 API 가 프로필을 돌려줄 때도 같은 구조 |
| `information` 필드 | `gender` `ageGroup` `heightCm` `weightKg` `personalFit` `personalColor`. 성별 · 연령대는 가입(AUTH-03)에서 저장하고 온보딩에서 재입력하지 않는다 (#73) |
| 키 · 몸무게 | DECIMAL(5,2), JSON 은 Number. 선택 입력 — 없으면 `null`. 범위 **키 100~250 · 몸무게 30~200**, 소수 둘째 자리까지 |
| 취향 | 입력은 **코디 사진 id `lookIds`**(3개 이상, 중복 없음, 내 성별의 활성 사진)이고 쓰기는 **전체 교체**, 위반은 `400` ([API.md 1.6](../API.md)). 서버가 고른 사진들의 스타일 확률을 평균 내 `user_information.style` 에 **10키 벡터 객체**(`StyleKey`, 합 1)로 저장하고 id 는 `onboarding_look_ids` 에 남긴다 (#91 #92). 응답 `styles` 는 그 객체이며 온보딩 전 · 구 형식 값은 `null`. **상황은 받지 않는다** — 추천 요청(RECOM-01)마다 상황 · 예산을 고른다. 응답 `situations[]` 는 FE 호환용으로 항상 `[]` |
| `personalColor` | `PersonalColor` 12톤 (#58). 진단(COLOR-01/02) 결과 또는 직접 선택 (#57) — 서버는 출처를 구분하지 않는다 |
| 온보딩 완료 | 최초 USER-02 성공 시 `onboarding_completed_at` 설정. 재호출은 전체 교체이며 완료 시각 유지 ([spec/02](../spec/02-onboarding.md)) |

## 이 도메인의 ErrorCode

[API.md 5장](../API.md)의 코드만 쓴다.

| HTTP | Code | 쓰는 곳 |
|---|---|---|
| `400` | `VALIDATION_ERROR` | 형식 · 범위 · 배열 중복 · 허용 키 밖 필드 (`fields` 에 필드 · 사유) |
| `401` | `UNAUTHORIZED` | 토큰 없음 · 만료, USER-04 현재 비밀번호 불일치 |
| `403` | `ONBOARDING_REQUIRED` | USER-03 을 온보딩 완료 전에 호출 ([user-profile.md](user-profile.md)) |
| `409` | `SOCIAL_ACCOUNT` | USER-04 를 소셜 회원이 호출 (비밀번호 없음, #86) |

## 체크리스트

- [x] 담당 API 전부 위 템플릿으로 작성 (USER-01 ~ 06)
- [x] URI · Method 가 `docs/API.md` 3장과 일치
- [x] Enum · ErrorCode 가 `docs/API.md` 4·5장 값만 사용
- [x] 다른 도메인이 의존하는 필드명 충돌 없음 — `onboardingCompleted` 는 AUTH-04 응답, `personalColor` 는 COLOR-02 응답과 같은 이름
