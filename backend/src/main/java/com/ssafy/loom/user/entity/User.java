package com.ssafy.loom.user.entity;

import com.ssafy.loom.global.type.Enums.AuthProvider;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.time.LocalDateTime;
import lombok.AccessLevel;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;
import org.hibernate.annotations.DynamicUpdate;

/** 회원. 탈퇴는 soft delete(deleted_at) 이고 식별 값을 덮어써서 같은 이메일 · 소셜 계정으로 다시 가입할 수 있다 (#89). */
@Entity
@Table(name = "users")
// 바뀐 칸만 UPDATE 한다. 온보딩 저장 · 프로필 수정이 같은 회원의 비밀번호 변경을 옛 값으로 덮지 않게 한다
@DynamicUpdate
@Getter
@NoArgsConstructor(access = AccessLevel.PROTECTED)
public class User {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Column(name = "user_id")
    private Integer id;

    @Column(nullable = false)
    private String email;

    /** BCrypt. 소셜 회원은 NULL (#86). */
    @Column(name = "password_hash")
    private String passwordHash;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false)
    private AuthProvider provider;

    /** 제공자 회원번호. 이메일 회원은 NULL, (provider, provider_user_id) UNIQUE (#84). */
    @Column(name = "provider_user_id")
    private String providerUserId;

    @Column(nullable = false)
    private String username;

    @Column(nullable = false)
    private String role;

    @Column(name = "email_verified_at")
    private LocalDateTime emailVerifiedAt;

    @Column(name = "onboarding_completed_at")
    private LocalDateTime onboardingCompletedAt;

    @Column(name = "created_at", nullable = false)
    private LocalDateTime createdAt;

    @Column(name = "updated_at", nullable = false)
    private LocalDateTime updatedAt;

    @Column(name = "deleted_at")
    private LocalDateTime deletedAt;

    /** 이메일 가입 (AUTH-03). 이메일 인증을 마쳤으므로 email_verified_at = now. */
    @Builder
    private User(String email, String passwordHash, String username, LocalDateTime now) {
        this.email = email;
        this.passwordHash = passwordHash;
        this.provider = AuthProvider.EMAIL;
        this.username = username;
        this.role = "USER";
        this.emailVerifiedAt = now;
        this.createdAt = now;
        this.updatedAt = now;
    }

    /** 소셜 첫 가입 (AUTH-09). 비밀번호 없음. 이메일은 제공자가 인증했으므로 email_verified_at = now (#84 #85). */
    public static User ofSocial(
            String email,
            AuthProvider provider,
            String providerUserId,
            String username,
            LocalDateTime now) {
        User user = new User(email, null, username, now);
        user.provider = provider;
        user.providerUserId = providerUserId;
        return user;
    }

    public boolean isSocial() {
        return provider.isSocial();
    }

    /** 닉네임 변경 (USER-03). */
    public void changeUsername(String username, LocalDateTime now) {
        this.username = username;
        this.updatedAt = now;
    }

    /** 비밀번호 교체. 이미 BCrypt 인 값을 받는다. */
    public void changePassword(String passwordHash, LocalDateTime now) {
        this.passwordHash = passwordHash;
        this.updatedAt = now;
    }

    /** 온보딩 저장 (USER-02). 완료 시각은 최초 1회만 기록하고 재호출 때는 유지한다. */
    public void completeOnboarding(LocalDateTime now) {
        if (onboardingCompletedAt == null) {
            onboardingCompletedAt = now;
        }
        updatedAt = now;
    }

    /** 탈퇴 (USER-05, #89). 행은 남기고 식별 값을 덮어쓴다. 스키마 CHECK 때문에 소셜은 회원번호, 이메일 회원은 비밀번호가 NULL 이면 안 된다. */
    public void withdraw(LocalDateTime now) {
        email = "deleted-" + id + "@deleted.invalid";
        username = "탈퇴한 사용자";
        if (isSocial()) {
            providerUserId = "deleted-" + id;
        } else {
            passwordHash = "WITHDRAWN";
        }
        deletedAt = now;
        updatedAt = now;
    }

    public boolean isDeleted() {
        return deletedAt != null;
    }

    public boolean isOnboardingCompleted() {
        return onboardingCompletedAt != null;
    }
}
