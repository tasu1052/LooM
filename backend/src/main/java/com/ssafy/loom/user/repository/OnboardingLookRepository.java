package com.ssafy.loom.user.repository;

import com.ssafy.loom.global.type.Enums.Gender;
import com.ssafy.loom.user.entity.OnboardingLook;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;

public interface OnboardingLookRepository extends JpaRepository<OnboardingLook, Integer> {

    /** USER-06. 내 성별의 활성 사진을 화면 순서대로. */
    List<OnboardingLook> findByGenderAndActiveTrueAndDeletedAtIsNullOrderBySortOrderAscIdAsc(
            Gender gender);
}
