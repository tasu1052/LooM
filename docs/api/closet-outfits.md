# CLOSET-03 · 05 세트 추가 · 삭제

> 색인 [closet.md](closet.md) · 공통 계약 [../API.md](../API.md) · Jira S15P31A104-56 · 결정 #31 #60 #62

## CLOSET-03 세트 추가

Method: `POST`
URI: `/api/closet/outfits`
Progress: `진행 중`
인증: `필요`
사용 화면: `코디 추천` (완성 화면의 [세트 담기])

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
{ "clothesIds": { "top": 101, "bottom": 203, "outer": 305 } }
```

| 필드 | 타입 | 필수 | 설명 |
|---|---|---|---|
| `clothesIds` | Object<슬롯, Long> | Y | 슬롯 키 `top` `bottom` `outer` `shoes` `hat`. `top` · `bottom` 필수, 나머지 선택, 슬롯당 1개 |

### 처리 기준

- 키가 슬롯 외 값이거나 `top` · `bottom` 이 없거나 값이 null → `400 VALIDATION_ERROR`
- 구성 의류 중 하나라도 없거나 soft delete → `404 RESOURCE_NOT_FOUND` (저장 없음)
- 같은 사용자에게 **같은 구성**(슬롯 · id 전부 동일) 세트가 이미 있으면 → `409 ALREADY_SAVED`
- 통과하면 `closet_outfits` 1행 + 구성 단품 중 옷장에 없는 것만 `closet_clothes` INSERT (#31). 이미 있는 단품은 그대로
- 세트는 수정 불가 (#31). 바꾸려면 삭제 후 재담기
- Transaction: 전체 한 트랜잭션. 실패 시 단품도 남지 않음

### Response

#### 201 Created

```json
{ "data": { "closetOutfitId": 7 } }
```

| 필드 | 타입 | 설명 |
|---|---|---|
| `closetOutfitId` | Long | CLOSET-01 의 `closetEntryId`(SET) · CLOSET-05 삭제 키 · OUTFIT-01 의 유래 `closetOutfitId` |

### Exception

| HTTP | Code | 조건 |
|---|---|---|
| `400` | `VALIDATION_ERROR` | clothesIds 비었음 · 슬롯 키 외 값 · top/bottom 누락 · 값 null |
| `401` | `UNAUTHORIZED` | 토큰 없음 · 만료 |
| `404` | `RESOURCE_NOT_FOUND` | 구성 의류 없음 · 삭제됨 |
| `409` | `ALREADY_SAVED` | 같은 구성 세트가 이미 있음 |

### 프론트 처리

```text
완성 화면의 선택 결과(단계별 selectedItems)를 슬롯 키로 보냄. 201 → "옷장에 담겼어요" + 구성 단품도 들어갔음을 안내
409 → 이미 담긴 세트. 404 → 판매 종료 단품 표시 후 재선택 유도
```

### Backend 메모

```text
Transaction 범위: ClosetService.addOutfit (세트 + 단품 INSERT)
멱등성: 아님 — 같은 구성 2회째는 409
외부 API: 없음
Index: closet_outfits(user_id) TBD. 중복 검사는 user 의 세트를 읽어 메모리 비교 (JSONB 동등 비교 대신)
```

### 테스트 체크리스트

- [x] 정상 요청 (없는 단품만 자동 저장)
- [ ] 인증 실패 (JWT -34 이후)
- [x] 남의 리소스 접근 (해당 없음)
- [x] 잘못된 입력값 (슬롯 외 키 · top 만 → 400)
- [x] 데이터 없음 (404)
- [x] 동일 요청 재전송 (409)
- [x] 외부 API 실패 (해당 없음)
- [ ] Swagger 와 문서 일치

## CLOSET-05 세트 삭제

Method: `DELETE`
URI: `/api/closet/outfits/{closetOutfitId}`
Progress: `진행 중`
인증: `필요`
사용 화면: `나의 옷장`

### Request

#### Header
```http
Authorization: Bearer {accessToken}
```

#### Path Variable

| 필드 | 타입 | 필수 | 설명 |
|---|---|---|---|
| `closetOutfitId` | Long | Y | CLOSET-01 의 `closetEntryId`(SET) |

#### Query Parameter

해당 없음

#### Body

해당 없음

### 처리 기준

- 본인 소유만. 없음 · 타인 소유 모두 `404` (#62)
- hard delete. 세트만 지운다 — 자동 저장됐던 구성 단품, 이 세트에서 만든 코디(`cody.closet_outfit_id`) 는 남는다 (#60)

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
삭제 확인 ("구성 단품은 옷장에 남아요") → 204 면 목록에서 제거
```

### Backend 메모

```text
Transaction 범위: ClosetService.deleteOutfit
멱등성: 2회째는 404
외부 API: 없음
cody.closet_outfit_id 가 NOT NULL FK 라 코디가 참조 중이면 DB 가 삭제를 거부한다 — erd.md 열린 질문(NULL 허용 / ON DELETE SET NULL) 과 함께 -57 에서 확정
```

### 테스트 체크리스트

- [x] 정상 요청 (204)
- [ ] 인증 실패 (JWT -34 이후)
- [x] 남의 리소스 접근 (404)
- [x] 잘못된 입력값 (400)
- [x] 데이터 없음 (404)
- [x] 동일 요청 재전송 (404)
- [x] 외부 API 실패 (해당 없음)
- [ ] Swagger 와 문서 일치
