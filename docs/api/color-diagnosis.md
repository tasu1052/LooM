# COLOR 진단 접수

색인 · 도메인 공통 규칙은 [color.md](color.md).

## COLOR-01 진단 접수

Method: `POST`
URI: `/api/personal-color/diagnoses`
Progress: `진행 중`
인증: `필요`
사용 화면: `온보딩 ③ 퍼스널 컬러` · `마이페이지 재진단`

사용자가 웹캠으로 촬영하거나 업로드한 얼굴 사진 1장으로 퍼스널 컬러 진단을 접수한다. 처리는 비동기이며 응답은 접수 완료만 뜻한다.

### Request

#### Header

```http
Content-Type: multipart/form-data
Authorization: Bearer {accessToken}
```

#### Path Variable

| 필드 | 타입 | 필수 | 설명 |
|---|---|---|---|

#### Query Parameter

| 필드 | 타입 | 필수 | 기본값 | 설명 |
|---|---|---|---|---|

#### Body

multipart part 1개.

| 필드 | 타입 | 필수 | 설명 |
|---|---|---|---|
| `image` | File | Y | 얼굴 사진 1장. `image/jpeg` · `image/png`, 최대 **10MB** (해상도 제한 없음) |

### 처리 기준

- 사용자는 토큰에서 결정한다. 요청에 userId 없음 ([API.md 1.3](../API.md))
- `image` part 가 없거나 이미지 MIME 이 아니면 `400 VALIDATION_ERROR`
- 접수 시 `personal_color_diagnoses` 행을 `PENDING` 으로 생성하고 `202` 반환. AI 호출은 응답 밖(비동기)에서 수행
- 얼굴 검출 여부는 접수 시점에 검사하지 않는다 — 실패는 폴링(COLOR-02)의 `FAILED` 로 전달
- 같은 사용자의 진행 중 진단이 있어도 접수한다 (재진단 제한 없음 #41)
- Transaction: 이력 행 생성까지. 커밋 뒤 별도 스레드에서 AI 를 호출한다
- 사진은 **서버 메모리에만** 두고 AI 호출이 끝나면 버린다 — 디스크 · GCS 에 저장하지 않는다 (#39). 서버가 진단 중에 재시작되면 그 진단은 `PROCESSING` 에 남는다 (유실 복구 TBD)
- AI 장애 · 타임아웃은 접수 응답(`503`)이 아니라 폴링의 `FAILED` 로 전달한다 (`failure_code=AI_UNAVAILABLE`). AI 가 모르는 톤 코드를 주면 `FAILED` (`UNKNOWN_RESULT`)
- AI 호출은 `AiColorDiagnoseClient` 가 FastAPI `/color/diagnose` 를 부른다 (S15P31A104-102). 계약은 [color.md](color.md) "BE ↔ AI" 절

### Response

#### 202 Accepted

```json
{
  "data": { "diagnosisId": 7 }
}
```

| 필드 | 타입 | 설명 |
|---|---|---|
| `diagnosisId` | Long | 생성된 진단 이력 ID. COLOR-02 폴링에 사용 |

### Exception

| HTTP | Code | 조건 |
|---|---|---|
| `400` | `VALIDATION_ERROR` | `image` 누락 · 빈 파일 · JPEG/PNG 아님 · 10MB 초과 |
| `401` | `UNAUTHORIZED` | 토큰 없음 · 만료 |
| `503` | `AI_SERVICE_UNAVAILABLE` | 현재 사용하지 않음 — AI 장애는 COLOR-02 의 `FAILED` 로 전달 |

### 프론트 처리

```text
촬영 가이드 → 웹캠 캡처(image/jpeg) 또는 파일 업로드 → multipart 전송
202 수신 → COLOR-02 를 2초 간격 폴링
400 · 503 → 오류 안내 + 재촬영 / 재시도
```

### Backend 메모

```text
Transaction 범위: 이력 행 생성
멱등성 / 재전송 제한: 없음 (재진단 무제한 #41)
외부 API: FastAPI /color/diagnose (S15P31A104-44 · BE 연동 -102)
Index: personal_color_diagnoses(user_id)
```

### AI 메모

```text
모델 · 버전: ConvNeXt 12톤 (S15P31A104-23~27), model_version 을 이력에 저장 (#56)
입력: 얼굴 사진 1장
출력: PersonalColor 12톤 code + confidence(0~1), 실패 시 failure_code (FACE_NOT_FOUND · MULTIPLE_FACES 등) — 계약은 color.md "BE ↔ AI" 절
Timeout · Fallback: 연결 2초 · 읽기 20초(loom.ai.color-timeout). 재시도 없음. 503 · 연결 실패 · 타임아웃은 FAILED(AI_UNAVAILABLE), 422 등 그 밖의 응답은 FAILED(UNKNOWN_RESULT) + error 로그
실패 코드 → 사용자 문장: FACE_NOT_FOUND · MULTIPLE_FACES · LOW_QUALITY · INVALID_IMAGE · AI_UNAVAILABLE, 그 외는 공통 문장
```

### 테스트 체크리스트

- [x] 정상 요청
- [x] 인증 실패 (인증 필요 API 만)
- [x] 남의 리소스 접근 — 해당 없음 (리소스 미지정)
- [x] 잘못된 입력값
- [x] 데이터 없음 — 해당 없음
- [x] 동일 요청 재전송
- [x] 외부 API 실패
- [ ] Swagger 와 문서 일치
