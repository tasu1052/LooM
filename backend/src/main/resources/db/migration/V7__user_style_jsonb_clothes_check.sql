-- 사용자 취향을 enum 행 테이블에서 user_information.style JSONB 한 컬럼으로 (S15P31A104-89, #82).
-- 상황(user_situations)은 온보딩 · 마이페이지에서 받지 않으므로 폐기한다. 데이터 이관 없음 (운영 데이터 없음).
DROP TABLE user_situations;
DROP TABLE user_styles;

-- 선택한 Style enum 배열 ["CASUAL_DAILY", "STREET_HIPHOP"]. 온보딩(USER-02) 전엔 NULL. 1개 이상 · 중복 없음은 API 가 검증
ALTER TABLE user_information ADD COLUMN style JSONB;
COMMENT ON COLUMN user_information.style IS '선호 Style 배열 JSONB. 온보딩 전 NULL';

-- V5 의 ALTER COLUMN TYPE JSONB 는 V1 의 CHECK 를 재파싱해 유지한다 (fit::text IN (...)).
-- 그대로 두면 Jev JSON INSERT 가 전부 CHECK 위반이라 지운다
ALTER TABLE clothes
    DROP CONSTRAINT clothes_fit_check,
    DROP CONSTRAINT clothes_season_check;
