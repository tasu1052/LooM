# 코드 스타일

브랜치 · 커밋 · MR 규칙은 [../.gitlab/CONTRIBUTING.md](../.gitlab/CONTRIBUTING.md). 여기는 **코드 안** 규칙만.

포매터가 잡는 것은 적지 않는다 (들여쓰기 · 줄 길이 · import 순서). Backend 는 Spotless, Frontend 는 Prettier + ESLint 가 정한다.

---

## 공통

| | 규칙 |
|---|---|
| 언어 | 코드 식별자 영문. 주석 · 커밋 · 문서 한글 |
| 주석 | **왜** 만 적는다. 무엇을 하는지는 코드가 말한다. 주석 처리된 코드는 커밋하지 않는다 |
| TODO | `// TODO(S15P31A104-N): 내용` — 지라 키 없는 TODO 금지 |
| 매직 값 | 두 번 이상 쓰이면 상수. 한 번이면 그 자리에 두고 이름 붙이지 않는다 |
| 추상화 | 구현이 하나면 인터페이스를 만들지 않는다. 필요해질 때 뽑는다 |
| 파일 크기 | 클래스 · 컴포넌트 하나 300줄 넘으면 쪼갠다 |
| Secret | 코드 · 설정에 실제 키 금지. 환경변수 (`.env`, `application-*.yml` 의 `${…}`) |
| 날짜 | 서버 `Asia/Seoul`. API 는 ISO-8601 문자열 ([API.md 1.4](API.md)) |

---

## Backend (Spring Boot 4 · Java 21)

### 패키지 — 도메인별

```
com.ssafy.loom
├─ global/              공통: config · security · exception · response(ApiResponse) · util
└─ <domain>/            auth · user · recommend · closet · outfit · color · tryon
   ├─ controller/       @RestController. 요청 검증 · 응답 래핑만. 로직 없음
   ├─ service/          비즈니스 로직. @Transactional 은 여기만
   ├─ repository/       Spring Data JPA 인터페이스
   ├─ entity/           JPA 엔티티
   └─ dto/              request/ · response/  — record
```

- 도메인 간 참조는 **service 끼리만**. 남의 repository · entity 를 직접 쓰지 않는다
- 도메인 이름은 API 접두어와 맞춘다 (`REC` → `recommend`, `COLOR` → `color`)

### 네이밍

| 대상 | 규칙 | 예 |
|---|---|---|
| Controller | `<Domain>Controller` | `AuthController` |
| Service | `<Domain>Service`. 구현 하나면 인터페이스 없음 | `ClosetService` |
| Repository | `<Entity>Repository` | `ClosetItemRepository` |
| Entity | 단수 명사. 테이블은 `snake_case` 복수 (`@Table(name = "closet_items")`) | `ClosetItem` |
| DTO | `<행위><대상>Request` / `<대상>Response` | `CreateOutfitRequest` · `OutfitResponse` |
| 메서드 | 조회 `get*`(없으면 예외) · `find*`(Optional) · 목록 `get*s` · 생성 `create*` · 변경 `update*` · 삭제 `delete*` | |
| 상수 · Enum 값 | `UPPER_SNAKE` | `ItemCategory.TOP` |
| 테스트 | `<Class>Test`, 메서드 한글 허용 ``void 인증_코드_만료시_실패()`` | |

### 규칙

- **DTO 는 `record`.** 엔티티를 컨트롤러 밖으로 내보내지 않는다
- 요청 검증은 `jakarta.validation` (`@NotBlank` `@Email` …) + `@Valid`. 수동 if 검증 금지
- 응답은 항상 `ApiResponse<T>` 래퍼 ([API.md 1.2](API.md)). 컨트롤러가 `ResponseEntity<ApiResponse<T>>` 반환
- 예외는 `BusinessException(ErrorCode)` 하나. `ErrorCode` enum 이 HTTP 상태 · code · message 를 가진다. `@RestControllerAdvice` 한 곳에서 래퍼로 변환. [API.md 5장](API.md) 과 enum 을 일치시킨다
- 외부 호출(메일 · AI · 데카르트)은 `<Name>Client` 클래스로 격리. 타임아웃 필수
- Lombok: `@Getter` `@Builder` `@NoArgsConstructor(access = PROTECTED)` `@RequiredArgsConstructor` 만. `@Data` `@Setter` 금지
- 엔티티 변경은 setter 대신 의도가 드러나는 메서드 (`outfit.rename(name)`)
- `@Transactional(readOnly = true)` 를 서비스 클래스 기본, 쓰기 메서드만 `@Transactional`
- 설정은 `application.yml`. 환경별 `application-{local,prod}.yml`. 비밀값은 `${ENV_VAR}`
- 로그는 `@Slf4j`. `System.out` 금지. 개인정보 · 토큰 로그 금지
- 테스트: 서비스 단위 테스트 우선. 컨트롤러는 `@WebMvcTest`. 외부 Client 는 mock

