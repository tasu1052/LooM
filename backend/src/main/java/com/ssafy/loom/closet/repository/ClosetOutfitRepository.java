package com.ssafy.loom.closet.repository;

import com.ssafy.loom.closet.entity.ClosetOutfit;
import java.util.List;
import java.util.Optional;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;

public interface ClosetOutfitRepository extends JpaRepository<ClosetOutfit, Integer> {

    Page<ClosetOutfit> findAllByUserId(Integer userId, Pageable pageable);

    List<ClosetOutfit> findAllByUserId(Integer userId);

    Optional<ClosetOutfit> findByIdAndUserId(Integer id, Integer userId);
}
