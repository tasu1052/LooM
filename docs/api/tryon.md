# TRYON 시그널링 계약

정본: [API.md](../API.md), [착장 스펙](../spec/05-tryon.md). 담당: 송민우.

| API | 기능 | 상태 |
|---|---|---|
| TRYON-01 | Decart 실시간 착장 시그널링 프록시 | 구현 중 |

## TRYON-01 WebSocket 시그널링

- 경로: `GET /api/try-on/signal` WebSocket 업그레이드. 배포 브라우저에서는 `wss://`를 사용한다. 같은 출처와 `CORS_ALLOWED_ORIGINS`에 정확히 등록된 FE 출처를 허용한다. 와일드카드 출처는 허용 목록에서 제외한다.
- 연결 직후 5초 이내 첫 텍스트 메시지: `{"type":"authenticate","token":"{Loom accessToken}"}`. 토큰을 URL에 넣지 않는다. 서버가 JWT, 활성 사용자와 온보딩 완료를 검증한다.
- 인증 실패, 미온보딩, 잘못된 메시지 또는 제한 검증 전 기본 차단 상태면 연결을 종료한다. 인증 메시지는 Decart에 전달하지 않는다.
- `DECART_SESSION_LIMIT_VERIFIED`는 기본 `false`다. Decart 측 120초 제한이 실제 영상 생성과 과금을 종료하는지 검증하기 전에는 유료 세션을 열지 않는다. 이 설정을 켜는 행위 자체가 제한 작동을 증명하지 않는다.
- 활성화된 경우 인증 성공 후 BE는 Decart에 TTL 30초와 `constraints.realtime.maxSessionDuration=120`인 단기 키를 발급받고(S15P31A104-187), 제한 응답이 120이 아니거나 누락되면 연결하지 않는다. 이 키는 BE의 공급자 연결에만 사용한다.
- BE가 `lucy-vton-latest`의 Decart 시그널링에 연결하면 `{"type":"ready"}`를 보낸다. 클라이언트는 Decart 시그널링 메시지를 주고받는다. 현재 SDK의 `livekit_join` 및 `livekit_room_info` 흐름에 맞춰 미디어 룸을 연결해야 한다. 성공 응답은 HTTP 공통 래퍼가 아니다.
- `ready` 이전에 클라이언트가 추가 메시지를 보내면 정책 위반(1008)으로 연결을 닫는다. 토큰 발급 작업은 타이머와 분리된 제한된 실행 풀에서 수행한다.
- Decart WebSocket 경로는 `DECART_WS_URL`로 설정하며 기본값은 `wss://api.decart.ai/v1/stream`이다. 평문 `ws://`는 로컬 모의 서버에만 허용한다.
- 인증 완료부터 120초 후 BE가 양쪽 WebSocket을 닫고, 중간에 한쪽이 종료되거나 오류가 생겨도 상대편 연결을 정리한다. 연결 준비 중 시간도 포함된다. 자동 재연결과 자동 발급은 하지 않는다.
- WebRTC 영상은 FE와 Decart 사이에서 직접 전달한다. FE는 WebSocket 종료 시 LiveKit 룸 연결과 웹캠 등 미디어 트랙을 종료하고 자동 재연결하지 않아야 한다. Vite 개발 서버는 `/api` 프록시에 `ws: true`를 사용한다. 새로고침이나 사용자의 재시작으로 새 연결은 가능하다.
- `POST /api/try-on/token`은 제거했다. 브라우저에 Decart 키 또는 단기 토큰을 제공하지 않는다. 서버의 `DECART_API_KEY`는 로그와 문서에 기록하지 않는다.
- Decart 프록시의 메시지 형식과 실제 VTON 동작, WebSocket 종료 후 WebRTC 생성 종료 및 사용량 중단은 아직 실연동 확인 전이다. **120초 과금 상한을 보장하는 것으로 취급하지 않는다.**
- 사용량 상한 (#95, S15P31A104-130). 인증 · 온보딩 · 기본 차단 검사를 통과한 뒤, Decart 키 발급 전에 검사한다.

  | 상한 | 기준 | 넘으면 닫는 코드 |
  |---|---|---|
  | 사용자별 동시 세션 | 1개 (Redis `tryon:active:{userId}`, TTL 40초, 닫힐 때 삭제) | `4409 TRYON_ALREADY_ACTIVE` |
  | 사용자별 하루 횟수 | `TRYON_DAILY_LIMIT` 기본 **0 = 제한 없음** (횟수는 계속 센다). 양수면 그 횟수, KST 날짜 기준, **Decart 키 발급에 성공한 횟수**만 센다 (Redis `tryon:daily:{userId}:{yyyyMMdd}`) | `4429 TRYON_DAILY_LIMIT` |
  | 서비스 전체 동시 세션 | `TRYON_MAX_CONCURRENT` 기본 5개 (BE 메모리 카운터, 단일 인스턴스 전제) | `4503 TRYON_BUSY` |

  Redis 를 쓸 수 없으면 과금 보호를 위해 착장을 막고 `1011` 로 닫는다. 남은 횟수 조회 API 는 없다.

## FE 구현 (S15P31A104-62)

- `frontend/src/features/tryon/signaling.ts` — Decart SDK 를 쓰지 않고 native WebSocket 으로 위 계약을 그대로 따른다. SDK 는 `api_key` 를 쿼리에 넣고 연결 직후 `livekit_join` 을 보내며 끊기면 자동 재연결(5회, 끌 수 없음)해서 `authenticate` 선행 · `ready` 전 침묵 · 재연결 금지(#77)와 맞지 않는다.
- 흐름: WS 열림 → `authenticate` → `ready` → `livekit_join` → `livekit_room_info{livekit_url, token}` → `livekit-client`(~2.20, `reconnectPolicy` 재시도 없음) 로 룸 join · 웹캠 publish · 원격 비디오 표시 → `set_image{image_data, prompt, enhance_prompt:false}`.
- 코디 → 참조 이미지: 상의 · 하의 · 아우터 이미지를 캔버스에 세로 합성한 JPEG 1장(base64). `set_image` 는 1장이 전체 상태라 [코디 입기] 로 적용하면 다시 보낸다 (‹ › 넘김은 미리보기, S15P31A104-153). 쇼핑몰 이미지는 `crossOrigin=anonymous` 로 읽어야 하며 CORS 가 막히면 안내만 하고 세션은 유지한다 (BE 이미지 프록시는 별도 티켓).
- 착장 프롬프트 (S15P31A104-163, 프로토타입에서 시험 완료): `set_image` 에 `prompt` 를 같이 보내고 `enhance_prompt` 는 `false` 로 우리가 쓴 문장이 그대로 쓰이게 한다. 코디를 바꿀 때마다 이미지와 프롬프트를 항상 같이 다시 보낸다. 문장은 `Substitute the outfit with {상의}, {하의}, and {아우터}, with the outer layer worn open over the top.` (아우터 없으면 `Substitute the outfit with {상의} and {하의}.`), 아우터는 항상 열고 입는다. 목표 700자 이하, 절대 한도 949자(넘으면 Decart 가 `Prompt is too long` 으로 연결을 끊는다). 사진상 `dress` · `accessory` 는 착장 대상에서 뺀다. 모델은 `lucy-vton-latest` 그대로. 구현: `frontend/src/features/tryon/tryOnPrompt.ts`
- 카메라와 착장은 따로 켠다. [카메라 켜기] 로 웹캠 미리보기를 먼저 띄우고, 카메라가 켜져 있을 때만 [착장 시작] 으로 연결한다. [카메라 끄기] 는 진행 중인 착장도 끝낸다. 페이지에 들어와도 카메라는 자동으로 켜지 않는다.
- WS 가 닫히면(BE 120초 · 오류 · 사용자 종료) 룸 연결과 룸에 올린 웹캠 트랙 사본을 정리하고 종료 상태를 보인다. 카메라는 켜 둔 채 미리보기로 돌아가며, [다시 시작] 은 새 연결. 남은 시간 카운트다운은 표시하지 않는다.
- 사용량 상한 종료 코드(S15P31A104-131): 4409 다른 창에서 진행 중 · 4429 오늘 횟수 소진 · 4503 이용자 많음 안내를 보인다. 4429 는 새로고침 전까지 [다시 시작] 을 끈다. 남은 횟수는 보여주지 않는다 (조회 API 없음).
- 로컬 실연동은 `DECART_API_KEY` + `DECART_SESSION_LIMIT_VERIFIED=true` 가 있어야 하며 착장 e2e(-65) 에서 확인한다. `image_data` 가 raw base64 인지 data URL 인지는 SDK 소스로 확정하지 못해 raw base64 로 보낸다 — 실연동에서 확인.

## 검증 기록

- [x] 모의 테스트: 인증 실패 시 공급자 연결 없음, 서버 타이머의 양쪽 연결 종료, 연결 중 사용자 종료 시 늦게 도착한 공급자 연결 정리.
- [x] 모의 테스트: 미검증 시 공급자 호출 차단, 단기 키의 TTL·세션 제한 요청과 응답 제한 검증.
- [x] 사용량 상한: 종료 코드 4409 · 4429 · 4503 · 1011, 발급 성공 때만 횟수 증가, 종료 시 자리 반환 (모의) · 동시 1세션 · KST 날짜 경계 · 전체 상한 (테스트 Redis).
- [ ] 실제 WebSocket 핸드셰이크와 사용자 인증, 동일 출처 배포 확인.
- [ ] FE WebRTC와 Decart VTON 실제 영상 생성 및 신호 메시지 호환성 확인.
- [ ] 공급자 생성 종료 이벤트와 사용량을 확인하여 BE 종료 후 과금 중단 여부 검증.

### 2026-10-30 프록시 실연동 1회 시험

- 운영 DB를 사용하지 않도록 인증과 사용자 조회만 모의 처리한 임시 서버에서 실제 프록시 코드와 Decart를 연결했다. 샘플 캔버스 영상과 생성한 참조 이미지를 사용했다.
- Decart의 answer, session_id, 원격 트랙 및 이미지 응답을 받았지만 영상 프레임은 수신하지 못했다. 약 17.7초에 `generation_ended`가 `reason=error`, `seconds=0`으로 수신되고 연결이 종료되었다.
- 30초에 도달하지 못해 BE 시간 제한의 실제 Decart 영상·과금 종료 효과는 판정할 수 없었다. 사용자는 시험 전후 잔액이 48 credits로 동일했다고 확인했다.

### 2026-10-30 LiveKit 방식 프록시 재시험 1회

- 현재 Decart SDK의 `livekit_join` 흐름을 따라 임시 클라이언트를 구성하고, 모의 인증과 실제 BE 프록시를 거쳐 Decart에 1회 연결했다. 실제 웹캠과 운영 DB는 사용하지 않았다.
- 룸 연결, 입력 영상 발행, `generation_started`, 누적 생성 시간 20초까지의 `generation_tick`과 원격 영상 프레임 수신을 확인했다. 관찰 종료 시점까지 누적 수신 프레임은 340개다.
- BE 시그널링은 시험 시작 약 30.2초에 닫혔으나, 40초 관찰 종료 시점에 LiveKit 룸 상태는 여전히 연결 중이었다. 프레임의 종료 전후 시점과 실제 과금 내역은 기록하지 못해 영상 생성과 과금 중단 여부는 판정할 수 없다. 이후 클라이언트 안전장치로 룸을 정리했다.
- 사용자 확인: 재시험 전후 표시된 누적 사용량은 48에서 96 credits로 증가했다. 총 48 credits 증가만으로는 30초 종료 전후의 사용량을 분리할 수 없다.
- 시그널링 종료만으로 미디어 룸 종료를 보장한다고 판단하면 안 된다. FE의 룸 종료 처리와 Decart 서버 측 종료·과금 확인이 필요하다. 이전 시험에서 일반 WebRTC offer를 사용한 차이는 유력한 원인이나, 당시 오류 원인을 확정한 것은 아니다.

### 2026-10-30 내부 30초 제한 토큰 실연동 1회

- 임시 서버에서만 검증 전 차단을 해제하고, 실제 BE 발급 코드를 통해 세션 최대 30초 제한 응답을 검증한 단기 키를 1회 발급했다. 샘플 영상과 모의 사용자 인증으로 Decart LiveKit 세션을 1회 연결했다.
- `generation_started`와 20초까지 누적 생성 시간 이벤트를 받았다. BE 시그널링 종료는 시험 시작 약 30.318초였으며, 종료 전 영상 프레임 326개와 종료 후 5개를 받았다. 마지막 프레임은 약 30.682초였고 약 40초 관찰 종료까지 추가 프레임은 없었다.
- 관찰 종료 시 LiveKit 룸 상태는 여전히 연결로 표시되었고, 클라이언트 안전장치로 룸을 정리했다. 종료 직후 프레임의 생성 시점은 확인되지 않았고 과금 내역은 사용자 확인 전이다.
- BE 시그널링 종료와 공급자 토큰 제한이 같은 시험에 함께 적용되어, 프레임이 멈춘 원인을 분리하거나 서버의 과금 종료를 확정할 수 없다. 기본 차단은 유지한다.

## 체크리스트

- [x] 인증, 30초 제한 요청 및 기본 차단 정책 명시
- [x] 실제 단기 토큰 발급과 샘플 영상 생성 확인
- [ ] 실제 사용자 인증과 FE WebRTC 연결 확인
- [ ] Decart 영상 생성 및 과금 종료 확인
