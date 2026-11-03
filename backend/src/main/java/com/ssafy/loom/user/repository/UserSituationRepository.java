package com.ssafy.loom.user.repository;

import com.ssafy.loom.user.entity.UserSituation;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;

/** 상황은 온보딩 · 마이페이지에서 저장하지 않는다 (추천 요청마다 고름). 예전 행 조회만 남긴다. */
public interface UserSituationRepository extends JpaRepository<UserSituation, Integer> {

    List<UserSituation> findAllByUserIdOrderByIdAsc(Integer userId);
}
