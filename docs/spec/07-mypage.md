# 07. 마이페이지

API: USER-01, USER-03 ~ USER-04 · 상세 명세 `api/user.md` · 에픽 S15P31A104-3 (취향) · -2 (비밀번호)

## 조회 (USER-01)

`GET /users` — 이메일 · 닉네임 · information(성별 · 연령대 · 키 · 몸무게 · 선호 핏 · 퍼스널 컬러) · styles[] · situations[] · 가입일.
온보딩 전에도 information의 성별·연령대는 가입 시 저장한 값을 반환한다 (#73). 나머지 information 필드는 null, styles/situations는 빈 배열.

## 변경

| 항목 | API | 규칙 |
|---|---|---|
| 닉네임 (username) | USER-03 | 중복 허용 (#14) |
| 연령대 | USER-03 | `AgeGroup` 4구간 (#68), 최초 입력은 회원가입 (#73) |
| 선호 스타일 · 자주 입는 상황 | USER-03 | 다중 선택 배열 **전체 교체** (#49) |
| 퍼스널 컬러 | USER-03, 또는 [재진단] COLOR-01~02 후 USER-03 | 직접 선택 허용 (#57) |
| 키 · 몸무게 · 선호 핏 | USER-03 | 부분 수정 (S15P31A104-156 에서 허용 키 확장). 범위 · 소수 자리는 USER-02 와 동일 ([api/user.md](../api/user.md)) |
| 성별 | 수정 API **TBD** | 가입 시 저장 (#73). 기존 USER-02 활용 여부를 포함해 상세 계약 재확인 필요 |
| 비밀번호 | USER-04 `PUT /users/password` | 현재 비밀번호 확인 → 새 비밀번호 (8~64자, #13). 기존 토큰 폐기 정책 **미확정** |

- USER-03 은 `PATCH /users` — 허용 키: `username` `ageGroup` `heightCm` `weightKg` `personalFit` `lookIds` `personalColor`. 최소 한 필드 필수, 누락 필드 유지. 값 비우기(미입력으로 되돌리기)는 미지원 — 명시적 null 은 400 ([API.md 1.6](../API.md))
- 이메일 변경 없음. 탈퇴(USER-05)는 확인 팝업 후 처리하고, 같은 이메일 · 소셜 계정으로 재가입할 수 있다 (#89)
- 로그아웃(AUTH-07)은 보류 (#53) — 그 전까지 FE 토큰 폐기만

## 추천 재설정

프로필 · 퍼컬이 바뀌면 다음 RECOM-01 부터 반영 (과거 추천의 `context_snapshot` 은 불변, #55). 별도 "재설정" API 없음.
