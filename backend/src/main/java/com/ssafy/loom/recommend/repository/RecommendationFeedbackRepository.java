package com.ssafy.loom.recommend.repository;

import com.ssafy.loom.recommend.entity.RecommendationFeedback;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;

public interface RecommendationFeedbackRepository
        extends JpaRepository<RecommendationFeedback, Integer> {

    List<RecommendationFeedback> findAllByUserId(Integer userId);

    boolean existsByUserIdAndClothesId(Integer userId, Integer clothesId);
}
