package com.ssafy.loom.user.repository;

import com.ssafy.loom.user.entity.UserInformation;
import org.springframework.data.jpa.repository.JpaRepository;

public interface UserInformationRepository extends JpaRepository<UserInformation, Integer> {}
