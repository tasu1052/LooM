package com.ssafy.loom.closet.repository;

import com.ssafy.loom.closet.entity.ClosetClothes;
import java.util.List;
import java.util.Optional;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface ClosetClothesRepository extends JpaRepository<ClosetClothes, Integer> {

    /** category 가 null 이면 전체. 정렬은 Pageable 로 (createdAt DESC, id DESC). */
    @Query(
            """
            select cc from ClosetClothes cc join Clothes c on c.id = cc.clothesId
            where cc.userId = :userId and (:category is null or c.mainCategory = :category)
            """)
    Page<ClosetClothes> findPage(
            @Param("userId") Integer userId, @Param("category") String category, Pageable pageable);

    List<ClosetClothes> findAllByUserId(Integer userId);

    boolean existsByUserIdAndClothesId(Integer userId, Integer clothesId);

    Optional<ClosetClothes> findByIdAndUserId(Integer id, Integer userId);
}
