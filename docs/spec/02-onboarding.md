# 02. 온보딩

API: USER-02 온보딩 저장, COLOR-01 ~ 02 · 상세 명세 `api/user.md` · 에픽 S15P31A104-3 · 결정 [#19 #22 #23 #49~#51 #57 #68 #73 #74](../DECISIONS.md)

## 목적

가입 때 성별·연령대 입력과 이용약관 동의를 마친 사용자가 첫 로그인 직후 나머지 추천 정보를 입력한다 (#73·#74). 스킵 없음 (#22). 이후 변경은 [07-mypage](07-mypage.md).

## 흐름

```
첫 로그인 (onboardingCompleted=false)
→ ① 기본 정보: 키 · 몸무게(선택) · 선호 핏
→ ② 취향 선택: 선호 스타일(다중) · 자주 입는 상황(다중)
→ ③ 퍼스널 컬러: 진단 (COLOR-01/02) 또는 직접 선택 (#57)
→ [완료] USER-02 저장 (①②③ 한 번에) → 추천 홈
```

- 저장은 마지막에 **USER-02 한 번** (PUT 전체 교체). 진단 결과도 `personalColor` 로 함께 담는다
- 성별·연령대는 가입 프로필을 사용하며 온보딩에서 재입력받지 않는다.
- 최초 완료 시에만 `onboarding_completed_at` 설정. 재호출은 전체 교체 (완료 시각 유지)
- 중간 이탈 시 입력은 FE 로컬 보관, 서버 저장 없음. 다음 로그인에 처음부터
- 미완료 사용자가 추천 등 보호 API 호출 시 `403 ONBOARDING_REQUIRED` (#62) → FE 가 온보딩으로 보냄

## ① 기본 정보 (#19 #51 #73)

| 항목 | 타입 | 값 | 비고 |
|---|---|---|---|
| 키 | Decimal (cm) | **선택** 입력. 범위 검증 TBD (초안 100~250) | `user_information.height_cm` DECIMAL(5,2) |
| 몸무게 | Decimal (kg) | **선택** 입력. 범위 검증 TBD (초안 30~200) | `weight_kg` DECIMAL(5,2) |
| 선호 핏 | `Fit` | SLIM · STANDARD · OVER | 의류 fit 과 공용 enum (#51). 화면 표기 슬림핏 · 정핏 · 오버핏 |

성별·연령대의 가입 입력 규칙은 [01-auth](01-auth.md)의 가입 프로필 절을 따른다. 온보딩 화면에서 표시할 경우 가입한 값을 조회해 보여준다.

## ② 취향 선택 (#49)

사진 고르기 · 점수 모델은 **폐기** (#49). 체크박스 **다중 선택**이다.

| 항목 | 값 | 저장 |
|---|---|---|
| 선호 스타일 | `Style` 4개 중 1개 이상 | `user_styles` 행 |
| 자주 입는 상황 | `Situation` 6개 중 1개 이상 | `user_situations` 행 |

추천은 이 선택과 의류 태깅(`clothes_styles` 등)을 매칭 — 산식은 AI 측 ([03](03-recommend.md)).

## ③ 퍼스널 컬러 (#23 #57)

온보딩의 한 단계. 상세는 [06-personal-color](06-personal-color.md).

- **진단** (COLOR-01 접수 → COLOR-02 폴링) 또는 **직접 선택** (#57) — 12톤 중 택1
- 결과는 USER-02 요청의 `personalColor` 로 저장. COLOR API 는 저장하지 않는다

## 저장 (USER-02)

- `PUT /users/onboarding` — 키 · 몸무게(선택) · 선호 핏 · styles[] · situations[] · personalColor
- 기존 USER-02의 `gender`·`ageGroup` 요청 필드 유지·제외 및 가입 값 동기화 방식은 상세 API 계약에서 확정한다 (TBD). 이 계약 조정과 별개로 온보딩 폼에서는 해당 값을 재입력받지 않는다.
- 응답: 저장된 프로필 + `onboardingCompleted=true`
