-- cody.closet_outfit_id 는 세트 유래일 때만 채운다 (DECISIONS #76). 세트 삭제 시 출처만 비우고 코디는 유지 (#60)
-- V1 의 FK 는 이름 없이 선언돼 PostgreSQL 기본 이름 cody_closet_outfit_id_fkey 로 생성됨
ALTER TABLE cody ALTER COLUMN closet_outfit_id DROP NOT NULL;
ALTER TABLE cody DROP CONSTRAINT cody_closet_outfit_id_fkey;
ALTER TABLE cody
    ADD CONSTRAINT cody_closet_outfit_id_fkey
    FOREIGN KEY (closet_outfit_id) REFERENCES closet_outfits (closet_outfit_id) ON DELETE SET NULL;
