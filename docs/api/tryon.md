# TRYON API

정본: [API.md](../API.md), [착장 스펙](../spec/05-tryon.md). 담당: 송민우.

| API | 기능 | 상태 |
|---|---|---|
| TRYON-01 | Decart 단기 토큰 발급 | 구현 중 |

## TRYON-01 토큰 발급

- `POST /api/try-on/token`, 로그인과 온보딩 완료 필요.
- Header: `Authorization: Bearer {accessToken}`. Path, Query, Body 없음.
- 성공: 200, `Cache-Control: no-store`, `{"data":{"token":"{clientToken}","expiresIn":29}}`.
- `token`은 Decart 응답의 단기 `apiKey`. `expiresIn`은 응답 시점 남은 초(최대 30초, 내림)다. 발급 요청 TTL은 30초다 (#78).
- 발급 시 `constraints.realtime.maxSessionDuration=30`을 요청한다. 공급자 응답에서 30초 제한을 확인하지 못하면 토큰을 반환하지 않고 503으로 처리한다 (#79).
- 인증 실패 또는 탈퇴 사용자 401 `UNAUTHORIZED`, 온보딩 미완료 403 `ONBOARDING_REQUIRED`, 제공자 실패 또는 키 미설정 503 `TRYON_PROVIDER_UNAVAILABLE`.
- 서버는 `DECART_API_KEY`로 Decart 토큰을 요청한다. 실제 키와 토큰은 로그 및 문서에 적지 않는다.
- FE는 연결 직전에 토큰을 발급한다. 연결이 끊기면 자동 재발급·재연결 없이 종료 상태를 유지하며, 사용자가 다시 시작할 때 새 토큰을 요청한다 (#77). 이미 연결된 세션은 토큰 만료로 종료되지 않는다.
- FE는 연결 시도부터 30초 이내에 SDK 연결을 종료하고 사용한 토큰을 폐기한다. 사용자의 새로고침이나 재시작은 새 토큰 발급을 허용한다. 기존 토큰 재사용 및 자동 재연결은 금지한다.
- FE 종료 처리는 보조 안전장치다. 브라우저가 중단되어도 과금이 끝나려면 Decart의 세션 제한이 서버 측에서 강제되어야 하며, 실제 강제 종료와 만료된 토큰의 재사용 차단은 아직 검증되지 않았다.
- 토큰 유효시간과 세션 최대 길이는 별개다. 30초 세션 제한의 실제 종료와 과금은 Decart 실연동으로 검증해야 한다.
- 외부 모델 제한, origin 제한, 남용 방지 및 동시 사용 제한 정책은 TBD.

## 체크리스트

- [x] 인증과 공통 응답 계약 기재
- [x] 실제 Decart 키를 이용한 토큰 발급 및 30초 제한 응답 확인 (로컬 중계 서버 사용)
- [ ] 실제 사용자 인증 API와 FE 착장 화면의 연동 확인
- [ ] 30초 세션 종료와 Decart 사용량·과금 확인
- [ ] Swagger와 FE 응답 계약 확인
