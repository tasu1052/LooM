package com.ssafy.loom.user.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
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

/** 회원. 탈퇴는 soft delete(deleted_at) 이고 users.email UNIQUE 라 탈퇴한 이메일로 재가입할 수 없다. */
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

    @Column(name = "password_hash", nullable = false)
    private String passwordHash;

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
        this.username = username;
        this.role = "USER";
        this.emailVerifiedAt = now;
        this.createdAt = now;
        this.updatedAt = now;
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

    public boolean isDeleted() {
        return deletedAt != null;
    }

    public boolean isOnboardingCompleted() {
        return onboardingCompletedAt != null;
    }
}
