package com.ssafy.loom.user.repository;

import com.ssafy.loom.global.type.Enums.AuthProvider;
import com.ssafy.loom.user.entity.User;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;

public interface UserRepository extends JpaRepository<User, Integer> {

    Optional<User> findByIdAndDeletedAtIsNull(Integer id);

    Optional<User> findByEmail(String email);

    boolean existsByEmail(String email);

    boolean existsByEmailAndDeletedAtIsNull(String email);

    /** 소셜 회원 식별 (#84). 탈퇴 회원도 찾는다 — 호출하는 쪽이 401 로 막는다. */
    Optional<User> findByProviderAndProviderUserId(AuthProvider provider, String providerUserId);
}
