package com.ssafy.loom.clothes.repository;

import com.ssafy.loom.clothes.entity.Clothes;
import org.springframework.data.jpa.repository.JpaRepository;

public interface ClothesRepository extends JpaRepository<Clothes, Integer> {

    boolean existsByIdAndDeletedAtIsNull(Integer id);
}
