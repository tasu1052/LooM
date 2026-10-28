package com.ssafy.loom.recommend.repository;

import com.ssafy.loom.recommend.entity.Recommendation;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;

public interface RecommendationRepository extends JpaRepository<Recommendation, Integer> {

    Optional<Recommendation> findByIdAndUserId(Integer id, Integer userId);
}
