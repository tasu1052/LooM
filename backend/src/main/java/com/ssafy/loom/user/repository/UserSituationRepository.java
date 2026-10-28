package com.ssafy.loom.user.repository;

import com.ssafy.loom.user.entity.UserSituation;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;

public interface UserSituationRepository extends JpaRepository<UserSituation, Integer> {

    List<UserSituation> findAllByUserId(Integer userId);
}
