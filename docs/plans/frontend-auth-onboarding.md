# 송민우 W1 FE 작업 설계안

설계 시점 확인 기준: 로컬 및 원격 master `350140f`. Jira 상태는 조회 당시 기준이며 이후 Jira에서 재확인한다.
이 문서는 구현 제안이다. 확정 정책은 [DECISIONS](../DECISIONS.md), API 계약은 [API](../API.md)가 우선한다.
후속 #36 구현과 사용법은 [FE 공통 기반](../design/frontend-foundation.md)을 참고한다.

## 현재 상태와 Jira 연결

| 작업 | Jira | 실제 담당 | 조회 당시 상태 | 설계 범위 |
|---|---|---|---|---|
| FE 골격과 API client | [S15P31A104-36](https://ssafy.atlassian.net/browse/S15P31A104-36) | 송민우 | 해야 할 일 | 라우팅, 레이아웃, 인증 상태, 공통 통신 |
| 인증 3화면 | [S15P31A104-41](https://ssafy.atlassian.net/browse/S15P31A104-41) | 송민우 | 해야 할 일 | 가입, 로그인, 비밀번호 찾기 |
| 온보딩 기본정보 | [S15P31A104-43](https://ssafy.atlassian.net/browse/S15P31A104-43) | 송민우 | 해야 할 일 | 1단계 폼, 진행 표시, 미완료 가드 |
| 공통 UI | [S15P31A104-37](https://ssafy.atlassian.net/browse/S15P31A104-37) | 이영주 | 해야 할 일 | 기존 일정표의 송민우 담당 표기와 다름. 연계 산출물로 취급 |

- Jira 커넥터로 실제 일감, 담당자, 에픽, 선후행 링크를 조회했다.
- `-36`은 `-41`, `-43`의 선행 작업이다. `-41`은 BE `-39`, `-43`은 BE `-42`에도 연결돼 있다.
- 이 세 일감의 remote issue links는 빈 목록이며 development 필드는 `{}`다.
- 해당 키가 있는 원격 작업 브랜치는 조회되지 않았다. GitLab 서버의 Jira 개발정보 연동 설정은 미확인이다.
- 키 형식 검증 및 커밋 메시지 자동 부착 스크립트는 있지만, 로컬 루트 Husky 미설치와 hooksPath 미설정으로 활성화되지 않았다.
- 루트 `.env`는 없다. 현재 Jira 커넥터 조회에는 영향이 없지만 별도 로컬 Jira 스크립트와 알림 실행은 환경 구성이 필요하다.
- FE는 Vite 예제 화면 상태다. 라우터, 공통 API client, auth/onboarding 도메인은 아직 없다.
- BE도 메인 클래스만 있어 실제 인증 연동은 BE 구현 후 검증해야 한다.

## 구현 전에 맞출 문서와 일감

| 위치 | 확인한 차이 | 적용 기준 또는 제안 |
|---|---|---|
| `-36`, CODE-STYLE, 일정표 | 401에서 AUTH-06 재발급, 일부는 409 온보딩 오류를 사용 | 결정 #53, #62: 재로그인과 `403 ONBOARDING_REQUIRED` |
| `-43`, 일정표 M1 | 기본정보 저장 후 홈 진입 | 최신 온보딩 스펙: 3단계 입력 후 USER-02 한 번 저장. 1단계만으로 완료 처리 금지 |
| BE `-33` 본문 | 이전 성공 래퍼와 오류 코드를 사용 | 결정 #52 및 API.md 1.2의 공통 계약으로 맞춰야 함 |
| `-15` | API 명세서 일감은 완료지만 `api/auth.md`, `api/user.md`는 없음 | FE와 BE가 상세 계약을 함께 작성. 명세 작업은 `-41`, `-43` 산출물로 연결하는 안 |
| `-37` | 일정표 담당자와 실제 Jira 담당자 차이 | 실제 Jira 담당과 협업하고 중복 UI 구현을 피함 |
| FE Jenkinsfile | `FE-main`만 배포하지만 원격에는 해당 브랜치가 없고 MR 규칙은 master 대상 | 인프라 담당과 배포 트리거 정합성 확인. 작업 MR 대상은 기존 규칙 유지 |

현재 설계에서는 Jira 본문, 담당자, 상태, 링크를 변경하지 않는다.

## 구현 순서와 브랜치

1. 루트 `npm install`로 Husky를 활성화하고 FE 의존성을 설치한다.
2. auth/user 상세 계약을 BE 담당과 맞춘다. 명세에 없는 값은 TBD로 남긴다.
3. `-36`에서 공통 구조, 라우팅, API client, 세션과 가드를 구현한다.
4. `-37` 공통 UI를 연결하고 `-41` 인증 화면과 `-43` 기본정보 폼을 진행한다.
5. 계약에 맞춘 mock으로 FE 흐름을 검증하고 BE 준비 후 실제 API로 검증한다.
6. 2단계와 3단계 합류 뒤 USER-02 최종 저장까지 전체 흐름을 검증한다.

| Jira | 제안 작업 브랜치 | 완료 판단 |
|---|---|---|
| `-36` | `fe/feat/app-foundation-S15P31A104-36` | 보호 경로, 래퍼 해제, 204, 401, 온보딩 오류 처리가 동작 |
| `-41` | `fe/feat/auth-pages-S15P31A104-41` | 가입 후 로그인 이동, 로그인 분기, 비밀번호 찾기 흐름 동작 |
| `-43` | `fe/feat/onboarding-basic-S15P31A104-43` | 1단계 검증, 뒤로 이동 시 값 유지, 다음 단계 연결 지점 제공 |

브랜치는 구현 시작 시 최신 master에서 만든다. 문서 선행 커밋도 해당 Jira 키를 사용한다.
기존 공통 규칙의 MR 대상은 master지만 이번 #36 MR은 사용자 지정에 따라 `FE-main`을 대상으로 한다.
Squash 후 소스 브랜치 삭제. 키 검사는 형식만 보며 실제 Jira 존재 여부를 조회하지 않는다.

## FE 구조 제안

```text
frontend/src/
  app/
    router.tsx
    providers/AuthProvider.tsx
    layouts/AuthLayout.tsx
    guards/RequireAuth.tsx
    guards/RequireOnboarding.tsx
  pages/
    LoginPage.tsx
    SignupPage.tsx
    PasswordResetPage.tsx
    OnboardingPage.tsx
  features/
    auth/{api.ts,types.ts,components/,hooks/}
    onboarding/{api.ts,types.ts,components/,hooks/}
  shared/
    api/{client.ts,types.ts,apiError.ts}
    auth/{session.ts,useSession.ts}
    ui/
```

- pages는 화면 조립, feature는 폼과 요청 흐름, shared는 공통 통신과 세션 계약을 담당한다.
- 다른 feature를 직접 import하지 않는다. 온보딩과 퍼컬 화면 연결은 상위 페이지에서 조립한다.
- 라우팅은 React Router Declarative 모드 제안. 기존 Vite 구조에 BrowserRouter를 추가한다.
- API client는 기본 fetch를 감싼다. 상태는 React Context부터 사용하며 서버 캐시 라이브러리는 보류한다.
- 스타일은 현행 CSS 패턴을 유지하고 `-37` UI와 맞춘다. CSS Modules 등 전환은 별도 결정 전 도입하지 않는다.
- 컴포넌트는 named export, DTO는 type, 사용자 입력과 외부 응답에 any를 사용하지 않는다.

React Router 근거: [공식 설치 문서](https://reactrouter.com/start/declarative/installation).

## 라우팅과 세션

| 제안 FE 경로 | 접근 조건 | 처리 |
|---|---|---|
| `/login`, `/signup`, `/password-reset` | 공개 | 인증 폼 표시 |
| `/onboarding` | 로그인 필요 | 미완료 사용자도 접근 허용, 1~3단계 연결 |
| `/` 및 향후 핵심 기능 | 로그인과 온보딩 완료 | 미로그인은 로그인, 미완료는 온보딩으로 이동 |

- 세션은 초기 확인 중, 미로그인, 로그인 상태를 구분해 가드가 확인 전 리다이렉트하지 않도록 한다.
- 로그인 응답의 `accessToken`, `expiresIn`, `onboardingCompleted`를 사용한다. 필드 계약은 명세에서 확정한다.
- 토큰 저장 방식은 sessionStorage와 메모리 병행으로 구현했다. 확정 근거는 DECISIONS #66을 따른다.
- 저장한 토큰이 있으면 USER-01로 사용자와 온보딩 상태를 다시 확인하고, 만료나 보호 API 401에서 세션을 비운다.
- 클라이언트 만료 시각은 UX 보조다. 최종 인증과 온보딩 차단은 서버가 판정한다.
- 비밀번호와 verificationToken은 폼 메모리에만 두며 세션 복구 데이터에 넣지 않는다.

## 공통 API client

| 상황 | 처리 |
|---|---|
| 인증 필요 요청 | Bearer accessToken 부착. 공개 인증 요청은 별도 옵션으로 구분 |
| 성공 JSON | `{ data: T }`를 해제해 feature에 T 반환 |
| 204 | JSON 파싱 없이 종료 |
| 오류 JSON | `error.code`, `message`, `fields`, `requestId`를 보존한 공통 오류로 변환 |
| 보호 API 401 | 세션 초기화 후 가드로 로그인 이동. 재발급이나 요청 재전송 없음 |
| 로그인 API 401 | 로그인 폼에 자격 증명 오류 표시. 전역 이동과 구분 |
| 403 + ONBOARDING_REQUIRED | 온보딩 미완료 상태 반영 후 가드 이동. 다른 403에는 동일 처리하지 않음 |
| 입력 오류 | fields를 해당 입력 옆에 표시 |
| 429 | 재요청 제한 안내. 인증 메일 재요청 대기 상태와 연결 |
| 통신 실패 또는 비JSON 응답 | 공통 안내 제공. 네트워크 오류를 임의의 도메인 오류 코드로 만들지 않음 |

환경별 API 주소와 타임아웃은 공통 계층에 둔다. Vite 로컬 proxy와 배포 환경의 API 주소, BE CORS를 함께 맞춘다.
BrowserRouter 경로 새로고침이 가능하도록 Amplify의 SPA 경로 처리도 배포 시 확인한다.

## 인증 화면 설계

- 회원가입: 이메일 요청 → 코드 확인 → verificationToken 획득 → 비밀번호·닉네임·성별·연령대 입력과 이용약관 동의 → 가입 → 로그인 화면 (#70).
- 소셜 첫 가입: 제공자 인증 후 닉네임·성별·연령대 입력과 이용약관 동의를 받아 가입을 완료한다 (#71). API·계정 연결·토큰 발급 계약은 TBD이며 [인증 스펙](../spec/01-auth.md)을 따른다.
- 인증 메일은 purpose=SIGNUP 또는 PASSWORD_RESET으로 구분하고 같은 입력 컴포넌트를 재사용한다.
- expiresIn 기반 코드 타이머, 재전송 60초 제한, 제출 중 중복 클릭 방지를 제공한다.
- 이메일이나 purpose가 바뀌면 기존 코드 확인 결과와 verificationToken을 폐기한다.
- 비밀번호 형식과 닉네임 정책은 [인증 스펙](../spec/01-auth.md)을 따른다.
- 로그인 성공은 onboardingCompleted로 분기한다. 계정이나 인증 세션이 바뀌면 이전 온보딩 초안을 비운다.
- 비밀번호 찾기: AUTH-01/02 → AUTH-05. 성공 204 후 로그인으로 안내한다.
- 디자인은 Jira `-13` 산출물을 기준으로 구현하되 실제 디자인 링크와 세부 화면은 구현 전에 확인한다.

## 온보딩 1단계 설계

- 선호 핏을 필수로 받는다. 성별·연령대는 가입 프로필을 사용하고 재입력받지 않는다 (#70). 키와 몸무게는 선택이며 구간은 아직 TBD다.
- enum은 API.md 값을 그대로 사용한다. 키와 몸무게의 초안 범위를 확정값으로 구현하지 않는다.
- 1단계 버튼은 다음 단계 이동이며 USER-02를 호출하지 않는다. 폼 값은 흐름 내부 초안 상태로 유지한다.
- 뒤로 가기는 값을 유지하고 새 인증 세션에서는 초기화한다. 서버 중간 저장 API를 만들지 않는다.
- 2단계와 3단계는 후속 담당 화면의 연결 지점을 둔다. 미구현 구간을 통과시키거나 임의 기본값으로 완료 처리하지 않는다.
- 전체 완료 시에만 USER-02로 온보딩 기본정보(키·몸무게·선호 핏), 취향, 퍼컬을 한 번 전송한다. 가입 성별·연령대의 재전송 여부는 상세 계약에서 확정한다 (#70, TBD).
- 최종 저장 성공 후 세션의 온보딩 완료 상태를 갱신하고 홈으로 이동한다.

## auth/user API 명세 작업

- [.claude write-api-spec](../../.claude/skills/write-api-spec/SKILL.md)과 [상세 템플릿](../api/README.md)을 따른다.
- AUTH-01~05 및 USER-01~04를 작성 대상으로 확인하고 AUTH-06/07은 보류를 유지한다.
- W1 FE 필수 계약은 AUTH-01~05, USER-01/02다. USER-03/04는 후속 마이페이지 구현과 연결한다.
- `auth.md`, `user.md`에 API 색인을 두고 200줄을 넘으면 하위 문서로 분할한다.
- 요청과 응답 필드, 필수 여부, 상태 코드, fields 오류, verificationToken 만료 정책을 BE 담당과 확정한다.
- USER-01/02 응답에도 onboardingCompleted 포함 여부와 프로필 중첩 구조를 명시한다.
- 확정하지 않은 오류 코드, 입력 범위, 토큰 저장 정책을 새 값으로 발명하지 않는다.
- URI와 enum은 API.md를 유지한다. 실제 구현 전 명세 상태만으로 API 구현 완료를 표시하지 않는다.

## 검증과 남은 확인

- FE 골격: 미로그인 보호 경로, 미완료 사용자 경로, 보호 API 401, 로그인 401, 온보딩 403, 204를 검증한다.
- 인증: 코드 만료, 재전송 대기, 이메일 변경 시 검증 무효화, 가입 후 로그인 이동을 검증한다.
- 온보딩: 선택 입력 공란, 필수값, 이전 단계 복원, 1단계에서 서버 저장하지 않음을 검증한다.
- 기능 MR마다 FE lint와 build를 실행한다. API mock 통과와 실제 BE 연동 성공은 구분해서 보고한다.
- 전체 E2E 완료는 2단계와 3단계가 연결되고 USER-02 실제 저장까지 성공해야 인정한다.
- 토큰 보관 방식, API 필드와 미정 오류, 치수 범위, 디자인 산출물, 배포 브랜치 및 API 주소를 구현 전에 정리한다.
