package com.ssafy.loom.outfit.repository;

import com.ssafy.loom.outfit.entity.Outfit;
import java.util.Optional;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;

public interface OutfitRepository extends JpaRepository<Outfit, Integer> {

    Page<Outfit> findAllByUserId(Integer userId, Pageable pageable);

    Optional<Outfit> findByIdAndUserId(Integer id, Integer userId);
}
