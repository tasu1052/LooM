# CLOSET-02 · 04 단품 추가 · 삭제

> 색인 [closet.md](closet.md) · 공통 계약 [../API.md](../API.md) · Jira S15P31A104-56 · 결정 #60 #62

## CLOSET-02 단품 추가

Method: `POST`
URI: `/api/closet/clothes`
Progress: `진행 중`
인증: `필요`
사용 화면: `코디 추천` (카드의 [이 단품만 담기])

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
{ "clothesId": 101 }
```

| 필드 | 타입 | 필수 | 설명 |
|---|---|---|---|
| `clothesId` | Long | Y | 담을 의류 |

### 처리 기준

- `clothes` 에 없거나 soft delete 된 의류 → `404 RESOURCE_NOT_FOUND`
- 같은 사용자가 이미 담은 의류(`UNIQUE(user_id, clothes_id)`) → `409 ALREADY_SAVED`. 동시 요청이 UNIQUE 에 걸려도 같은 409
- Transaction: 존재 확인 + INSERT 한 트랜잭션

### Response

#### 201 Created

```json
{ "data": { "closetClothesId": 12 } }
```

| 필드 | 타입 | 설명 |
|---|---|---|
| `closetClothesId` | Long | CLOSET-01 의 `closetEntryId`(SINGLE) · CLOSET-04 삭제 키 |

### Exception

| HTTP | Code | 조건 |
|---|---|---|
| `400` | `VALIDATION_ERROR` | clothesId 누락 · 숫자 아님 |
| `401` | `UNAUTHORIZED` | 토큰 없음 · 만료 |
| `404` | `RESOURCE_NOT_FOUND` | 의류 없음 · 삭제됨 |
| `409` | `ALREADY_SAVED` | 이미 옷장에 있음 |

### 프론트 처리

```text
[담기] → 201 이면 버튼을 "담김" 으로. 409 도 "담김" 으로 처리 (이미 있는 상태)
404 → "판매 종료된 상품"
```

### Backend 메모

```text
Transaction 범위: ClosetService.addClothes
멱등성: 아님 — 2회째는 409
외부 API: 없음
Index: UNIQUE(user_id, clothes_id)
```

### 테스트 체크리스트

- [x] 정상 요청 (201)
- [ ] 인증 실패 (JWT -34 이후)
- [x] 남의 리소스 접근 (해당 없음 — 의류는 공용)
- [x] 잘못된 입력값 (400)
- [x] 데이터 없음 (404)
- [x] 동일 요청 재전송 (409)
- [x] 외부 API 실패 (해당 없음)
- [ ] Swagger 와 문서 일치

## CLOSET-04 단품 삭제

Method: `DELETE`
URI: `/api/closet/clothes/{closetClothesId}`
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
| `closetClothesId` | Long | Y | CLOSET-01 의 `closetEntryId`(SINGLE) |

#### Query Parameter

해당 없음

#### Body

해당 없음

### 처리 기준

- 본인 소유만. 없음 · 타인 소유 모두 `404` (#62)
- hard delete. 이 단품을 쓰는 세트 · 코디는 그대로 남는다 (#60)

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
Transaction 범위: ClosetService.deleteClothes
멱등성: 2회째는 404
외부 API: 없음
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
