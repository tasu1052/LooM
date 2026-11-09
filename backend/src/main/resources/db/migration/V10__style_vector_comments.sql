-- 취향은 Style 배열이 아니라 10키 벡터다 (#92). 컬럼 · 데이터 변경 없음.
COMMENT ON COLUMN user_information.style IS '취향 벡터 JSONB. Jev 10키 확률, 합 1. 온보딩 전 NULL. 구 배열 값은 앱이 NULL 로 읽는다';
COMMENT ON COLUMN user_information.onboarding_look_ids IS '마지막으로 고른 onboarding_looks.onboarding_look_id 배열. 3개 이상. 온보딩 전 NULL';
