package com.ssafy.loom.user.service;

import com.ssafy.loom.color.entity.PersonalColor;
import com.ssafy.loom.color.repository.PersonalColorRepository;
import com.ssafy.loom.global.exception.BusinessException;
import com.ssafy.loom.global.exception.ErrorCode;
import com.ssafy.loom.global.response.ApiResponse.FieldReason;
import com.ssafy.loom.global.type.Enums.AgeGroup;
import com.ssafy.loom.global.type.Enums.Gender;
import com.ssafy.loom.user.dto.request.OnboardingRequest;
import com.ssafy.loom.user.dto.request.PasswordChangeRequest;
import com.ssafy.loom.user.dto.request.ProfileUpdateRequest;
import com.ssafy.loom.user.dto.response.LoginMember;
import com.ssafy.loom.user.dto.response.MyInfoResponse;
import com.ssafy.loom.user.dto.response.RecommendProfile;
import com.ssafy.loom.user.entity.User;
import com.ssafy.loom.user.entity.UserInformation;
import com.ssafy.loom.user.entity.UserSituation;
import com.ssafy.loom.user.entity.UserStyle;
import com.ssafy.loom.user.repository.UserInformationRepository;
import com.ssafy.loom.user.repository.UserRepository;
import com.ssafy.loom.user.repository.UserSituationRepository;
import com.ssafy.loom.user.repository.UserStyleRepository;
import java.time.Clock;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;
import lombok.RequiredArgsConstructor;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.security.crypto.password.PasswordEncoder;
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
    private final PersonalColorRepository personalColorRepository;
    private final PasswordEncoder passwordEncoder;
    private final Clock clock;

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

    /** USER-01. 온보딩 전에도 조회된다. 탈퇴 · 없는 회원의 토큰은 401. */
    public MyInfoResponse getMyInfo(Integer userId) {
        User user =
                userRepository
                        .findByIdAndDeletedAtIsNull(userId)
                        .orElseThrow(() -> new BusinessException(ErrorCode.UNAUTHORIZED));
        return MyInfoResponse.of(
                user,
                userInformationRepository.findById(userId).orElse(null),
                userStyleRepository.findAllByUserIdOrderByIdAsc(userId).stream()
                        .map(UserStyle::getStyle)
                        .toList(),
                userSituationRepository.findAllByUserIdOrderByIdAsc(userId).stream()
                        .map(UserSituation::getSituation)
                        .toList());
    }

    /**
     * USER-02. 키 · 몸무게 · 핏 · 퍼스널 컬러를 덮고 스타일 행을 지운 뒤 다시 만든다. 상황은 받지 않는다. 완료 시각은 최초 1회만 기록. 없는 퍼스널 컬러
     * 코드는 400.
     */
    @Transactional
    public MyInfoResponse saveOnboarding(Integer userId, OnboardingRequest request) {
        User user =
                userRepository
                        .findByIdAndDeletedAtIsNull(userId)
                        .orElseThrow(() -> new BusinessException(ErrorCode.UNAUTHORIZED));
        PersonalColor color =
                personalColorRepository
                        .findByCode(request.personalColor())
                        .orElseThrow(
                                () ->
                                        new BusinessException(
                                                ErrorCode.VALIDATION_ERROR,
                                                List.of(
                                                        new FieldReason(
                                                                "personalColor", "허용되지 않는 값입니다"))));
        LocalDateTime now = LocalDateTime.now(clock);

        // 스타일 벌크 삭제(clearAutomatically)가 영속성 컨텍스트를 비우므로, 엔티티 변경은 전부 그 전에 끝낸다.
        // 삭제 직전 flush 로 반영되고, User 는 @DynamicUpdate 라 바뀐 칸만 쓴다 (비밀번호 등 동시 변경을 덮지 않음)
        user.completeOnboarding(now);
        UserInformation info =
                userInformationRepository
                        .findById(userId)
                        .orElseGet(() -> UserInformation.ofSignup(userId, null, null, now));
        info.applyOnboarding(
                request.heightCm(), request.weightKg(), request.personalFit(), color, now);
        userInformationRepository.save(info);

        userStyleRepository.deleteAllByUserId(userId);
        userStyleRepository.saveAll(
                request.styles().stream().map(style -> UserStyle.of(userId, style)).toList());
        return getMyInfo(userId);
    }

    /** USER-03. 보낸 항목만 바꾼다. 스타일은 보내면 전체 교체. 온보딩 전이면 403 (마이페이지는 온보딩 가드 뒤라 정상 흐름에선 없음). */
    @Transactional
    public void updateProfile(Integer userId, ProfileUpdateRequest request) {
        User user = findActiveUser(userId);
        if (!user.isOnboardingCompleted()) {
            throw new BusinessException(ErrorCode.ONBOARDING_REQUIRED);
        }
        LocalDateTime now = LocalDateTime.now(clock);
        PersonalColor color =
                request.personalColor() == null
                        ? null
                        : personalColorRepository
                                .findByCode(request.personalColor())
                                .orElseThrow(
                                        () ->
                                                new BusinessException(
                                                        ErrorCode.VALIDATION_ERROR,
                                                        List.of(
                                                                new FieldReason(
                                                                        "personalColor",
                                                                        "허용되지 않는 값입니다"))));

        if (request.username() != null) {
            user.changeUsername(request.username(), now);
        }
        if (request.ageGroup() != null || color != null) {
            UserInformation info =
                    userInformationRepository
                            .findById(userId)
                            .orElseGet(() -> UserInformation.ofSignup(userId, null, null, now));
            info.updateProfile(request.ageGroup(), color, now);
            userInformationRepository.save(info);
        }
        if (request.styles() != null) {
            userStyleRepository.deleteAllByUserId(userId);
            userStyleRepository.saveAll(
                    request.styles().stream().map(style -> UserStyle.of(userId, style)).toList());
        }
    }

    /** USER-04. 현재 비밀번호가 틀리면 401 (토큰 만료와 같은 code, FE 가 USER-01 로 구분). */
    @Transactional
    public void changePassword(Integer userId, PasswordChangeRequest request) {
        User user = findActiveUser(userId);
        if (!passwordEncoder.matches(request.currentPassword(), user.getPasswordHash())) {
            throw new BusinessException(ErrorCode.UNAUTHORIZED);
        }
        user.changePassword(
                passwordEncoder.encode(request.newPassword()), LocalDateTime.now(clock));
    }

    private User findActiveUser(Integer userId) {
        return userRepository
                .findByIdAndDeletedAtIsNull(userId)
                .orElseThrow(() -> new BusinessException(ErrorCode.UNAUTHORIZED));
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
                userStyleRepository.findAllByUserIdOrderByIdAsc(userId).stream()
                        .map(UserStyle::getStyle)
                        .toList(),
                userSituationRepository.findAllByUserIdOrderByIdAsc(userId).stream()
                        .map(UserSituation::getSituation)
                        .toList(),
                info.getPersonalColor() == null ? null : info.getPersonalColor().getCode());
    }
}
