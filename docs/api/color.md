# COLOR 퍼스널 컬러

화면 흐름은 [spec/06-personal-color.md](../spec/06-personal-color.md), 공통 계약은 [API.md](../API.md).
COLOR 는 유일한 **접수 → 폴링** 비동기 도메인이다 ([API.md 1.4](../API.md), #4). 200줄 규칙으로 상세를 둘로 나눴다.

| ID | API | Method | URI | 인증 | 상세 |
|---|---|---|---|---|---|
| COLOR-01 | 진단 접수 | `POST` | `/api/personal-color/diagnoses` | 필요 | [color-diagnosis.md](color-diagnosis.md) |
| COLOR-02 | 진단 상태/결과 조회 | `GET` | `/api/personal-color/diagnoses/{diagnosisId}` | 필요 | [color-result.md](color-result.md) |

이 문서의 계약은 FE 구현(`frontend/src/features/personal-color/api.ts`, S15P31A104-51)과 함께 확정했다. BE(S15P31A104-50) 구현이 달라져야 하면 이 문서와 FE 를 같은 MR 에서 고친다.

## 도메인 공통 규칙

| 항목 | 기준 |
|---|---|
| 진단 이력 | 접수 1회 = `personal_color_diagnoses` 1행, 상태 `PENDING → PROCESSING → COMPLETED \| FAILED` (#56). 이력은 보관한다 |
| 사진 | 진단 종료(COMPLETED · FAILED) 후 **삭제** (#39). 현재는 서버 메모리에만 두고 AI 호출 후 버린다. 큐 · 유실 복구 · 타임아웃은 **TBD** ([DECISIONS "아직 안 정한 것"](../DECISIONS.md)) |
| 프로필 반영 | COLOR API 는 프로필을 **저장하지 않는다** (#57). 사용자가 결과 확인 후 USER-02(온보딩) · USER-03(마이페이지)의 `personalColor` 로 저장 |
| 결과 체계 | `PersonalColor` 12톤 + `confidence` DECIMAL(5,4) 0~1 (#37 #38 #58). 한글명 · 설명 · 팔레트는 DB 시드(`personal_color` · `personal_color_palette`) |
| 재진단 | 횟수 제한 없음 (#41) |

## 이 도메인의 ErrorCode

[API.md 5장](../API.md)의 공통 코드만 쓴다. 새 코드 없음.

| HTTP | Code | 쓰는 곳 |
|---|---|---|
| `400` | `VALIDATION_ERROR` | `image` 누락 · JPEG/PNG 아님 · 10MB 초과 (COLOR-01) |
| `401` | `UNAUTHORIZED` | 토큰 없음 · 만료 |
| `404` | `RESOURCE_NOT_FOUND` | 없는 진단 ID · 타인 소유 (#62, COLOR-02) |
| `503` | `AI_SERVICE_UNAVAILABLE` | 현재 사용하지 않음 — AI 장애는 COLOR-02 `FAILED` 로 전달 |

## 체크리스트

- [x] 담당 API 전부 위 템플릿으로 작성 (COLOR-01 ~ 02)
- [x] URI · Method 가 `docs/API.md` 3장과 일치
- [x] Enum · ErrorCode 가 `docs/API.md` 4·5장 값만 사용
- [x] 다른 도메인이 의존하는 필드명 충돌 없음 — `personalColor` 는 USER-01/02/03 과 같은 이름
