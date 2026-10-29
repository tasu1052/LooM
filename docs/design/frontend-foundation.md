# FE 공통 기반 (S15P31A104-36)

관련: [설계안](../plans/frontend-auth-onboarding.md), [공통 API 계약](../API.md), [결정 #53 #62 #66](../DECISIONS.md).

## 구현 범위

- `app`: 라우팅, 공통 레이아웃, 세션 복원과 만료 처리, 인증 및 온보딩 가드.
- `pages`: 라우트별 화면 조립. 실제 인증 폼은 -41, 온보딩 입력 폼은 -43에서 구현한다.
- `features/auth/api.ts`: USER-01 어댑터. 복원 시 `onboardingCompleted` boolean을 확인한다.
- `features/onboarding`: 후속 온보딩 화면을 붙일 진입 컴포넌트.
- `shared/api`: 요청, 응답 래퍼와 오류 공통 처리.
- `shared/auth`: 세션 저장소와 useSession 훅. `shared/ui`는 도메인에 의존하지 않는 화면 틀만 제공한다.

## 실행

1. 저장소 루트 `npm ci`: Husky 활성화. 브랜치명 검사와 Jira 키 자동 부착이 적용된다.
2. `frontend`에서 `npm ci`.
3. 환경값이 필요하면 `frontend/.env.example`을 `frontend/.env.local`로 복사한다.
4. `npm run dev`.

`VITE_API_BASE_URL` 기본값은 `/api`, 타임아웃 기본값은 10초다.
로컬 Vite의 `/api` 요청은 `API_PROXY_TARGET`으로 전달한다 (기본 `http://localhost:8080`).
운영은 빌드 시 API 주소와 BE의 CORS를 맞추고, BrowserRouter 경로에 SPA rewrite를 적용해야 한다.
이번 #36 MR은 사용자 지정에 따라 `FE-main`을 대상으로 한다. Jenkins의 FE 배포 브랜치도 `FE-main`이다.

## 경로

| 경로 | 접근 |
|---|---|
| `/login`, `/signup`, `/password-reset` | 미로그인. 로그인 상태면 온보딩 완료 여부로 이동 |
| `/onboarding` | 로그인 필요. 미완료 사용자 접근 허용 |
| `/` | 로그인과 온보딩 완료 필요 |
| 그 밖의 경로 | 404 화면 |

인증 페이지는 입력 가능한 UI 진입 화면이며 서버 인증은 -41에서 연결한다.
현재 로그인 제출은 준비 안내만 표시한다. 실제 토큰 발급, 인증 메일 전송, 가입 완료를 모사하지 않는다.
개발용 로그인 우회 버튼이나 임의 계정은 제공하지 않는다.

## Figma 목업 적용

기준 파일은 [A104 Mockups](https://www.figma.com/design/YHKXDYQoFzzYDFhWynWgLi/A104?node-id=336-2)다.
로그인 `394:1103`, 회원가입 `394:1134`, TopNav `338:573`의 디자인 컨텍스트와 스크린샷을 확인했다.

- 인증 화면: 좌 브랜드 패널, 우 폼 영역의 2분할 AuthLayout. 좁은 화면은 세로 배치.
- 서체: Bodoni Moda, Pretendard, IBM Plex Mono를 npm 패키지에서 로컬 번들로 제공한다.
- 색상과 간격은 `src/styles/tokens.css`로 공유하고 별도 UI 프레임워크를 도입하지 않는다.
- 원본 로프, 체크, 구분선 SVG는 `src/assets/figma`에 보관한다. 원본 치수를 유지하며 임시 Figma URL은 사용하지 않는다.
- 로그인과 가입 탭, 밑줄형 입력, 사각 버튼, 76px 높이 공통 내비게이션을 재사용 컴포넌트로 구성한다.
- 소셜 로그인·첫 가입 추가 정보는 #71에 따라 구현 대상으로 포함한다. 현재 목업의 소셜 버튼은 준비 상태이며 API 계약과 연결 구현이 필요하다. 로그인 유지 옵션은 현재 비활성이다.
- #70에 따라 성별·연령대·이용약관 동의는 가입 화면에서 받는다. 소셜 첫 가입은 닉네임도 입력한다. 기존 구현의 온보딩 성별·연령대 입력을 가입 화면으로 옮겨야 하며, 상세 규칙은 [인증 스펙](../spec/01-auth.md)을 따른다.
- 비밀번호 찾기는 별도 Figma 프레임이 없어 공통 인증 레이아웃과 입력 스타일만 적용했다.
- 온보딩, 추천, 옷장, 마이페이지 본문은 후속 기능 작업 범위이며 이번 작업에서 목업 전체를 구현한 것으로 간주하지 않는다.

## 인증 기능에서 연결하기

로그인 성공 응답을 받은 feature에서 `session.signIn(loginData)`를 호출한다.
입력 계약은 `{ accessToken, expiresIn, onboardingCompleted }`이며 expiresIn은 초 단위다.
전체 온보딩의 실제 저장 성공 후 `session.verify(accessToken, true)`로 완료 상태를 반영할 수 있다.
UI는 `useSession()`으로 상태를 구독한다. 직접 sessionStorage를 수정하지 않는다.

새로고침 시 서버 확인 전에는 보호 화면을 표시하지 않는다.
네트워크 실패는 인증 실패로 단정하지 않고 다시 시도와 로그인 복귀를 제공한다.
클라이언트 만료 처리는 UX 보조이며 실제 접근 권한은 서버가 판정한다.
로그아웃 버튼은 FE 세션만 폐기한다. 서버 로그아웃과 토큰 재발급 API는 보류다.

## API client 사용

호출은 각 feature의 `api.ts`에서만 작성한다.

```ts
const user = await apiRequest<UserResponse>('/users')
const result = await apiRequest<LoginResponse>('/auth/login', {
  auth: false,
  method: 'POST',
  json: { email, password },
})
```

- 인증 필요가 기본값이다. 공개 인증 API는 `auth: false`를 명시한다.
- 경로는 `/users`처럼 API base를 제외한 상대 경로를 사용한다.
- JSON은 `json`, 파일 전송은 `body: FormData`로 전달한다.
- 성공은 data만 반환한다. 204는 파싱하지 않고 undefined를 반환한다.
- ApiError는 status, code, message, fields, requestId를 보존한다.
- 보호 API의 401에서만 세션을 비운다. 공개 로그인 401은 폼에서 처리한다.
- 403은 code가 ONBOARDING_REQUIRED일 때만 온보딩 가드를 갱신한다.
- 응답을 한 번만 처리하며 재발급과 자동 재요청은 하지 않는다.
- 이전 토큰의 늦은 401/403은 새로운 로그인 세션에 영향을 주지 않는다.
- 요청 signal과 타임아웃으로 취소할 수 있다. 비JSON 성공 응답은 계약 오류로 처리한다.

## 검증

`frontend`에서 다음을 실행한다.

```text
npm run format:check
npm run lint
npm run build
npm test
```

테스트 범위: 래퍼, 204, 보호/공개 401 구분, 온보딩 403, 오류 필드,
만료, 늦은 응답, 저장소 복원과 실패, 라우트 가드, 서버 확인 실패 후 재시도.
실제 BE 인증 API와 이메일 인증 E2E는 아직 구현 전이므로 mock 검증과 구분한다.

## MR과 Mattermost

작업 브랜치는 `fe/feat/app-foundation-S15P31A104-36`, 이번 MR 대상은 사용자 지정 `FE-main`이다.
대상 브랜치가 없으면 작업 기반 master에서 먼저 생성해 FE 변경사항만 MR에 포함한다.
MR 생성 후 저장소 루트의 기존 알림 스크립트를 호출한다. 직접 웹훅 요청을 작성하지 않는다.

```text
node scripts/notify.cjs mr --title "<실제 MR 제목>" --author "송민우" --url "<실제 MR URL>"
```

실제 전송에는 루트 `.env` 또는 프로세스 환경변수의 MM_WEBHOOK_URL이 필요하다.
`--dry-run`은 메시지 형식만 확인하며 채널에 보내지 않는다.
웹훅 주소는 FE 환경변수, 코드, 커밋, 로그에 넣지 않는다.
