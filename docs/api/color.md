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

## BE ↔ AI — `POST /color/diagnose` (S15P31A104-44)

BE 가 접수된 진단을 처리할 때 호출하는 **내부** FastAPI 엔드포인트 (`backend_ai/app/api/routes/color.py`).
외부 공개 API 가 아니므로 `/api` 접두어 · `data` 래퍼 · 인증([API.md 1.2~1.3](../API.md))을 쓰지 않는다.
구현: facer 얼굴 검출·파싱으로 얼굴+머리만 남긴 뒤(RGB-M) ConvNeXt 12톤 분류. 사진은 응답 후 즉시 폐기한다 (#39).

### Request

```http
POST /color/diagnose
Content-Type: multipart/form-data
```

| 필드 | 타입 | 필수 | 설명 |
|---|---|---|---|
| `image` | File | Y | 얼굴 사진 1장 (COLOR-01 로 받은 원본 그대로) |

### Response — `200 OK`

파이프라인이 끝까지 돌면 성공·실패 모두 `200`. `status` 로 구분한다 (`null` 필드는 생략).

```json
{ "status": "COMPLETED", "personalColor": "SPRING_BRIGHT", "confidence": 0.9731,
  "modelVersion": "convnext_base_20261028_v1", "elapsedMs": 2100 }
```

```json
{ "status": "FAILED", "failureCode": "FACE_NOT_FOUND", "failureMessage": "얼굴을 찾지 못했습니다. …",
  "modelVersion": "convnext_base_20261028_v1", "elapsedMs": 850 }
```

| 필드 | 타입 | 설명 |
|---|---|---|
| `status` | String | `COMPLETED` \| `FAILED` — BE 가 `DiagnosisStatus` 전이에 사용 (#56) |
| `personalColor` | String | COMPLETED 만. [API.md 4장](../API.md) `PersonalColor` 12톤 값 |
| `confidence` | Number | COMPLETED 만. 0~1, 소수 4자리 — DECIMAL(5,4) (#38) |
| `failureCode` | String | FAILED 만. 아래 표. `personal_color_diagnoses.failure_code` 로 저장 |
| `failureMessage` | String | FAILED 만. 사용자 표시용 한글 문구 (`failure_reason` 저장용) |
| `modelVersion` | String | 체크포인트 버전. 이력에 저장 (#56) |
| `elapsedMs` | Integer | AI 서버 내부 처리 시간 |

### failureCode (ErrorCode 가 아니라 진단 실패 사유 값)

[API.md 5장](../API.md) ErrorCode 와 별개 네임스페이스 — HTTP 오류가 아니라 "진단이 왜 FAILED 인가"다.

| 값 | 조건 |
|---|---|
| `FACE_NOT_FOUND` | 얼굴 검출 0건 |
| `MULTIPLE_FACES` | 얼굴 검출 2건 이상 |
| `LOW_QUALITY` | 사진 비율·해상도 미달, 얼굴 마스크가 기준(100px)보다 작음 |
| `INVALID_IMAGE` | 이미지 디코딩 불가 |

### HTTP 오류 (BE 처리 기준)

| HTTP | 조건 | BE 처리 |
|---|---|---|
| `422` | `image` part 누락 (FastAPI 검증) | BE 버그 — FAILED 처리 후 조사 |
| `503` | 모델·가중치 로드 실패 (`detail` 에 사유) | 재시도 대상. COLOR-01 접수 시점이면 `AI_SERVICE_UNAVAILABLE` |
| 연결 실패 · 타임아웃 | AI 서버 다운 · 응답 지연 | 연결 2초 · 읽기 20초(`loom.ai.color-timeout`), 재시도 없음 → FAILED(`AI_UNAVAILABLE`) (S15P31A104-102) |

### AI 메모

```text
모델 · 버전: timm convnext_base.fb_in22k_ft_in1k 파인튜닝 (S15P31A104-23~25 · FFHQ 재학습 -85), 체크포인트 convnext_base_20261028_v1
입력: multipart image 1장 → facer(retinaface + FaRL LaPa) 마스킹 → 224×224
출력: PersonalColor + confidence, 실패 시 failureCode
가중치: git 밖. backend_ai .env 의 COLOR_CHECKPOINT · FACER_WEIGHTS_DIR (.env.example 참조)
Timeout · Fallback: 처리 목표 ≤ 5초 — CPU(torch 2.7.1) 실측 워밍업 후 3.6~4.9초(1384×920 입력 3.8초),
  모델 로드 포함 첫 요청 11.4초, 실패 응답(FACE_NOT_FOUND 등)은 0.1초 내.
  운영 EC2(2코어·4스레드) 실측 5.4~6.3초. BE 읽기 타임아웃 20초 (-102)
```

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
