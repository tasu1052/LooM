# 03. 코디 추천 (단계별)

API: RECOM-01 ~ RECOM-04, CLOSET-02 ~ 03 · 상세 명세 `api/rec.md` · 에픽 S15P31A104-4 · 결정 [#24 #26~#29 #44~#46 #49 #54 #55](../DECISIONS.md)

## 바뀐 것

**세트 추천은 없다** (#26). AI 가 카테고리 **한 단계씩** 추천하고 사용자가 고른다. 고른 것들의 묶음이 "세트"다.
**점수 모델도 없다** (#49). 사용자 취향(다중 선택)과 의류 태깅(`clothes_styles` · `clothes_situations` · `clothes_personal_colors`)을 매칭 — 산식은 AI 측.

## 데이터

- 의류는 **무신사 크롤링** → `clothes` (#24). 가격 · 구매 링크 노출, 결제 없음. 가격은 KRW 문자열 (#61)
- 추천 1회 = `recommendations` 1행 (#55). 조건 · 적용 프로필 · 결과 전부 `context_snapshot` JSON — 별도 결과 테이블 없음
- AI 측 진행: Jira S15P31A104-17 ~ 22

## 흐름

```
추천 홈 → (선택) 조건: situation · season · budget — 온보딩 기본값보다 우선 (#28)
→ 1단계 상의: RECOM-01(category=TOP) → 후보 8개 → 1개 선택
→ 2단계 하의: RECOM-01(category=BOTTOM, selectedItems=[상의]) → 후보 → 선택
→ 3단계 아우터 (1차 추가) → 4단계 신발 · 5단계 모자 (2차 추가)  (#27)
→ 완성 화면: 고른 단품 묶음 = 세트 → [옷장에 담기] CLOSET-03 (코디 생성 + 구성 단품 자동 저장)
```

- RECOM-01 은 **동기** (#55). 단벌 추천(selectedItems 없음)과 단계별(누적 선택 전달) **공용**. category=ALL 허용
- 각 단계 카드마다 [좋아요/싫어요] (RECOM-03/04) · [이 단품만 담기] (CLOSET-02)
- 뒷 단계는 앞 단계 선택 기반 (#46) — `selectedItems` 로 누적 선택 전달
- 상의 · 하의 **필수**, 아우터 · 신발 · 모자 단계는 **건너뛰기 가능** (#45)
- 한 단계 후보 **8개** (#44). "다른 추천 보기" 재요청 허용 (#29 새로 섞임)
- RECOM-02 는 결과 단건 재조회 (본인 소유만). 프로필이 바뀌어도 과거 `context_snapshot` 은 불변
- 온보딩 미완료면 `403 ONBOARDING_REQUIRED` (#62)

## 추천 입력

성별 · 연령대 · 선호 핏 · 선호 스타일 · 상황 · 퍼스널 컬러 (온보딩 프로필 자동 적용) + 요청 조건(situation · season · budget).
퍼컬 재진단 · 프로필 변경 시 다음 RECOM-01 부터 자동 반영.

## 피드백 (#54)

- `Feedback` LIKE / DISLIKE, **의류(clothes) 단위**. `POST /clothes/{clothesId}/like` · `/dislike`
- **1회 등록, 변경·취소 불가.** 중복은 409. UNIQUE(user_id, clothes_id) — `recommendation_feedback`
- 반영: 기록 + AI 가중치 (#30). 산식은 AI 측
- 옷장에 이미 있는 단품의 재노출 여부 → 추후

## 화면

- 상단 조건 칩(상황 · 시즌 · 예산), 진행 단계 표시 (1/2 …), 후보 카드 그리드 (이미지 · 이름 · 가격 · 구매 링크)
- 완성 화면: 고른 단품 세로 배치 + [옷장에 담기] + [처음부터]
