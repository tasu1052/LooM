-- AgeGroup 3구간 → 4구간 (DECISIONS #67): UNDER_20 · EARLY_TWENTIES · LATE_TWENTIES · THIRTIES_PLUS
-- V1 의 CHECK 는 이름 없이 선언돼 PostgreSQL 기본 이름 user_information_age_group_check 로 생성됨
ALTER TABLE user_information DROP CONSTRAINT user_information_age_group_check;
ALTER TABLE user_information
    ADD CONSTRAINT user_information_age_group_check
    CHECK (age_group IN ('UNDER_20', 'EARLY_TWENTIES', 'LATE_TWENTIES', 'THIRTIES_PLUS'));
