package com.ssafy.loom.auth.repository;

import com.ssafy.loom.auth.entity.EmailVerification;
import com.ssafy.loom.global.type.Enums.VerificationPurpose;
import jakarta.persistence.LockModeType;
import java.time.LocalDateTime;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;

public interface EmailVerificationRepository extends JpaRepository<EmailVerification, Integer> {

    Optional<EmailVerification> findFirstByEmailAndPurposeOrderByCreatedAtDescIdDesc(
            String email, VerificationPurpose purpose);

    /** 코드 확인용. 같은 코드로 동시에 확인해도 한 건씩 처리되도록 행을 잠근다 (SELECT … FOR UPDATE). */
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query(
            """
            select v from EmailVerification v
            where v.email = :email and v.purpose = :purpose
            order by v.createdAt desc, v.id desc
            limit 1
            """)
    Optional<EmailVerification> findLatestForUpdate(String email, VerificationPurpose purpose);

    /** verificationToken 사용(AUTH-03 · 05)용. 확인된 · 미사용 행 중 최근 것. 같은 토큰 동시 사용을 막으려고 잠근다. */
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query(
            """
            select v from EmailVerification v
            where v.email = :email and v.purpose = :purpose
              and v.verifiedAt is not null and v.consumedAt is null
            order by v.createdAt desc, v.id desc
            limit 1
            """)
    Optional<EmailVerification> findLatestVerifiedForUpdate(
            String email, VerificationPurpose purpose);

    /** 새 코드를 만들기 전에 아직 살아 있는 이전 코드(미확인)를 끝낸다. */
    @Modifying(flushAutomatically = true, clearAutomatically = true)
    @Query(
            """
            update EmailVerification v set v.expiresAt = :now
            where v.email = :email and v.purpose = :purpose
              and v.verifiedAt is null and v.expiresAt > :now
            """)
    int expireOpenCodes(String email, VerificationPurpose purpose, LocalDateTime now);

    /** 탈퇴한 회원의 인증 기록을 지운다 (#89). */
    void deleteByEmail(String email);
}
