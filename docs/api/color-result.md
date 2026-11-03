# COLOR 진단 상태/결과 조회

색인 · 도메인 공통 규칙은 [color.md](color.md).

## COLOR-02 진단 상태/결과 조회

Method: `GET`
URI: `/api/personal-color/diagnoses/{diagnosisId}`
Progress: `진행 중`
인증: `필요`
사용 화면: `온보딩 ③ 퍼스널 컬러` · `마이페이지 재진단`

접수한 진단의 상태를 폴링한다. COMPLETED 면 톤과 확신도를, FAILED 면 사용자에게 보여줄 실패 사유를 함께 준다.

### Request

#### Header

```http
Authorization: Bearer {accessToken}
```

#### Path Variable

| 필드 | 타입 | 필수 | 설명 |
|---|---|---|---|
| `diagnosisId` | Long | Y | COLOR-01 이 반환한 진단 ID |

#### Query Parameter

| 필드 | 타입 | 필수 | 기본값 | 설명 |
|---|---|---|---|---|

#### Body

해당 없음.

### 처리 기준

- 본인 진단만 조회. 타인 소유 · 없는 ID 는 `404` (존재 비노출, #62)
- `status` 는 `DiagnosisStatus` enum. `COMPLETED` 면 `personalColor` · `confidence` 가 반드시 있고, `FAILED` 면 `failureReason` 이 반드시 있다. 그 외 상태에서 세 필드는 `null`
- `failureReason` 은 사용자 표시용 한글 문장. 원인 분류(`failure_code`)는 이력에만 저장 (#56)
- 조회는 상태를 바꾸지 않는다 (멱등)

### Response

#### 200 OK

```json
{
  "data": {
    "diagnosisId": 7,
    "status": "COMPLETED",
    "personalColor": "SUMMER_COOL",
    "confidence": 0.8215,
    "failureReason": null
  }
}
```

| 필드 | 타입 | 설명 |
|---|---|---|
| `diagnosisId` | Long | 진단 이력 ID |
| `status` | `DiagnosisStatus` | `PENDING` `PROCESSING` `COMPLETED` `FAILED` |
| `personalColor` | `PersonalColor` \| null | COMPLETED 에서만 값 존재 |
| `confidence` | Number \| null | 0~1 (DECIMAL(5,4)). COMPLETED 에서만 값 존재 |
| `failureReason` | String \| null | FAILED 에서만 값 존재. 사용자 표시용 |

한글명 · 팔레트를 응답에 포함할지는 **TBD** — 현재 FE 는 정적 상수(#42, `frontend/.../model/palette.ts`)로 표시하며, 시드(#58) 연동 시 이 응답 확장과 FE 교체를 같은 MR 에서 한다.

### Exception

| HTTP | Code | 조건 |
|---|---|---|
| `401` | `UNAUTHORIZED` | 토큰 없음 · 만료 |
| `404` | `RESOURCE_NOT_FOUND` | 없는 ID · 타인 소유 (#62) |

### 프론트 처리

```text
2초 간격 폴링. 일시 오류는 연속 2회까지 조용히 재시도, 120초 초과 시 지연 안내 + 재촬영
COMPLETED → 톤 · 확신도 · 팔레트 표시 → [저장] 시 USER-02/03 의 personalColor 로 반영 (#57)
FAILED → failureReason 표시 + 재촬영 / 다른 사진 업로드
```

### Backend 메모

```text
Transaction 범위: 읽기 전용
멱등성 / 재전송 제한: 멱등 조회
외부 API: 없음 (비동기 작업 결과를 DB 에서 읽음)
Index: personal_color_diagnoses(user_id)
```

### 테스트 체크리스트

- [x] 정상 요청 (상태별 PENDING · PROCESSING · COMPLETED · FAILED)
- [x] 인증 실패 (인증 필요 API 만)
- [x] 남의 리소스 접근 → 404
- [ ] 잘못된 입력값
- [x] 데이터 없음 → 404
- [x] 동일 요청 재전송 (멱등)
- [x] 외부 API 실패 — 해당 없음
- [ ] Swagger 와 문서 일치
