package com.ssafy.loom.color.repository;

import com.ssafy.loom.color.entity.PersonalColor;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;

public interface PersonalColorRepository extends JpaRepository<PersonalColor, Integer> {

    Optional<PersonalColor> findByCode(String code);
}
