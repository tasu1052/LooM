# 04. 나의 옷장

API: CLOSET-01, CLOSET-04 ~ 05, OUTFIT-01 ~ 03, 05 · 상세 명세 `api/closet.md` `api/outfit.md` · 에픽 S15P31A104-5 (옷장) · -6 (코디) · 결정 [#31 #32 #60 #63](../DECISIONS.md)

## 개념

| | 테이블 | 출처 | 수정 | 삭제 |
|---|---|---|---|---|
| 단벌 | `closet_clothes` | 추천에서 담음 (CLOSET-02), 또는 세트 담을 때 자동 (#31) | — | CLOSET-04 |
| 세트 | `closet_outfits` | 단계별 추천 완성 화면에서 담음 (CLOSET-03). 구성 단품도 옷장에 자동 저장 | **불가** (#31) | CLOSET-05 |
| 코디 | `cody` | 옷장 단벌 조합 또는 세트 그대로 (OUTFIT-01) | **보류** (#63) — 삭제 후 재생성 | OUTFIT-05 |

- 단벌 · 세트 · 코디 삭제는 서로 **완전 독립** — 연쇄 없음 (#60). 코디·세트는 상품 ID 를 JSON 으로 참조, 옷장 검증은 생성 시점만
- 중복 저장: `UNIQUE(user_id, clothes_id)` — CLOSET-02 재요청은 `409 ALREADY_SAVED`
- 직접 등록(내 옷 업로드)은 추후 (E29)

## 옷장 조회 (CLOSET-01)

- `GET /closet?type=ALL|SINGLE|SET&category=&page=&size=`
- 화면 탭은 단벌 · 세트 2개, 기본 단벌 — 전체 탭은 제거 (S15P31A104-136). API 의 `type=ALL` 은 계약 유지, FE 만 미사용
- 단품은 `clothes.category` 로 2차 필터
- 프론트 키는 `type + closetEntryId` 조합
- 코디 목록은 OUTFIT-02 (착장 화면 우측 패널). 옷장 화면과의 배치(탭 vs 별도) → 추후 (E31)
- soft delete 된 의류(`clothes.deleted_at`)는 "삭제된 단품" 표시 TBD (초안: 흐리게 + 재담기 불가)

## 코디 생성 (OUTFIT-01) (#32)

```
옷장 → [코디 만들기] → 슬롯별 단벌 선택 (top · bottom 필수 / outer · shoes · hat 선택, 슬롯당 1개) → [저장]
```

- `cody.clothes_list` 는 카테고리 키 객체 `{"top":101,"bottom":102,"outer":103}`
- 후보는 **내 옷장 단벌만** (생성 시점 검증)
- 세트를 그대로 코디로: 세트 선택 → OUTFIT-01, 유래는 `closet_outfit_id` 에 기록 (출처용, 연쇄 없음 · 슬롯 조합이면 NULL, #76)
- 수정(OUTFIT-04)은 보류 (#63) — 바꾸려면 삭제 후 재생성

## 가상 착장으로

코디 상세(OUTFIT-03) → [입어보기] → [05-tryon](05-tryon.md). **코디만** 입을 수 있다 (#36). 세트는 코디로 만든 뒤 가능.
