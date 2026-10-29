package com.ssafy.loom.user.service;

import com.ssafy.loom.global.exception.BusinessException;
import com.ssafy.loom.global.exception.ErrorCode;
import com.ssafy.loom.user.dto.response.RecommendProfile;
import com.ssafy.loom.user.entity.User;
import com.ssafy.loom.user.entity.UserInformation;
import com.ssafy.loom.user.entity.UserSituation;
import com.ssafy.loom.user.entity.UserStyle;
import com.ssafy.loom.user.repository.UserInformationRepository;
import com.ssafy.loom.user.repository.UserRepository;
import com.ssafy.loom.user.repository.UserSituationRepository;
import com.ssafy.loom.user.repository.UserStyleRepository;
import lombok.RequiredArgsConstructor;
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
