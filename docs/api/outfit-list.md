# OUTFIT-02 · 03 코디 목록 · 상세

> 색인 [outfit.md](outfit.md) · 공통 계약 [../API.md](../API.md) · Jira S15P31A104-57 · 결정 #36 #60 #62

## OUTFIT-02 코디 목록

Method: `GET`
URI: `/api/outfits`
Progress: `진행 중`
인증: `필요`
사용 화면: `나의 옷장` · `실시간 착장` (우측 패널)

### Request

#### Header
```http
Authorization: Bearer {accessToken}
```

#### Path Variable

해당 없음

#### Query Parameter

| 필드 | 타입 | 필수 | 설명 |
|---|---|---|---|
| `page` | Integer ≥ 0 | N | 기본 0 (API.md 1.5) |
| `size` | Integer 1~100 | N | 기본 20 |

#### Body

해당 없음

### 처리 기준

- 내 코디만, 정렬 `createdAt DESC, id DESC`. 범위 밖 page 는 빈 `items`
- 담은 뒤 삭제된 의류는 `available: false` 로 `clothesId` 만 남는다 (API.md 1.6)

### Response

#### 200 OK

```json
{
  "data": {
    "items": [
      {
        "outfitId": 5,
        "closetOutfitId": 7,
        "createdAt": "2026-10-29T03:12:00Z",
        "clothesList": {
          "top": { "clothesId": 101, "name": "셔츠", "price": "29000.00", "imageUrl": "https://…", "purchaseUrl": "https://…", "category": "TOP", "available": true, "signatureColor": "#1A2B3C", "fit": "OVER", "pattern": null, "silhouette": "BOXY", "materialTexture": "KNIT", "visualAttrs": { "type": "top", "length": "regular", "sleeve": "long", "logo": "none", "neck": "crew" } },
          "bottom": { "clothesId": 203, "name": null, "price": null, "imageUrl": null, "purchaseUrl": null, "category": null, "available": false, "signatureColor": null, "fit": null, "pattern": null, "silhouette": null, "materialTexture": null, "visualAttrs": null }
        }
      }
    ],
    "page": 0,
    "size": 20,
    "totalElements": 1,
    "totalPages": 1
  }
}
```

| 필드 | 타입 | 설명 |
|---|---|---|
| `items[].outfitId` | Long | OUTFIT-03/05 키 · TRYON-01 입력 |
| `items[].closetOutfitId` | Long · null | 세트 유래면 세트 id. 슬롯 조합이거나 세트가 지워졌으면 `null` (#76) |
| `items[].createdAt` | String | UTC ISO 8601 |
| `items[].clothesList` | Object<슬롯, `ClothesSummary`> | 키는 `top` `bottom` `outer` 중 담긴 것. 형식은 CLOSET-01 SET 과 동일 |
| `page` … `totalPages` | | API.md 1.5 |

### Exception

| HTTP | Code | 조건 |
|---|---|---|
| `400` | `VALIDATION_ERROR` | page < 0, size 범위 밖 |
| `401` | `UNAUTHORIZED` | 토큰 없음 · 만료 |

### 프론트 처리

```text
카드 키 outfitId. available=false 단벌이 있는 코디는 흐리게 표시, 실시간 착장에서 착장 시작 · 코디 입기 비활성 + 안내 (S15P31A104-179)
무한 스크롤: page 증가, items 비면 끝
```

### Backend 메모

```text
Transaction 범위: readOnly
멱등성: GET
외부 API: 없음
Index: cody(user_id) TBD
쿼리: 코디 페이지 1 + 의류 IN 1
```

### 테스트 체크리스트

- [x] 정상 요청
- [ ] 인증 실패 (JWT 통합 테스트 TBD)
- [x] 남의 리소스 접근 (user_id 로만 조회)
- [x] 잘못된 입력값 (범위 밖 → 400)
- [x] 데이터 없음 (빈 items)
- [x] 동일 요청 재전송
- [x] 외부 API 실패 (해당 없음)
- [ ] Swagger 와 문서 일치

## OUTFIT-03 코디 상세

Method: `GET`
URI: `/api/outfits/{outfitId}`
Progress: `진행 중`
인증: `필요`
사용 화면: `코디 상세` ([입어보기] 진입점, #36)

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

### Response

#### 200 OK

OUTFIT-02 의 `items[]` 한 건과 같은 형식.

```json
{ "data": { "outfitId": 5, "closetOutfitId": null, "createdAt": "2026-10-29T03:12:00Z", "clothesList": { "top": { "…": "…" }, "bottom": { "…": "…" } } } }
```

### Exception

| HTTP | Code | 조건 |
|---|---|---|
| `400` | `VALIDATION_ERROR` | id 숫자 아님 |
| `401` | `UNAUTHORIZED` | 토큰 없음 · 만료 |
| `404` | `RESOURCE_NOT_FOUND` | 없음 · 타인 소유 |

### 프론트 처리

```text
[입어보기] → 05-tryon. [삭제] → OUTFIT-05
```

### Backend 메모

```text
Transaction 범위: readOnly
멱등성: GET
외부 API: 없음
```

### 테스트 체크리스트

- [x] 정상 요청 (삭제된 의류 available=false)
- [ ] 인증 실패 (JWT 통합 테스트 TBD)
- [x] 남의 리소스 접근 (404)
- [x] 잘못된 입력값 (400)
- [x] 데이터 없음 (404)
- [x] 동일 요청 재전송
- [x] 외부 API 실패 (해당 없음)
- [ ] Swagger 와 문서 일치
