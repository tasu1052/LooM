# Loom 문서

나의 온보딩 정보를 바탕으로 어울리는 의상을 추천받고, AI로 가상으로 입어볼 수 있는 서비스.

---

## 처음 읽는 사람

1. [DECISIONS.md](DECISIONS.md) — **여기부터.** 확정된 것과 아직 안 정한 것
2. [spec/00-overview.md](spec/00-overview.md) — 무엇을 만드는가
3. 본인 담당 화면 스펙 1개 (`spec/`)
4. 본인 담당 API 도메인 문서 1개 (`api/`)

**전부 읽지 마세요.** 필요한 것만 읽도록 쪼개 놨습니다.

---

## 스펙 — 무엇을 왜 만드는가

| 문서 | 내용 |
|---|---|
| [00-overview](spec/00-overview.md) | 타깃 · 범위 · 플랫폼 · 기능 명세 전체 |
| [01-auth](spec/01-auth.md) | 회원가입 · 로그인 · 비밀번호 찾기 |
| [02-onboarding](spec/02-onboarding.md) | 온보딩 입력 항목 · 저장 |
| [03-recommend](spec/03-recommend.md) | 단품/세트 추천 · 필터 · 피드백 |
| [04-closet](spec/04-closet.md) | 나의 옷장 · 코디 조합 |
| [05-tryon](spec/05-tryon.md) | 실시간 착장 (데카르트 API) |
| [06-personal-color](spec/06-personal-color.md) | 퍼스널 컬러 진단 전/후 |
| [07-mypage](spec/07-mypage.md) | 마이페이지 변경 항목 |

## API 명세

| 문서 | 내용 |
|---|---|
| [API.md](API.md) | **정본.** 공통 계약 · 활성 API 27개 · Enum · ErrorCode |
| [api/README.md](api/README.md) | 상세 명세 템플릿 · 파일 규칙 |
| `api/<domain>.md` | 도메인별 상세. `/write-api-spec <domain>` 으로 생성 |
| [JIRA-TEMPLATE.md](JIRA-TEMPLATE.md) | Jira 일감 작성 템플릿 |

## 설계

| 문서 | 내용 |
|---|---|
| [design/erd.md](design/erd.md) | 테이블 · 관계 |
| [design/frontend-foundation.md](design/frontend-foundation.md) | FE 공통 기반 사용법, 세션과 API client, 검증 및 MR 알림 |
| [design/mypage.md](design/mypage.md) | 마이페이지 구현 범위와 USER API 연동 확인 사항 |
| [design/design-system/](design/design-system/README.md) | 디자인 시스템 — 토큰 · 타이포 · 공통 컴포넌트, 언제 무엇을 쓰나 (Figma `LooM` 기준) |

## 계획

| 문서 | 내용 |
|---|---|
| [plans/schedule.md](plans/schedule.md) | 11/18 발표까지 주차별 일정 · 담당 · 마일스톤 · 리스크 |
| [plans/jira-draft.md](plans/jira-draft.md) | Jira 일감 색인 (-29 ~ -70), 주차 · 담당 · SP |
| [plans/frontend-auth-onboarding.md](plans/frontend-auth-onboarding.md) | 송민우 W1 FE 구현 설계안, 실제 Jira 연결 확인과 선행 조건 |
| [plans/tryon-token.md](plans/tryon-token.md) | 61번 기존 토큰 발급 계획과 실연동 시험 이력. 현행 계약은 api/tryon.md |
| [plans/tryon-e2e.md](plans/tryon-e2e.md) | 65번 배포 착장 통합 검증 계획, 세션 종료와 과금 확인 |
| [plans/landing-page.md](plans/landing-page.md) | 71번 메인 홈 진입 흐름, 화면 범위, 검증 |
| [plans/domain-ui-components.md](plans/domain-ui-components.md) | 79번 도메인 공통 카드와 슬롯 수행 계획 |
| [plans/auth-refresh.md](plans/auth-refresh.md) | AUTH-06 · 07 refresh 토큰 도입 배경 · 구현 메모 (확정 #87 #88, 정본은 api/auth-session.md) |


## 규칙

| 문서 | 내용 |
|---|---|
| [CODE-STYLE.md](CODE-STYLE.md) | 패키지 · 폴더 구조 · 네이밍 · Backend/Frontend 코드 규칙 |
| [../.gitlab/CONTRIBUTING.md](../.gitlab/CONTRIBUTING.md) | 브랜치 · 커밋 · MR 규칙 (husky 자동 검사) |

---

## 문서 규칙

| | 규칙 |
|---|---|
| **1문서 1주제** | 파일 하나는 **200줄 이내**. 넘으면 하위 주제로 쪼갠다 |
| **중복 금지** | 같은 내용을 두 곳에 적지 않는다. 경로 링크로 대신한다. 두 곳에 있으면 한쪽이 틀려진다 |
| **결정은 한 곳** | 확정 사항은 [DECISIONS.md](DECISIONS.md) 에만. 번호를 붙이고, 지우지 말고 "변경됨 → #N" |
| **날짜 손으로 안 씀** | 최종수정일은 git 이 안다 (`git log -1 --format=%cd -- <file>`) |
| **Secret 금지** | 실제 토큰 · API Key · 개인정보 없음. `{accessToken}` 같은 변수명 |
| **파일명** | kebab-case 영문. `spec/` 은 `NN-` 번호 접두 |
| **TBD** | 안 정한 값은 추측하지 않고 `TBD` |
| **코드와 같은 MR** | 구현이 바뀌면 문서도 같은 MR 에서 고친다 |

### 어디에 쓰나

| 쓰려는 것 | 위치 |
|---|---|
| 사용자가 보는 동작 · 화면 흐름 · 입력 항목 | `spec/NN-<화면>.md` |
| Request/Response · 처리 기준 · 예외 | `api/<domain>.md` |
| 공통 응답 · Enum · ErrorCode · API 목록 | `API.md` |
| 테이블 · 컬럼 · 관계 | `design/erd.md` |
| "왜 이렇게 하기로 했나" | `DECISIONS.md` |
