# Jira 79 도메인 공통 UI 수행 계획

[S15P31A104-79](https://ssafy.atlassian.net/browse/S15P31A104-79)는 추천, 옷장, 코디, 온보딩에서 재사용할 카드와 슬롯을 정리하는 상위 일감이다. 80·81·82번에서 공통 UI를 구현하고, 각 화면에서 데이터를 연결하고 배치하는 작업은 화면 일감에서 수행한다.

## 작업 기준

- [S15P31A104-37](https://ssafy.atlassian.net/browse/S15P31A104-37)의 디자인 시스템 커밋 `4386956`이 현재 `master`에 포함돼 있다. 이 기반 위에서 기존 Tailwind v4 토큰, `cn()`, Button, Badge 및 개발용 [UI 카탈로그](../../frontend/src/pages/dev/UiCatalogPage.tsx)를 재사용한다. [디자인 시스템 규칙](../design/design-system/README.md)
- 구현 파일은 `frontend/src/shared/ui/`에 둔다. 화면에서 표시할 값과 상태를 props로 전달하고, 선택·피드백·순서 변경은 콜백으로 전달한다. 상품 데이터 조회, 피드백 등록 정책, 저장과 구매 링크 조립은 사용 화면이 담당한다.
- [Figma LooM Components](https://www.figma.com/design/gbzdZ3iCdJkdDNMLhHVxtA/LooM?node-id=41-2)를 기준으로 구현 전에 아래 각 노드의 `get_design_context`를 한 번씩 조회한다. 조회 결과로 variant, props, 토큰 매핑을 정하고 구현 후 스크린샷을 비교한다. 세부 props와 토큰 매핑은 디자인 컨텍스트 확인 단계에서 확정한다.
- 이미지가 필요한 컴포넌트에는 `src`와 `alt`를 전달한다. 이미지가 없으면 같은 비율의 `bg-placeholder` 면을 표시한다. 컴포넌트마다 사용 상황을 JSDoc으로 기록하고 개발 전용 `/dev/ui`에 지원하는 variant 조합을 추가한다.

## 하위 작업

### [80번](https://ssafy.atlassian.net/browse/S15P31A104-80) 상품 카드와 피드백

| 컴포넌트 | Figma 노드 | 구현 및 검증 기준 |
|---|---|---|
| ProductCard | `46:59` | 4:5 이미지, 브랜드, 상품명, 가격 등 메타 정보를 표시한다. `showBrand`, `showBadge`로 옷장의 브랜드 숨김과 `IN OUTFIT` 배지를 표현한다. 선택 아웃라인은 2px, offset은 5px이다. 기본·선택·좋아요·별로예요, 이미지 유무, 브랜드·배지 표시를 확인한다. |
| Like Mark | `67:18` | 좋아요 상태에서 카드 우측 상단에 28px 마크를 표시한다. 별로예요는 ProductCard에서 흰색 62% 오버레이와 “별로예요 · 다음 추천에서 줄일게요” 문구를 표시하고 상품 글자 투명도를 0.4로 적용한다. |
| Feedback Button | `68:158` | 상세 패널에서 두 피드백 선택지를 배치할 수 있게 한다. 선택 상태는 `aria-pressed`로 전달한다. 좋아요 선택은 인디고, 별로예요 선택은 잉크 색을 적용한다. 키보드 실행과 비활성 상태에서 콜백이 호출되지 않는지 확인한다. |

[기존 CandidateCard](../../frontend/src/features/recommend/components/CandidateCard.tsx)는 상품 표시와 추천 후보 선택, 피드백, 담기, 구매 링크를 함께 처리한다. 공통 카드에는 상품 표시를 옮길 수 있는 계약을 마련하고, 화면 통합 시 현재 선택·담기·구매 동작을 보존한다. 피드백 변경·취소는 [결정 #54](../DECISIONS.md)에 따라 추천 화면에서 제어하며, 공통 버튼은 전달받은 상태를 표시한다.

### [81번](https://ssafy.atlassian.net/browse/S15P31A104-81) 선택 카드

| 컴포넌트 | Figma 노드 | 구현 및 검증 기준 |
|---|---|---|
| LookCard | `68:204` | 3:4 의류 이미지와 Mono 번호를 표시한다. 선택 상태는 2px 인디고 아웃라인, offset 4px, 22px 체크로 표현한다. 선택·해제는 부모가 관리하고, 스타일 태그는 화면에 노출하지 않는다. |
| FitCard | `68:220` | `SLIM`(슬림핏), `STANDARD`(정핏), `OVER`(오버핏)를 지원한다. Figma의 Slim·Regular·Over 실루엣 폭 74·96·146px을 각각 매핑한다. 선택은 2px 인디고 테두리로 표현하고, 라디오 묶음의 단일 선택, 방향키 이동, 포커스를 확인한다. |
| StyleCard | `46:70` | 랜딩 미리보기에서 쓸 표시용 카드를 구현한다. LookCard와 FitCard의 선택 동작을 먼저 검증한 뒤 진행한다. |

FitCard의 세 가지 값은 [결정 #51](../DECISIONS.md)과 기존 [온보딩 Fit 타입](../../frontend/src/features/onboarding/model/onboardingDraft.ts)을 기준으로 한다. 이미지 선택 결과 저장 및 기존 온보딩 화면 교체는 [48번](https://ssafy.atlassian.net/browse/S15P31A104-48)에서 다룬다.

### [82번](https://ssafy.atlassian.net/browse/S15P31A104-82) 코디 슬롯과 카드

| 컴포넌트 | Figma 노드 | 구현 및 검증 기준 |
|---|---|---|
| OutfitSlot | `46:93` | Filled는 1px 잉크 테두리, Current는 2px 인디고와 “고르는 중”, Empty Current는 2px 인디고 점선, Next는 회색 점선으로 표시한다. 카테고리 라벨은 props로 받고, 썸네일 56×72와 슬롯 사이 22px 연결선을 확인한다. |
| Order Slot | `68:258` | Motion Reorder 드래그와 키보드 ↑↓로 같은 순서 변경 결과를 전달한다. 이동 전후 포커스와 첫·마지막 위치의 경계 동작을 확인한다. 필수·선택 라벨, 드래그 중 강조, 선택 슬롯 제거·복구 상태를 검증한다. |
| OutfitCard | `46:115` | 아우터·상의·하의 블록을 쌓고 빈 부위를 점선으로 표시한다. 아우터 유무를 검증한다. 신발·모자 표시 범위는 Figma 정의가 추가될 때 확정한다. |

## 진행 순서와 화면 연계

1. 디자인 시스템 기반과 Jira 상태를 확인하고, 하위 작업별 Figma 노드와 구현·검증할 variant 목록을 먼저 작성한다. FitCard의 Figma 정의는 81번 요구사항에 따라 디자인 담당과 협의해 Semi Over를 제외한 3단계로 맞춘다.
2. 추천 화면의 사용 지점이 이미 있는 80번부터 진행한다. 이어 81번의 LookCard와 FitCard를 만들고 StyleCard를 추가한다. 82번은 슬롯 표시와 카드부터 만들고 Order Slot의 드래그·키보드 동작을 검증한다. 세 하위 작업 간 강제 의존성은 확인되지 않았으며 이 순서는 제안이다.
3. 하위 작업마다 컴포넌트, 테스트, `/dev/ui` 예제를 함께 반영한다. 추천([55번](https://ssafy.atlassian.net/browse/S15P31A104-55)), 옷장([58번](https://ssafy.atlassian.net/browse/S15P31A104-58)), 코디([59번](https://ssafy.atlassian.net/browse/S15P31A104-59)), 온보딩([48번](https://ssafy.atlassian.net/browse/S15P31A104-48))의 화면 교체는 각 화면 일감에서 진행한다.
4. 79번과 81번 Jira 본문의 랜딩 참조는 71번으로 남아 있다. 현재 코드와 진입 계획에서 서비스 소개 랜딩은 [88번](https://ssafy.atlassian.net/browse/S15P31A104-88)이다. StyleCard와 OutfitSlot을 적용할 경우 [랜딩 미리보기](../../frontend/src/pages/landing/LandingPreviews.tsx)를 통합 지점으로 본다.

## 완료 기준

- [ ] 하위 작업 80·81·82번이 완료되고, `/dev/ui`에서 확정된 Figma variant 조합을 모두 확인할 수 있다.
- [ ] 기본·선택·비활성·빈 이미지 등 적용 가능한 상태에서 렌더와 접근성 테스트가 통과한다. 선택과 피드백, 드래그·키보드 순서 변경, 제거·복구를 각 컴포넌트에서 검증한다.
- [ ] 데스크톱과 모바일 카탈로그에서 이미지 비율, 긴 제목, 포커스, 잘림과 가로 넘침을 점검하고 Figma와의 스크린샷 비교 결과를 남긴다.
- [ ] `frontend`에서 `npm run lint`, `npm run test`, `npm run build`를 실행한다.
- [ ] 구현된 아홉 컴포넌트를 [디자인 시스템 문서](../design/design-system/README.md)의 범위 밖 표에서 구현 목록으로 옮긴다.
