# CLOSET-01 옷장 조회

> 색인 [closet.md](closet.md) · 공통 계약 [../API.md](../API.md) · Jira S15P31A104-56

## CLOSET-01 옷장 조회

Method: `GET`
URI: `/api/closet`
Progress: `진행 중`
인증: `필요`
사용 화면: `나의 옷장`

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
| `type` | `ClosetType` | N | 기본 `ALL`. `SINGLE` 단품만 · `SET` 세트만 |
| `category` | `Category` | N | 단품 2차 필터 (`TOP` · `BOTTOM` · `OUTER`). `ALL` 또는 생략이면 필터 없음. `type=SET` 이면 무시 |
| `page` | Integer ≥ 0 | N | 기본 0 (API.md 1.5) |
| `size` | Integer 1~100 | N | 기본 20 |

#### Body

해당 없음

### 처리 기준

- 정렬 `createdAt DESC, id DESC`. 범위 밖 page 는 빈 `items`
- `type=ALL` 은 단품 + 세트를 합쳐 한 목록으로 정렬. 프론트 키는 `type + closetEntryId` (같은 숫자가 단품·세트에 각각 있을 수 있음)
- `type=ALL` 일 때 `category` 는 단품에만 적용되지 않고 **무시** — 섞인 목록에 2차 필터 없음 (TBD: 필요하면 `type=SINGLE` 로)
- `items[].clothes`(SINGLE) · `items[].clothesList`(SET) 둘 중 하나만 있다. 담은 뒤 삭제된 의류는 `available: false`

### Response

#### 200 OK

```json
{
  "data": {
    "items": [
      {
        "type": "SET",
        "closetEntryId": 7,
        "createdAt": "2026-10-29T03:12:00Z",
        "clothesList": {
          "top": { "clothesId": 101, "name": "셔츠", "price": "29000.00", "imageUrl": "https://…", "purchaseUrl": "https://…", "category": "TOP", "available": true, "signatureColor": "#1A2B3C", "fit": "OVER", "pattern": null, "silhouette": "BOXY", "materialTexture": "KNIT", "visualAttrs": { "type": "top", "length": "regular", "sleeve": "long", "logo": "none", "neck": "crew" } },
          "bottom": { "clothesId": 203, "name": null, "price": null, "imageUrl": null, "purchaseUrl": null, "category": null, "available": false, "signatureColor": null, "fit": null, "pattern": null, "silhouette": null, "materialTexture": null, "visualAttrs": null }
        }
      },
      {
        "type": "SINGLE",
        "closetEntryId": 12,
        "createdAt": "2026-10-28T11:00:00Z",
        "clothes": { "clothesId": 101, "name": "셔츠", "price": "29000.00", "imageUrl": "https://…", "purchaseUrl": "https://…", "category": "TOP", "available": true, "signatureColor": "#1A2B3C", "fit": "OVER", "pattern": null, "silhouette": "BOXY", "materialTexture": "KNIT", "visualAttrs": { "type": "top", "length": "regular", "sleeve": "long", "logo": "none", "neck": "crew" } }
      }
    ],
    "page": 0,
    "size": 20,
    "totalElements": 2,
    "totalPages": 1
  }
}
```

| 필드 | 타입 | 설명 |
|---|---|---|
| `items[].type` | `ClosetType` | `SINGLE` · `SET` |
| `items[].closetEntryId` | Long | `closetClothesId` 또는 `closetOutfitId`. CLOSET-04/05 삭제 키 |
| `items[].clothes` | `ClothesSummary` | SINGLE 만 |
| `items[].clothesList` | Object<슬롯, `ClothesSummary`> | SET 만. 키는 `top` `bottom` `outer` `shoes` `hat` 중 담긴 것 |
| `page` … `totalPages` | | API.md 1.5 |

### Exception

| HTTP | Code | 조건 |
|---|---|---|
| `400` | `VALIDATION_ERROR` | type · category 가 enum 외 값, page < 0, size 범위 밖 |
| `401` | `UNAUTHORIZED` | 토큰 없음 · 만료 |

### 프론트 처리

```text
탭(전체 · 단품 · 세트) = type, 단품 탭에서 카테고리 칩 = category
카드 키 `${type}-${closetEntryId}`. available=false 는 흐리게 + 재담기 불가 (spec/04)
무한 스크롤: page 증가, items 비면 끝
```

### Backend 메모

```text
Transaction 범위: readOnly
멱등성: GET
외부 API: 없음
Index: closet_clothes(user_id, clothes_id) UNIQUE 가 user_id 조회 겸함. closet_outfits(user_id) TBD
ALL 은 두 테이블을 메모리에서 합쳐 자른다 — 옷장이 수천 건 넘으면 native UNION 으로 교체
```

### 테스트 체크리스트

- [x] 정상 요청 (ALL 합치기 · 정렬 · 자르기)
- [ ] 인증 실패 (JWT -34 이후)
- [x] 남의 리소스 접근 (user_id 로만 조회)
- [x] 잘못된 입력값 (enum 외 값 · 범위 밖 → 400)
- [x] 데이터 없음 (빈 items)
- [x] 동일 요청 재전송
- [x] 외부 API 실패 (해당 없음)
- [ ] Swagger 와 문서 일치
