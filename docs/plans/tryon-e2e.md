# 실시간 착장 통합 검증 계획 (S15P31A104-65)

[지라 65번](https://ssafy.atlassian.net/browse/S15P31A104-65)의 완료 조건은 배포 HTTPS 환경에서 저장된 코디 한 개로 실제 착장 영상을 보는 것이다. 11/12 기능 동결 전에 이 흐름을 한 번 시연하고, 세션 종료와 사용량 확인 결과를 남긴다. 발견한 결함은 재현 절차와 함께 별도 버그 티켓으로 관리한다.

## 적용 기준

- 최신 기준은 [결정 #77·#80](../DECISIONS.md), [착장 스펙](../spec/05-tryon.md), [TRYON-01 명세](../api/tryon.md)다. 65번과 61번 Jira 본문에는 이전 설계인 FE용 단기 토큰 발급이 남아 있다. 실제 코드에는 `POST /api/try-on/token`이 제거됐고, FastAPI는 착장 경로에 참여하지 않는다.
- FE는 웹캠 권한을 얻은 뒤 Spring의 `/api/try-on/signal`에 연결한다. 5초 안에 Loom JWT로 인증하고 `ready`를 받은 뒤 `livekit_join`을 보낸다. BE는 Decart 시그널링을 중계하고, 영상은 FE와 Decart 사이에서 WebRTC로 직접 오간다. 브라우저에는 Decart API 키나 BE의 Decart 단기 키를 전달하지 않는다.
- **세 가지 시간을 따로 판정한다.** Decart 단기 키 TTL 30초는 새 연결을 시작할 수 있는 시간이다. Loom BE는 사용자 인증 완료부터 30초에 두 시그널링 연결을 닫는다. Decart에도 최대 세션 30초를 요청하지만, 실제 영상 생성과 과금이 언제 멈추는지는 공급자 기록으로 확인해야 한다. FE 카운트다운은 `ready`부터 시작하는 안내값이다. [Decart 토큰 명세](https://docs.platform.decart.ai/getting-started/client-tokens)
- [이전 시험 기록](../api/tryon.md#검증-기록)에는 모의 인증과 샘플 입력으로 원격 영상 프레임을 받은 결과가 있다. 당시 BE 소켓 종료 후에도 LiveKit 룸은 연결 상태로 표시됐고, 생성과 과금 종료는 확정하지 못했다. 배포 서버에서의 실제 사용자·웹캠·저장 코디 검증은 이번 계획의 범위다.

## 선행 작업과 담당

| 선행 | 조회한 Jira 상태 | 65번에서 확인할 것 |
|---|---|---|
| [32 배포 HTTPS](https://ssafy.atlassian.net/browse/S15P31A104-32), [63 자동 배포](https://ssafy.atlassian.net/browse/S15P31A104-63) | 완료 | 배포된 FE·BE 커밋, TLS, WebSocket 업그레이드 라우팅, 출처 허용 여부를 확인한다. |
| [60 상품 프롬프트와 이미지 CORS](https://ssafy.atlassian.net/browse/S15P31A104-60) | 해야 할 일 | 김인송과 실제 Decart 입력에 쓸 코디를 정한다. 정상 코디 1개와 교체용 코디 1개의 이미지 로드·캔버스 합성을 배포 FE 출처에서 확인한다. 프롬프트 데이터 요구사항은 #60에서 확인한다. |
| [61 BE 연결](https://ssafy.atlassian.net/browse/S15P31A104-61) | 완료 | 송민우가 실제 배포의 JWT·온보딩 인증, 내부 단기 키 제한과 BE 양쪽 종료를 확인한다. |
| [62 FE 착장 화면](https://ssafy.atlassian.net/browse/S15P31A104-62) | 완료 | 실제 브라우저에서 시작, 이미지 적용과 교체, 타이머 종료, 수동 재시작과 미디어 정리를 확인한다. |

65번 공동 작업자는 Jira 본문 기준 김인송, 김태수, 송민우이며 담당자는 송민우다. FE 화면 검증과 배포 출처 확인은 #62·#63 담당자와 협업한다. [일정표](schedule.md)의 M3 기능 동결을 마감으로 삼는다.

## 실행 순서

### 1. 배포 경로와 테스트 데이터 준비

1. [FE Jenkinsfile](../../frontend/Jenkinsfile)의 `VITE_API_BASE_URL`과 [BE Jenkinsfile](../../backend/Jenkinsfile) 기준으로 실제 배포 리비전을 기록한다. `master` 병합과 `FE-main`·`BE-main` 배포 완료를 구분한다. 온보딩을 완료한 테스트 계정과 사용할 코디 ID 2개를 준비한다. `/try-on?outfitId=<id>` 진입 시 올바른 코디를 선택하는지 확인한다.
2. **첫 확인 항목은 WebSocket 출처다.** FE는 `https://loom.ai.kr`에서 `wss://api.loom.ai.kr/api/try-on/signal`로 연결하도록 빌드된다. 기존 [TryOnWebSocketConfig.java](../../backend/src/main/java/com/ssafy/loom/tryon/TryOnWebSocketConfig.java)는 Spring 기본 동일 출처 정책을 적용해 로컬에서 교차 출처를 거부했다. 수정 후 `CORS_ALLOWED_ORIGINS`에 정확히 등록된 FE 출처를 착장 WebSocket에도 허용한다. 배포 환경에서는 해당 변수와 실제 WebSocket 연결을 확인한다. [Spring WebSocket 출처 정책](https://docs.spring.io/spring-framework/reference/web/websocket/server.html#websocket-server-allowed-origins)
3. `DECART_SESSION_LIMIT_VERIFIED=false` 상태에서 실제 FE 출처로 업그레이드 응답 `101`까지 확인한다. 인증 없이 5초가 지나면 `1008`로 닫히고, 미온보딩·잘못된 JWT·허용하지 않은 출처에서는 공급자 호출이 없는지 확인한다. 업그레이드가 거부되면 프록시의 경로·Upgrade 전달과 Spring의 Origin 검사를 구분한다.
4. [garmentImage.ts](../../frontend/src/features/tryon/garmentImage.ts)와 같은 방식으로 사용할 코디의 이미지가 `crossOrigin=anonymous`로 로드되고 캔버스에서 JPEG로 내보내지는지 확인한다. 화면에 이미지를 표시할 수 있어도 캔버스 내보내기는 실패할 수 있다. 막힌 CDN이나 프롬프트 준비 누락은 #60에 남기고, 데모 전에 입력을 확보한다.

### 2. 공급자 연결 없이 회귀 검증

| 검증 | 기대 결과 |
|---|---|
| BE `TryOnSignalHandlerTest`, `DecartTokenClientTest` | 인증 실패나 기본 차단 상태에서 Decart 요청 0건. TTL·최대 세션 제한 30초를 요청하고, 제한 누락 또는 불일치 응답은 거부. 인증 완료 시점 기준 30초 종료와 늦게 열린 upstream 정리. |
| FE `tryon.test.tsx` | `authenticate → ready → livekit_join → 룸 연결` 순서와 이미지 교체. 권한 거부·연결 종료 시 카메라 정리. 자동 재접속이 없고 수동 재시작에서 새 연결. 기존 테스트에 없는 시나리오는 발견 결함의 회귀 테스트로 보강한다. |

```powershell
# backend 폴더
.\gradlew.bat test --tests '*TryOnSignalHandlerTest' --tests '*DecartTokenClientTest'

# frontend 폴더
npm test -- src/features/tryon/tryon.test.tsx
npm run lint
npm run build
```

### 3. 제한된 환경에서 실제 착장 시연

- **실행 전 조건**: 팀에서 유료 시험 횟수·한도와 Decart 사용량을 확인할 담당자를 정한다. 검증 전 기본 차단은 운영에 유지한다. 별도의 접근 제한된 HTTPS 검증 환경에서만 시험용으로 차단을 해제하고, 시험을 마치면 원복한다. 키는 BE 환경에만 주입한다.
- **첫 세션**: 옷장 또는 코디 상세에서 착장 화면으로 들어가 시작한다. 카메라 입력, `ready`, LiveKit 연결, `set_image_ack`, 실제 원격 영상 프레임을 확인한다. 출력이 로컬 미리보기와 구분되고 선택한 코디가 반영되는지 본다. 세션 중 두 번째 코디로 바꿔 새 소켓이나 단기 키 발급 없이 이미지가 다시 적용되는지 확인한다. BE 제한 시간에 자동 종료되도록 두고 이후 UI와 미디어 상태를 관찰한다.
- **다음 세션**: 자동 재시작이 없는 상태에서 사용자가 **다시 시작**을 한 번 누른다. 새 연결과 영상이 시작되면 **끝내기**로 종료한다. 페이지 이탈·네트워크 끊김·권한 거부는 우선 모의 환경에서 확인하고, 실제 재현이 필요한 경우 남은 시험 범위에서 별도 실행한다.
- **종료 판정**: 인증 시각, `ready`, 첫 원격 프레임, 마지막 프레임, WebSocket 종료 시각·코드, 룸 및 카메라 종료를 기록한다. BE의 30초 시계는 인증 완료 시각을 기준으로 판정한다. 공급자 이벤트에서 `generation_ended`의 사유와 누적 생성 시간이 관찰되면 기록하고, 시험 직전·직후와 사용량 반영 후 Decart 대시보드에서 세션별 사용량을 대조한다. [Decart 시그널링 이벤트 명세](https://docs.platform.decart.ai/integrations/signaling-proxy-ws)
- **증거가 부족할 때**: BE 종료로 마지막 공급자 이벤트를 못 받거나 대시보드가 세션 단위 내역을 제공하지 않으면 공급자 확인을 요청한다. 소켓 종료, 화면 정지 또는 전체 크레딧 차이만으로 30초 과금 상한을 통과 처리하지 않는다. 제한 동작과 과금 확인 전에는 운영 기본 차단을 유지한다.

## 완료 기준과 기록

- [ ] 배포 HTTPS에서 저장 코디 1개로 실제 착장 영상 성공 및 11/12 동결 전 시연 1회.
- [ ] 내부 키의 TTL·세션 제한 확인, BE 시간 제한과 FE 룸·카메라 정리, 자동 재발급·재연결 없음 확인.
- [ ] 코디 교체와 사용자 수동 재시작 확인.
- [ ] Decart 생성 종료 시점과 사용량·과금 내역 확인. 자료가 부족하면 미확인 사유와 다음 확인 항목을 기록.
- [ ] 발견 결함은 별도 Jira에 남기고 배포 검증을 막는 항목은 65번과 연결.

기록에는 환경 URL, FE·BE 커밋, 브라우저·OS, 테스트 코디 ID, 시작·종료 시각과 결과, 관련 버그 링크를 남긴다. 브라우저 화면이나 로그를 첨부할 때는 키·JWT·LiveKit 토큰, 웹캠 원본과 개인정보를 제외한다. 문서와 재현에 필요한 수정은 Jira 키가 있는 브랜치에서 기능별로 커밋한다.

## 로컬 Docker 검증 기록

환경은 `loom-local`의 FE `http://localhost:5175`와 Spring `http://localhost:8080`이다. 같은 DB·Redis를 유지하고 Spring 컨테이너만 수정 버전으로 다시 빌드했다.

| 시나리오 | 수정 전 | 수정 후 |
|---|---|---|
| BE 동일 출처, 인증 메시지 없음 | `101` → 약 5초 뒤 `1008` | `101` → 약 5초 뒤 `1008` |
| 등록된 FE 출처에서 BE로 직접 연결 | `403` | `101` → 잘못된 JWT 즉시 `1008` |
| FE의 Vite 프록시로 연결 | `403` | `101` → 인증 없음은 약 5초 뒤 `1008`, 잘못된 JWT는 즉시 `1008` |
| 미등록 출처에서 BE 연결 | `403` | `403` |

- BE 착장 회귀 테스트 7개, FE 착장·라우팅 테스트 22개가 통과했다. FE 빌드를 막던 라우팅 테스트의 미지원 `exact` 옵션을 제거했고, FE lint와 빌드가 통과했다.
- 이 단계에서는 BE에 Decart 키가 없고 기본 차단이 적용됐다. 로컬 DB 조회 기준 상품과 저장 코디도 각각 0개였다.
- 다음 실행은 테스트 상품과 코디를 준비한 제한된 HTTPS 환경에서 시작한다. 키를 BE에 주입하고, 유료 시험 횟수와 한도를 정한 뒤 영상·종료·사용량을 검증한다. 배포 WebSocket 업그레이드와 65번 완료 조건은 열어둔다.

### Decart 실연동 1회

- `backend/.env`의 키를 로컬 BE에 주입하고 시험 중에만 `DECART_SESSION_LIMIT_VERIFIED=true`로 설정했다. 실제 Loom 로그인과 온보딩 검사를 통과한 임시 계정으로 Vite 프록시와 운영 코드의 `TryOnSession`을 사용했다. 입력은 합성 캔버스 영상과 JPEG였으며, 실제 웹캠과 저장 코디는 사용하지 않았다.
- WebSocket 열림 기준 `ready` 1.88초, LiveKit 룸 정보 2.11초, 이미지 수락 4.14초, 첫 원격 프레임 5.88초였다. 브라우저에서 총 467프레임을 표시했고 마지막 프레임은 30.03초였다.
- WebSocket은 30.07초에 코드 `1000`으로 닫혔다. FE는 `ended` 상태로 바뀌었고 입력 트랙이 종료됐다. 마지막 `generation_tick`은 누적 생성 21초였으며 최종 `generation_ended`와 Decart 사용량 내역은 확인하지 못했다. 이 수치는 청구 시간의 증거가 아니다.
- 시험 후 로컬 차단 설정을 복구하고 임시 계정과 시험 파일을 정리했다. 배포 HTTPS의 실제 웹캠·저장 코디, 코디 교체, 수동 재시작 및 공급자 과금 종료 검증이 남아 있다.