---

## Frontend (React 19 · Vite · TypeScript)

### 폴더

```
src/
├─ app/            라우터 · 전역 Provider · 레이아웃
├─ pages/          라우트 1개 = 파일 1개. 조립만, 로직 없음
├─ features/       도메인별: auth · onboarding · recommend · closet · outfit · tryon · personal-color · mypage
│  └─ <feature>/   components/ · hooks/ · api.ts · types.ts
└─ shared/         여러 feature 가 쓰는 것만: ui/ · api/(client, 래퍼 타입) · hooks/ · utils/
```

- `features` 끼리 import 금지. 공유하려면 `shared` 로 올린다
- `shared/ui` 는 도메인을 모른다 (Button · Modal · Spinner)

### 네이밍

| 대상 | 규칙 | 예 |
|---|---|---|
| 컴포넌트 파일 · 함수 | `PascalCase`, 파일명 = 컴포넌트명 | `OutfitCard.tsx` |
| 훅 | `use` + `camelCase` | `useCloset.ts` |
| 그 외 파일 | `camelCase` | `api.ts` `formatDate.ts` |
| 타입 | `PascalCase`. 응답 타입은 `<대상>Response` 로 API 문서와 맞춘다 | `OutfitResponse` |
| 이벤트 핸들러 | prop `on*`, 구현 `handle*` | `onSelect` / `handleSelect` |
| boolean | `is*` `has*` `can*` | `isLoading` |

### 규칙

- **함수형 컴포넌트 + named export.** default export 는 `pages/` 의 lazy 라우트만
- `type` 으로 통일. `interface` 는 선언 병합이 필요할 때만
- `any` 금지. 모르면 `unknown` 후 좁힌다
- API 호출은 `features/<feature>/api.ts` 에만. 컴포넌트에서 `fetch` 직접 호출 금지. `shared/api/client.ts` 가 토큰 헤더, 래퍼 해제, 보호 API 401의 세션 폐기를 담당. 재발급은 보류이며 재로그인한다 (DECISIONS #53)
- 서버 상태와 UI 상태를 섞지 않는다. 서버 데이터 캐싱 라이브러리 도입 여부 **TBD** (초안: TanStack Query)
- 전역 상태는 인증 사용자 하나부터. 그 외는 필요할 때 추가
- 스타일은 **Tailwind CSS v4** (DECISIONS #67). 색 · 간격 · 글자는 [design-system](design/design-system/README.md) 토큰 이름만, hex · px 직접 사용 금지, 인라인 스타일 금지. variant 는 `cva`, 클래스 병합은 `cn()`
- 조건부 렌더링은 early return 우선. 삼항 중첩 금지
- `useEffect` 는 외부 시스템 동기화에만. 파생 값은 렌더 중 계산
- 접근성: 클릭 요소는 `button`, 이미지는 `alt`, 폼은 `label`
- 화면 개발·변경 시 PC뿐 아니라 모바일 앱 크기의 뷰포트에서도 확인한다. 가로 스크롤이나 잘리는 콘텐츠가 없어야 하며, 작은 높이·키보드 표시·오류 메시지 등으로 한 화면에 담기지 않을 때는 세로 스크롤로 모든 입력과 버튼에 접근할 수 있어야 한다. 실제 확인한 화면 크기와 결과를 검증 내용에 남긴다.

---

## 포매터 · 린터

| | 도구 | 실행 |
|---|---|---|
| Backend | Spotless (google-java-format AOSP) | `./gradlew spotlessApply` 커밋 전 · `spotlessCheck` CI |
| Frontend | Prettier + ESLint (기존 설정) | `npm run format` · `npm run lint` |

훅으로 강제하지 않는다. MR 체크리스트와 CI(**TBD**)가 잡는다.
