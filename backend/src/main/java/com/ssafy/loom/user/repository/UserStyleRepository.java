package com.ssafy.loom.user.repository;

import com.ssafy.loom.user.entity.UserStyle;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;

public interface UserStyleRepository extends JpaRepository<UserStyle, Integer> {

    List<UserStyle> findAllByUserId(Integer userId);
}
