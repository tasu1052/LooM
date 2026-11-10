# CLOSET 옷장

> 공통 계약 [../API.md](../API.md) · 템플릿 [README.md](README.md) · 화면 [spec/04](../spec/04-closet.md) · 에픽 S15P31A104-5 · 결정 #31 #60 #62

| ID | 이름 | Method | URI | 인증 | Progress | Jira |
|---|---|---|---|---|---|---|
| CLOSET-01 | 옷장 조회 | `GET` | `/api/closet` | O | 진행 중 | -56 |
| CLOSET-02 | 단품 추가 | `POST` | `/api/closet/clothes` | O | 진행 중 | -56 |
| CLOSET-03 | 세트 추가 | `POST` | `/api/closet/outfits` | O | 진행 중 | -56 |
| CLOSET-04 | 단품 삭제 | `DELETE` | `/api/closet/clothes/{closetClothesId}` | O | 진행 중 | -56 |
| CLOSET-05 | 세트 삭제 | `DELETE` | `/api/closet/outfits/{closetOutfitId}` | O | 진행 중 | -56 |

상세: CLOSET-01 [closet-list.md](closet-list.md) · CLOSET-02/04 [closet-clothes.md](closet-clothes.md) · CLOSET-03/05 [closet-outfits.md](closet-outfits.md).

## 공통

- 단품(`closet_clothes`) 과 세트(`closet_outfits`) 는 서로 독립. 삭제 연쇄 없음, 전부 hard delete (#60)
- 세트의 `clothesList` 는 카테고리 키 객체 `{"top":101,"bottom":102,"outer":103}` — `cody.clothes_list` 와 같은 형식. 슬롯 키는 `top` `bottom` `outer` `shoes` `hat`, 필수 슬롯 없음 — 1개 이상 (#100)
- 응답의 의류 요약 `ClothesSummary`: `clothesId` `name` `price`(KRW 문자열, #61) `imageUrl` `purchaseUrl` `category`(`TOP`·`BOTTOM`) `available`. 담은 뒤 soft delete 된 의류는 `available: false` 에 `clothesId` 만 남는다 (API.md 1.6)
- `ClothesSummary` 의 착장 프롬프트용 속성 (S15P31A104-161): `signatureColor`(`#RRGGBB`) `fit` `pattern` `silhouette` `materialTexture`(각 Jev 판단의 `choice` 문자열만) `visualAttrs`(`{type, length, sleeve, logo, neck}`, [erd.md](../design/erd.md)). 값이 없으면 `null`. 의류 행이 없으면(`available: false`) 모두 `null`. OUTFIT 응답도 같은 요약을 쓴다
- 타인 소유 · 없음은 모두 `404 RESOURCE_NOT_FOUND` (#62)

## 체크리스트

- [x] 담당 API 전부 위 템플릿으로 작성
- [x] URI · Method 가 `docs/API.md` 3장과 일치
- [x] Enum · ErrorCode 가 `docs/API.md` 4·5장 값만 사용 (`ClosetType` 4장에 추가, -56)
- [x] 다른 도메인이 의존하는 필드명 충돌 없음 — OUTFIT 이 `clothesList` 슬롯 키 · `ClothesSummary` 를 그대로 씀 (-57)
