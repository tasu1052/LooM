# TRYON-01 단기 토큰 발급 구현 계획

대상: [S15P31A104-61](https://ssafy.atlassian.net/browse/S15P31A104-61), 담당 송민우.
계획 상태: API와 모의 테스트를 구현하고 실제 토큰 발급·SDK 연결을 1회 확인했다. 공급자의 30초 세션 종료와 과금 검증은 남아 있다.

## 기준과 범위

- 정본: [결정 #59](../DECISIONS.md), [착장 스펙](../spec/05-tryon.md), [API 공통 계약](../API.md).
- Jira 현재 제목은 `[BE] TRYON-01 Decart 단기 토큰 발급 (세션 API 폐기)`, 상태는 `진행 중`이다.
- BE는 인증된 사용자에게 Decart 연결용 단기 자격증명만 발급한다. FE와 Decart가 WebRTC로 직접 연결한다.
- 세션 테이블, TRYON-02~04, FastAPI 경유와 사용자당 동시 세션 1개 제한은 구현하지 않는다. 세션 최대 30초는 Decart 토큰 제한으로 요청한다 (#79).
- 웹캠, 의류 이미지 전달, 코디 교체와 SDK 연결은 #62, 실제 착장 통합 확인은 #65 범위다.

## 현재 코드에서 재사용할 것

| 항목 | 확인 결과와 적용 방법 |
|---|---|
| 인증 | `SecurityConfig`는 `/api/auth/**` 등 공개 경로 외 JWT 인증을 요구한다. TRYON 경로는 보호 경로로 유지한다. |
| 사용자 식별 | `@CurrentUser Integer userId`를 사용한다. 요청에서 사용자 ID를 받지 않는다. |
| 온보딩 | 인증 필터는 온보딩 완료를 검사하지 않는다. 서비스에서 탈퇴하지 않은 사용자와 `onboardingCompleted`를 확인한다. |
| 공통 응답 | `ApiResponse.success(...)`, `BusinessException`, `ErrorCode`를 재사용한다. |
| 외부 HTTP | `AiRecommendClient`의 Spring `RestClient` 패턴을 참고하되 Decart 전용 클라이언트로 분리한다. |
| 구현 | `tryon/TryOnController`, `tryon/DecartTokenClient`와 `docs/api/tryon.md`를 추가했다. |

## API 계약과 처리 흐름

- `POST /api/try-on/token`, `Authorization: Bearer {accessToken}`, 요청 본문 없음.
- 정상 응답은 `{ "data": { "token": "{clientToken}", "expiresIn": 29 } }` 형태다.
- 30초는 토큰 발급 시 설정하는 TTL이다 (#78). 응답 `expiresIn`은 Decart의 `expiresAt`과 서버 시각으로 계산한 남은 초이며 최대 30초다. FE와 계약을 확인해야 한다.

1. 기존 JWT 필터로 인증한다. 실패하면 `401 UNAUTHORIZED`, 외부 호출은 하지 않는다.
2. 서비스에서 활성 사용자와 온보딩 완료를 확인한다. 미완료는 `403 ONBOARDING_REQUIRED`로 처리하는 안을 상세 명세에 명시한다.
3. 서버의 영구 키로 Decart 토큰 생성 API를 호출한다. 공급자에게 `expiresIn: 30`과 `constraints.realtime.maxSessionDuration: 30`을 명시한다.
4. 발급 응답의 자격증명, 만료 시각과 응답에 포함된 세션 제한 30초를 검증한 후 Loom 응답으로 매핑한다. 제한이 없거나 다르면 발급을 실패 처리한다.
5. 네트워크 오류, 타임아웃, 공급자 비정상 상태와 잘못된 응답은 `503 TRYON_PROVIDER_UNAVAILABLE`로 변환한다.

## Decart 연동 확인 사항

공식 [Client Tokens 문서](https://docs.platform.decart.ai/getting-started/client-tokens),
[토큰 SDK 소스](https://github.com/DecartAI/sdk/blob/main/packages/sdk/src/tokens/client.ts),
[인증 헤더 소스](https://github.com/DecartAI/sdk/blob/main/packages/sdk/src/shared/request.ts)를 확인했다.

- 서버 호출은 `POST https://api.decart.ai/v1/client/tokens`, 인증 헤더는 `X-API-KEY`다.
- 공식 응답의 `apiKey`가 FE SDK에 전달할 단기 자격증명이다. Loom의 `data.token`에는 이 값을 매핑한다. 공급자의 별도 선택 필드 `token`을 필드 이름만 보고 그대로 매핑하지 않는다.
- 토큰 만료는 새 연결을 막으며 이미 연결된 세션을 끊지 않는다. 세션 길이 제한과 토큰 TTL은 다르다.
- 과금 시간 제한을 위해 별도의 세션 최대 길이 30초를 요청한다 (#79). 토큰 응답의 제한값 확인은 실제 세션 종료나 과금을 입증하지 않으므로 #65에서 실연동으로 확인한다.
- #62에서는 웹캠 권한 획득 후 연결 직전에 토큰을 발급한다. 연결이 끊기면 SDK 자동 재연결과 자동 재발급 없이 종료 상태를 유지하고, 사용자가 다시 시작할 때 새 토큰을 요청한다 (#77).
- 영구 키와 단기 토큰을 로그, 예외 메시지, Swagger 예시, FE 환경변수에 넣지 않는다. 응답 본문 로깅도 제외한다.
- 실제 호출 전 공급자 계약과 사용할 SDK 버전을 다시 확인한다. 실키 발급과 사용 가능한 모델은 아직 검증하지 않았다.

## 구조와 운영 설정 제안

현재 구현은 컨트롤러에서 사용자 상태를 확인하고 Decart 클라이언트를 호출한다. 아래 별도 서비스·설정 클래스는 향후 구조 제안이다.

| 구성 | 책임 |
|---|---|
| `tryon/controller/TryOnController` | 요청 수신, 사용자 전달, 공통 응답과 Swagger |
| `tryon/service/TryOnService` | 사용자 검증과 발급 흐름, 응답 매핑 |
| `tryon/client/DecartTokenClient` | 외부 HTTP와 응답 검증, 실패 변환 |
| `tryon/config/DecartProperties` | 서버 키, 허용 모델·origin과 타임아웃 설정 |
| `tryon/dto/response/TryOnTokenResponse` | `token`, `expiresIn` 응답 |

- `DECART_API_KEY`는 서버 키이고 `.env.example`에는 빈 값만 둔다. 테스트는 모의 서버로 동작한다.
- 연결·읽기 타임아웃은 각각 3초를 초기 제안으로 두고 배포 환경에서 조정한다. 외부 호출 중 DB 트랜잭션을 유지하지 않는다.
- 자동 재시도와 토큰 캐시는 초기 구현에 넣지 않는다. FE에서 연결이 끊기면 종료 상태를 유지하며, 사용자가 다시 시작할 때 새 발급 요청으로 처리한다 (#77).
- `Cache-Control: no-store`를 발급 응답에 적용한다. 키 누락은 정상 응답으로 처리하지 않으며, 기동 검증 또는 발급 503 중 운영 정책을 구현 전에 정한다.
- 모델·origin 제한은 실제 모델 ID와 FE 배포 origin 확인 후 서버 설정으로 제한하는 안을 검토한다.

## 개발 순서와 기능별 커밋

| 순서 | 작업 및 커밋 범위 | 완료 판단 |
|---|---|---|
| 1 | `docs`: `/write-api-spec tryon` 형식으로 상세 계약 작성 | 성공 상태, TTL 의미, 오류, 온보딩 정책과 FE 처리 확정 |
| 2 | `feat`: 설정과 Decart 클라이언트 | 가짜 HTTP 서버로 발급 요청, 응답 매핑과 실패 처리 검증 |
| 3 | `feat`: 인증·사용자 검사와 TRYON-01 API | 비인증·온보딩 미완료 차단, 성공과 503 계약 테스트 |
| 4 | `docs`/`test`: 실행 설정과 연동 확인 기록 | 실키 토큰 발급 확인 및 #62/#65 인계, 미검증 범위 명시 |

실제 구현도 최신 master에서 별도 `be/feat/tryon-token-S15P31A104-61` 브랜치를 만들어 진행한다.
API 계약 변경은 API 정본, 상세 명세, 구현, 테스트와 Swagger를 같은 MR에서 맞춘다.

## 검증 계획

- 인증 없음·만료 JWT → 401, 탈퇴 사용자 → 401, 온보딩 미완료 → 403. 이때 Decart 호출 0회.
- 정상 요청 → 공통 래퍼와 토큰, 계약에 맞는 `expiresIn`, `no-store` 응답 확인.
- 공급자 요청 → 발급 경로, 인증 헤더, TTL 30과 세션 제한 30 확인. 응답에 제한이 없거나 다른 경우 토큰을 반환하지 않는지 확인한다.
- 공급자 4xx·429·5xx, 타임아웃, 연결 실패, 빈 응답, 토큰 누락, 유효하지 않은 만료값 → 503 확인.
- 실패 메시지와 로그에 영구 키·단기 토큰·공급자 원문 응답이 남지 않는지 확인.
- 구현 후 `./gradlew spotlessApply`, 관련 테스트, BE 빌드와 Swagger 확인을 수행한다.
- 실제 키를 사용한 수동 검증은 자동 테스트와 분리한다. 토큰 발급 확인과 실제 영상 연결 성공을 구분해 기록한다.
- #62/#65에서 연결 중 끊김 시 자동 재연결과 토큰 자동 재발급이 발생하지 않고 사용자가 다시 시작할 때만 발급되는지 검증한다.
- #62/#65에서 실제 Decart 연결이 최대 30초에 종료되는지, 종료 후 SDK·웹캠이 정리되고 Decart 사용량·과금이 중단되는지 확인한다.

### 실제 Decart 1회 확인 결과

- 실제 키로 `DecartTokenClient`가 로컬 중계 서버를 거쳐 Decart에 토큰을 한 번 요청했고, Decart가 200과 세션 최대 시간 30초를 응답했다. 키와 토큰 값은 기록하지 않았다.
- 임시 브라우저에서 샘플 캔버스 영상을 입력해 Lucy VTON SDK 연결을 한 번 시도했고 연결과 원격 스트림 콜백을 확인했다. 실제 웹캠, 의류 이미지, 사용자 인증 API와 #62 화면은 이 시험 범위에 포함되지 않았다.
- 연결 시도 약 30초 뒤 테스트 안전장치가 연결을 종료했다. 공급자가 자체적으로 세션을 30초에 종료하는지 확인한 결과는 아니다.
- Decart 사용량·과금 내역은 로그인 필요로 미확인이다. 실제 공급자 제한과 요금 확인은 #65에서 남은 과제로 진행한다.

## 의존성과 완료 기준

| 연결된 Jira | 확인한 상태 | 개발 영향 |
|---|---|---|
| #57 코디 API | 완료, #61의 선행 링크 | 토큰 API는 코디 ID를 받지 않으므로 직접 조회하지 않는다. |
| #60 착장 준비 | 해야 할 일, #61의 선행 링크 | 프롬프트·이미지 CORS는 영상 통합에 필요하다. 토큰 API 개발과 모의 검증은 먼저 가능하다. |
| #62 FE 착장 | 해야 할 일, #61이 차단 | 토큰 응답과 끊김 후 수동 재시작 동작을 합의해 병렬 개발한다. |
| #65 착장 e2e | 해야 할 일, #61이 차단 | #60·#62 준비 후 실제 WebRTC 연결을 확인한다. |

- #61 완료: 상세 계약과 API 구현, 자동 검증, 실제 토큰 발급 확인, 환경설정·운영 안내 준비.
- 전체 착장 완료는 #65에서 판단한다. #61 토큰 API만으로 코디 소유권이나 착장 대상 제한을 강제할 수 없다. 코디만 노출하는 FE 흐름과 실제 제한 범위를 #62/#65에서 확인한다.
- 동시 사용 제한, 발급 남용 방지 정책과 Decart 플랜·비용은 TBD다. 30초 제한은 세션 하나의 최대 시간이며 사용자별 동시 세션 1개·409 정책은 확정되지 않았다.
- MR은 master 대상으로 상세 내용을 작성하고 사용자 승인 후 생성한다.
