# ERD

Jira S15P31A104-14 "ERD 설계" 완료 상태. **확정 ERD 를 여기에 옮긴다.** 아래는 API 명세에서 역산한 초안이며 실제 설계와 다르면 실제가 맞다.

## 테이블 초안

| 테이블 | 핵심 컬럼 | 비고 |
|---|---|---|
| `users` | id · email(unique) · password_hash · nickname · age_group · gender · height_cm · weight_kg · fit_preference · personal_color · personal_color_confidence · onboarding_completed_at · deleted_at | #19 #37 #11 |
| `user_style_scores` | user_id · style(`Style`) · score | 온보딩 사진 고르기 결과 (#21) |
| `user_situation_scores` | user_id · situation(`Situation`) · score | 같음 |
| `onboarding_choices` | user_id · shown_photo_ids · chosen_photo_ids | N 중 M 선택 원시 기록. 구조는 구현 때 (추후) |
| `style_photos` | id · image_url · style · situation | 온보딩 사진 풀 (#21). 출처 **TBD** |
| `email_verifications` | email · code · expires_at · verified_at | AUTH-01/02. Redis 로 대체 가능 **TBD** |
| `refresh_tokens` | user_id · token_hash · expires_at | AUTH-06/07. 저장 위치 **TBD** |
| `items` | id · source(MUSINSA) · source_id · category · brand · name · price · product_url · image_url · crawled_at | 무신사 크롤링 (#24) |
| `item_scores` | item_id · key(Style/Situation/…) · score | Jev 점수 (#25). 컬럼 목록 **TBD** → 확정되면 `items` 에 컬럼으로 펼칠지 결정 |
| `recommend_sessions` | id · user_id · situation(nullable) · created_at | 단계별 추천 1회전 (#26) |
| `recommend_steps` | session_id · category · candidates(item_id[]) · chosen_item_id | 단계별 후보와 선택 |
| `sets` · `set_items` | set_id · user_id · session_id / set_id · item_id · category | 완성 묶음. 수정 불가 (#31) |
| `feedbacks` | user_id · target_type(ITEM/SET) · target_id · value(`Feedback`) | REC-03/04. (user, target) unique |
| `closet_items` | user_id · item_id · added_at · deleted_at | CLOSET-02/04. (user, item) unique |
| `closet_sets` | user_id · set_id · added_at · deleted_at | CLOSET-03/05. 담을 때 `closet_items` 도 함께 (#31) |
| `outfits` · `outfit_items` | outfit_id · user_id · name / outfit_id · item_id · slot | OUTFIT-01~05 |
| `color_diagnoses` | id · user_id · status · result · confidence · error · created_at | 진행 중 job 만. 사진 미보관, DONE 후 users 로 옮기고 정리 (#39) |
| `tryon_sessions` | id · user_id · outfit_id · status(`TryonStatus`) · started_at · expires_at | 코디만 (#36), 30초 (#35). 영상 저장 없음 |

## 관계 (요약)

```
users 1─N closet_items N─1 items 1─N item_scores
users 1─N recommend_sessions 1─N recommend_steps ; sessions 1─1 sets 1─N set_items
users 1─N outfits 1─N outfit_items N─1 items
users 1─N feedbacks
users 1─N color_diagnoses
users 1─N tryon_sessions
```

## 규칙

- `items.price` 원 단위 정수 (#24)
- 시각은 `timestamptz`, 서버 `Asia/Seoul`
- 삭제는 전부 soft, `deleted_at` (#11). 코디 안 단품 삭제해도 코디 유지 (#33)

## 열린 질문

- `item_scores` 키 목록 — AI 측 S15P31A104-17 결과에 따름
- 온보딩 원시 선택 기록 보관 여부
