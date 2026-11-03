package com.ssafy.loom.color.repository;

import com.ssafy.loom.color.entity.PersonalColorDiagnosis;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;

public interface PersonalColorDiagnosisRepository
        extends JpaRepository<PersonalColorDiagnosis, Integer> {

    /** 본인 진단만. 남의 진단은 없는 것과 같다 (#62). */
    Optional<PersonalColorDiagnosis> findByIdAndUserId(Integer id, Integer userId);
}
