-- AUTH-01 · 02 는 (email, purpose) 의 가장 최근 행을 찾는다 (재요청 60초 검사 · 코드 확인)
CREATE INDEX idx_email_verifications_email_purpose_created_at
    ON email_verifications (email, purpose, created_at DESC);
