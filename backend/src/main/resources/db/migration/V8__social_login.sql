-- 소셜 로그인 (DECISIONS #84 · S15P31A104-91)
-- 회원 1명 = 가입 방식 1개. 소셜 회원은 (provider, provider_user_id) 로 식별하고 비밀번호가 없다.
-- 가입 번호표(signupToken)는 Redis 라 테이블을 만들지 않는다 (#85).

ALTER TABLE users ALTER COLUMN password_hash DROP NOT NULL;

ALTER TABLE users
    ADD COLUMN provider VARCHAR(10) NOT NULL DEFAULT 'EMAIL'
        CHECK (provider IN ('EMAIL', 'KAKAO', 'GOOGLE', 'NAVER')),
    ADD COLUMN provider_user_id VARCHAR(255);

ALTER TABLE users
    ADD CONSTRAINT uq_users_provider_user UNIQUE (provider, provider_user_id),
    -- 이메일 회원은 비밀번호가 있고 제공자 회원번호가 없다. 소셜 회원은 그 반대
    ADD CONSTRAINT ck_users_provider_credentials CHECK (
        (provider = 'EMAIL' AND password_hash IS NOT NULL AND provider_user_id IS NULL)
        OR (provider <> 'EMAIL' AND password_hash IS NULL AND provider_user_id IS NOT NULL)
    );

COMMENT ON COLUMN users.provider IS 'AuthProvider: EMAIL · KAKAO · GOOGLE · NAVER';
COMMENT ON COLUMN users.provider_user_id IS 'social provider member id; NULL for EMAIL';
