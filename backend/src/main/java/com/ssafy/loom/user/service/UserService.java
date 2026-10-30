package com.ssafy.loom.user.service;

import com.ssafy.loom.global.exception.BusinessException;
import com.ssafy.loom.global.exception.ErrorCode;
import com.ssafy.loom.global.type.Enums.AgeGroup;
import com.ssafy.loom.global.type.Enums.Gender;
import com.ssafy.loom.user.dto.response.LoginMember;
import com.ssafy.loom.user.dto.response.RecommendProfile;
import com.ssafy.loom.user.entity.User;
import com.ssafy.loom.user.entity.UserInformation;
import com.ssafy.loom.user.entity.UserSituation;
import com.ssafy.loom.user.entity.UserStyle;
import com.ssafy.loom.user.repository.UserInformationRepository;
import com.ssafy.loom.user.repository.UserRepository;
import com.ssafy.loom.user.repository.UserSituationRepository;
import com.ssafy.loom.user.repository.UserStyleRepository;
import java.time.LocalDateTime;
import java.util.Optional;
import lombok.RequiredArgsConstructor;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@RequiredArgsConstructor
@Transactional(readOnly = true)
public class UserService {

    private final UserRepository userRepository;
    private final UserInformationRepository userInformationRepository;
    private final UserStyleRepository userStyleRepository;
    private final UserSituationRepository userSituationRepository;

    /** 가입 이력이 있는 이메일인가. 탈퇴(soft delete) 회원도 포함 — users.email UNIQUE 라 재가입 불가. */
    public boolean isEmailTaken(String email) {
        return userRepository.existsByEmail(email);
    }

    /** 지금 쓰는(탈퇴하지 않은) 회원의 이메일인가. */
    public boolean isActiveMemberEmail(String email) {
        return userRepository.existsByEmailAndDeletedAtIsNull(email);
    }

    /**
     * 이메일 가입 (AUTH-03). users 와 user_information(성별 · 연령대) 을 함께 만든다. 비밀번호는 이미 BCrypt 인 값을 받는다. 동시에
     * 같은 이메일로 가입하면 users.email UNIQUE 위반 → 409.
     */
    @Transactional
    public Integer createMember(
            String email,
            String passwordHash,
            String username,
            Gender gender,
            AgeGroup ageGroup,
            LocalDateTime now) {
        if (userRepository.existsByEmail(email)) {
            throw new BusinessException(ErrorCode.EMAIL_ALREADY_EXISTS);
        }
        User user;
        try {
            user =
                    userRepository.saveAndFlush(
                            User.builder()
                                    .email(email)
                                    .passwordHash(passwordHash)
                                    .username(username)
                                    .now(now)
                                    .build());
        } catch (DataIntegrityViolationException e) {
            throw new BusinessException(ErrorCode.EMAIL_ALREADY_EXISTS);
        }
        userInformationRepository.save(
                UserInformation.ofSignup(user.getId(), gender, ageGroup, now));
        return user.getId();
    }

    /** 비밀번호 재설정 (AUTH-05). 비밀번호는 이미 BCrypt 인 값을 받는다. 없거나 탈퇴 → 404. */
    @Transactional
    public void resetPassword(String email, String passwordHash, LocalDateTime now) {
        User user =
                userRepository
                        .findByEmail(email)
                        .filter(found -> !found.isDeleted())
                        .orElseThrow(() -> new BusinessException(ErrorCode.RESOURCE_NOT_FOUND));
        user.changePassword(passwordHash, now);
    }

    /** 로그인 대상: 탈퇴하지 않은 회원만. */
    public Optional<LoginMember> findLoginMember(String email) {
        return userRepository
                .findByEmail(email)
                .filter(user -> !user.isDeleted())
                .map(
                        user ->
                                new LoginMember(
                                        user.getId(),
                                        user.getPasswordHash(),
                                        user.getRole(),
                                        user.isOnboardingCompleted()));
    }

    /** 온보딩 미완료면 403 ONBOARDING_REQUIRED (#62). */
    public RecommendProfile getRecommendProfile(Integer userId) {
        User user =
                userRepository
                        .findByIdAndDeletedAtIsNull(userId)
                        .orElseThrow(() -> new BusinessException(ErrorCode.UNAUTHORIZED));
        if (!user.isOnboardingCompleted()) {
            throw new BusinessException(ErrorCode.ONBOARDING_REQUIRED);
        }
        UserInformation info =
                userInformationRepository
                        .findById(userId)
                        .orElseThrow(() -> new BusinessException(ErrorCode.ONBOARDING_REQUIRED));
        return new RecommendProfile(
                info.getGender(),
                info.getAgeGroup(),
                info.getPersonalFit(),
                userStyleRepository.findAllByUserId(userId).stream()
                        .map(UserStyle::getStyle)
                        .toList(),
                userSituationRepository.findAllByUserId(userId).stream()
                        .map(UserSituation::getSituation)
                        .toList(),
                info.getPersonalColor() == null ? null : info.getPersonalColor().getCode());
    }
}
