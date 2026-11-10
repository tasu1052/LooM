# OUTFIT-01 · 05 코디 생성 · 삭제

> 색인 [outfit.md](outfit.md) · 공통 계약 [../API.md](../API.md) · Jira S15P31A104-57 · 결정 #32 #60 #62 #76

## OUTFIT-01 코디 생성

Method: `POST`
URI: `/api/outfits`
Progress: `진행 중`
인증: `필요`
사용 화면: `나의 옷장` ([코디 만들기] · 세트 카드의 [코디로])

옷장 단벌을 슬롯별로 골라 코디를 만들거나, 담아둔 세트를 그대로 코디로 만든다.

### Request

#### Header
```http
Authorization: Bearer {accessToken}
Content-Type: application/json
```

#### Path Variable

해당 없음

#### Query Parameter

해당 없음

#### Body

```json
{ "clothesList": { "top": 101, "bottom": 203, "outer": 305 } }
```
```json
{ "closetOutfitId": 7 }
```

| 필드 | 타입 | 필수 | 설명 |
|---|---|---|---|
| `clothesList` | Object<슬롯, Long> | 둘 중 하나 | 슬롯 키 `top` `bottom` `outer` (신발 · 모자 없음, #103). **필수 슬롯 없음 — 1개 이상** (#100, 구 #32 top · bottom 필수 폐기). 값은 **내 옷장 단벌**의 `clothesId` |
| `closetOutfitId` | Long | 둘 중 하나 | 내 세트 id (CLOSET-01 의 `closetEntryId`(SET)). 구성 그대로 복사 |

### 처리 기준

- `clothesList` · `closetOutfitId` 둘 다 있거나 둘 다 없으면 → `400 VALIDATION_ERROR`
- `clothesList`: 슬롯 외 키 · 슬롯 0개 · 값 null → `400`. 값 중 하나라도 내 옷장(`closet_clothes`) 에 없으면 → `400 VALIDATION_ERROR` (저장 없음)
- `closetOutfitId`: 없음 · 타인 소유 → `404 RESOURCE_NOT_FOUND`. 통과하면 세트의 `clothes_list` 를 복사하고 `closet_outfit_id` 에 출처 기록
- 같은 구성 코디 중복은 **허용** (세트와 달리 409 없음 — 착장 프리셋이라 같은 구성을 여러 번 둘 수 있음)
- 수정 불가 (#63). 바꾸려면 삭제 후 재생성
- Transaction: 검증 + INSERT 한 트랜잭션

### Response

#### 201 Created

```json
{ "data": { "outfitId": 5 } }
```

| 필드 | 타입 | 설명 |
|---|---|---|
| `outfitId` | Long | OUTFIT-03/05 키 · TRYON-01 입력 |

### Exception

| HTTP | Code | 조건 |
|---|---|---|
| `400` | `VALIDATION_ERROR` | 둘 다/둘 다 없음 · 슬롯 외 키 · 슬롯 0개 · 값 null · 옷장에 없는 단벌 |
| `401` | `UNAUTHORIZED` | 토큰 없음 · 만료 |
| `404` | `RESOURCE_NOT_FOUND` | 세트 없음 · 타인 소유 |

### 프론트 처리

```text
슬롯 선택 화면: 후보는 CLOSET-01 type=SINGLE 결과만. 저장 → 201 → 코디 상세(OUTFIT-03) 로 이동
세트 카드 [코디로]: { closetOutfitId } 만 보냄. 400(옷장에 없는 단벌) 은 슬롯 경로에서만 남
```

### Backend 메모

```text
Transaction 범위: OutfitService.create
멱등성: 아님 — 같은 구성 2회째도 201 (새 코디)
외부 API: 없음
Migration: V3 — cody.closet_outfit_id NULL 허용 + FK ON DELETE SET NULL (#76)
옷장 검증은 슬롯당 exists 쿼리 (최대 5회)
```

### 테스트 체크리스트

- [x] 정상 요청 (슬롯 조합 · 세트 그대로)
- [ ] 인증 실패 (JWT 통합 테스트 TBD)
- [x] 남의 리소스 접근 (남의 세트 404)
- [x] 잘못된 입력값 (둘 다/둘 다 없음 · 옷장에 없는 단벌 → 400)
- [x] 데이터 없음 (404)
- [x] 동일 요청 재전송 (201, 중복 허용)
- [x] 외부 API 실패 (해당 없음)
- [ ] Swagger 와 문서 일치

## OUTFIT-05 코디 삭제

Method: `DELETE`
URI: `/api/outfits/{outfitId}`
Progress: `진행 중`
인증: `필요`
사용 화면: `나의 옷장` · `코디 상세`

### Request

#### Header
```http
Authorization: Bearer {accessToken}
```

#### Path Variable

| 필드 | 타입 | 필수 | 설명 |
|---|---|---|---|
| `outfitId` | Long | Y | 코디 id |

#### Query Parameter

해당 없음

#### Body

해당 없음

### 처리 기준

- 본인 소유만. 없음 · 타인 소유 모두 `404` (#62)
- hard delete. 구성 단벌 · 유래 세트는 그대로 (#60)

### Response

#### 204 No Content

본문 없음.

### Exception

| HTTP | Code | 조건 |
|---|---|---|
| `400` | `VALIDATION_ERROR` | id 숫자 아님 |
| `401` | `UNAUTHORIZED` | 토큰 없음 · 만료 |
| `404` | `RESOURCE_NOT_FOUND` | 없음 · 타인 소유 |

### 프론트 처리

```text
삭제 확인 → 204 면 목록에서 제거. 404 면 이미 지워진 것으로 보고 제거
```

### Backend 메모

```text
Transaction 범위: OutfitService.delete
멱등성: 2회째는 404
외부 API: 없음
```

### 테스트 체크리스트

- [x] 정상 요청 (204)
- [ ] 인증 실패 (JWT 통합 테스트 TBD)
- [x] 남의 리소스 접근 (404)
- [x] 잘못된 입력값 (400)
- [x] 데이터 없음 (404)
- [x] 동일 요청 재전송 (404)
- [x] 외부 API 실패 (해당 없음)
- [ ] Swagger 와 문서 일치
