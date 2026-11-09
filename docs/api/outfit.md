# OUTFIT 코디

> 공통 계약 [../API.md](../API.md) · 템플릿 [README.md](README.md) · 화면 [spec/04](../spec/04-closet.md) · 에픽 S15P31A104-6 · 결정 #32 #60 #62 #63 #76

| ID | 이름 | Method | URI | 인증 | Progress | Jira |
|---|---|---|---|---|---|---|
| OUTFIT-01 | 코디 생성 | `POST` | `/api/outfits` | O | 진행 중 | -57 |
| OUTFIT-02 | 코디 목록 | `GET` | `/api/outfits` | O | 진행 중 | -57 |
| OUTFIT-03 | 코디 상세 | `GET` | `/api/outfits/{outfitId}` | O | 진행 중 | -57 |
| OUTFIT-05 | 코디 삭제 | `DELETE` | `/api/outfits/{outfitId}` | O | 진행 중 | -57 |

상세: OUTFIT-01/05 [outfit-create.md](outfit-create.md) · OUTFIT-02/03 [outfit-list.md](outfit-list.md). OUTFIT-04 수정은 보류 (#63).

## 공통

- 테이블 `cody`. `clothesList` 는 세트(`closet_outfits`) 와 같은 슬롯 키 객체 `{"top":101,"bottom":102}` — 슬롯 `top` `bottom` `outer` `shoes` `hat`, 필수 슬롯 없음 — 1개 이상, 슬롯당 1개 (#100, 구 #32)
- 옷장 검증은 **생성 시점만**. 이후 단벌 · 세트가 지워져도 코디는 남는다 (#60). 세트 유래 `closetOutfitId` 는 세트가 지워지면 `null` (#76)
- 응답 의류 요약은 CLOSET 의 `ClothesSummary` 그대로 ([closet.md 공통](closet.md#공통)). 삭제된 의류는 `available: false`
- 타인 소유 · 없음은 모두 `404 RESOURCE_NOT_FOUND` (#62)
- 착장(TRYON-01) 입력은 코디만 (#36). 세트는 OUTFIT-01 로 코디를 만든 뒤 가능

## 체크리스트

- [x] 담당 API 전부 위 템플릿으로 작성
- [x] URI · Method 가 `docs/API.md` 3장과 일치
- [x] Enum · ErrorCode 가 `docs/API.md` 4·5장 값만 사용
- [x] 다른 도메인이 의존하는 필드명 충돌 없음 — `clothesList` · `ClothesSummary` 를 CLOSET 과 동일하게 씀
