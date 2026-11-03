package com.ssafy.loom.user.repository;

import com.ssafy.loom.user.entity.UserStyle;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface UserStyleRepository extends JpaRepository<UserStyle, Integer> {

    List<UserStyle> findAllByUserIdOrderByIdAsc(Integer userId);

    @Modifying(flushAutomatically = true, clearAutomatically = true)
    @Query("DELETE FROM UserStyle s WHERE s.userId = :userId")
    void deleteAllByUserId(@Param("userId") Integer userId);
}
