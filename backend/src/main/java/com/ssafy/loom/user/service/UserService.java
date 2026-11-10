package com.ssafy.loom.user.service;

import com.ssafy.loom.color.entity.PersonalColor;
import com.ssafy.loom.color.repository.PersonalColorRepository;
import com.ssafy.loom.global.exception.BusinessException;
import com.ssafy.loom.global.exception.ErrorCode;
import com.ssafy.loom.global.response.ApiResponse.FieldReason;
import com.ssafy.loom.global.type.Enums.AgeGroup;
import com.ssafy.loom.global.type.Enums.AuthProvider;
import com.ssafy.loom.global.type.Enums.Gender;
import com.ssafy.loom.user.dto.request.OnboardingRequest;
import com.ssafy.loom.user.dto.request.PasswordChangeRequest;
import com.ssafy.loom.user.dto.request.ProfileUpdateRequest;
import com.ssafy.loom.user.dto.response.LoginMember;
import com.ssafy.loom.user.dto.response.MyInfoResponse;
import com.ssafy.loom.user.dto.response.OnboardingLookResponse;
import com.ssafy.loom.user.dto.response.RecommendProfile;
import com.ssafy.loom.user.entity.OnboardingLook;
import com.ssafy.loom.user.entity.User;
import com.ssafy.loom.user.entity.UserInformation;
import com.ssafy.loom.user.repository.OnboardingLookRepository;
import com.ssafy.loom.user.repository.UserInformationRepository;
import com.ssafy.loom.user.repository.UserRepository;
import java.time.Clock;
import java.time.LocalDateTime;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import lombok.RequiredArgsConstructor;
import org.springframework.context.ApplicationEventPublisher;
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
    private final PersonalColorRepository personalColorRepository;
    private final OnboardingLookRepository onboardingLookRepository;
    private final PasswordEncoder passwordEncoder;
    private final Clock clock;
    private final ApplicationEventPublisher eventPublisher;
    private final UserDataPurger userDataPurger;
    private final TasteService tasteService;

    /** 가입 이력이 있는 이메일인가. USER-05 로 탈퇴한 회원은 이메일을 덮어써서 걸리지 않는다 (#89). */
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

    /**
     * 소셜 첫 가입 (AUTH-09). users(비밀번호 없음) 와 user_information(성별 · 연령대) 을 함께 만든다. 번호표 발급 뒤 같은 이메일 · 같은
     * 제공자 계정이 먼저 가입했으면 409 (동시 가입은 UNIQUE 위반으로 잡는다).
     */
    @Transactional
    public User createSocialMember(
            String email,
            AuthProvider provider,
            String providerUserId,
            String username,
            Gender gender,
            AgeGroup ageGroup,
            LocalDateTime now) {
        if (userRepository.existsByEmail(email)
                || userRepository
                        .findByProviderAndProviderUserId(provider, providerUserId)
                        .isPresent()) {
            throw new BusinessException(ErrorCode.EMAIL_ALREADY_EXISTS);
        }
        User user;
        try {
            user =
                    userRepository.saveAndFlush(
                            User.ofSocial(email, provider, providerUserId, username, now));
        } catch (DataIntegrityViolationException e) {
            throw new BusinessException(ErrorCode.EMAIL_ALREADY_EXISTS);
        }
        userInformationRepository.save(
                UserInformation.ofSignup(user.getId(), gender, ageGroup, now));
        return user;
    }

    /** 지금 쓰는 회원이 소셜 가입이면 그 제공자 (AUTH-01 PASSWORD_RESET 에서 메일 전에 막는다, #86). */
    public Optional<AuthProvider> findSocialProvider(String email) {
        return userRepository
                .findByEmail(email)
                .filter(user -> !user.isDeleted() && user.isSocial())
                .map(User::getProvider);
    }

    /** 비밀번호 재설정 (AUTH-05). 비밀번호는 이미 BCrypt 인 값을 받는다. 없거나 탈퇴 → 404, 소셜 회원 → 409 (#86). */
    @Transactional
    public void resetPassword(String email, String passwordHash, LocalDateTime now) {
        User user =
                userRepository
                        .findByEmail(email)
                        .filter(found -> !found.isDeleted())
                        .orElseThrow(() -> new BusinessException(ErrorCode.RESOURCE_NOT_FOUND));
        rejectSocial(user);
        user.changePassword(passwordHash, now);
        // 커밋 뒤 모든 기기 로그아웃 (#87)
        eventPublisher.publishEvent(new PasswordChangedEvent(user.getId()));
    }

    /** 소셜 회원은 비밀번호가 없다 (#86). 안내에 가입한 제공자 이름을 넣는다. */
    public static BusinessException socialAccount(AuthProvider provider) {
        String name = provider.displayName();
        return new BusinessException(
                ErrorCode.SOCIAL_ACCOUNT, name + "로 가입한 계정이라 비밀번호가 없어요. " + name + "로 로그인해주세요.");
    }

    private static void rejectSocial(User user) {
        if (user.isSocial()) throw socialAccount(user.getProvider());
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

    /** USER-01. 온보딩 전에도 조회된다. 탈퇴 · 없는 회원의 토큰은 401. 상황은 저장하지 않으므로 항상 [] (FE 호환 필드). */
    public MyInfoResponse getMyInfo(Integer userId) {
        User user =
                userRepository
                        .findByIdAndDeletedAtIsNull(userId)
                        .orElseThrow(() -> new BusinessException(ErrorCode.UNAUTHORIZED));
        UserInformation info = userInformationRepository.findById(userId).orElse(null);
        return MyInfoResponse.of(user, info, info == null ? null : info.getStyle(), List.of());
    }

    /**
     * USER-02. 키 · 몸무게 · 핏 · 퍼스널 컬러와 고른 사진의 취향 벡터를 덮는다. 상황은 받지 않는다. 완료 시각은 최초 1회만 기록. 없는 퍼스널 컬러 코드
     * · 고를 수 없는 사진은 400.
     */
    @Transactional
    public MyInfoResponse saveOnboarding(Integer userId, OnboardingRequest request) {
        User user =
                userRepository
                        .findByIdAndDeletedAtIsNull(userId)
                        .orElseThrow(() -> new BusinessException(ErrorCode.UNAUTHORIZED));
        PersonalColor color = findColor(request.personalColor());
        LocalDateTime now = LocalDateTime.now(clock);

        user.completeOnboarding(now);
        UserInformation info =
                userInformationRepository
                        .findById(userId)
                        .orElseGet(() -> UserInformation.ofSignup(userId, null, null, now));
        info.applyOnboarding(
                request.heightCm(), request.weightKg(), request.personalFit(), color, now);
        info.applyLooks(
                request.lookIds(), styleOf(userId, info.getGender(), request.lookIds()), now);
        userInformationRepository.save(info);
        return getMyInfo(userId);
    }

    /** USER-06. 내 성별의 활성 사진. 가입 성별을 모르면 빈 목록 (#91). */
    public List<OnboardingLookResponse> getOnboardingLooks(Integer userId) {
        findActiveUser(userId);
        return userInformationRepository
                .findById(userId)
                .map(UserInformation::getGender)
                .map(
                        onboardingLookRepository
                                ::findByGenderAndActiveTrueAndDeletedAtIsNullOrderBySortOrderAscIdAsc)
                .orElse(List.of())
                .stream()
                .map(OnboardingLookResponse::of)
                .toList();
    }

    /** 고른 사진 + 기존 피드백으로 취향 벡터 (#91 #92 #93). 중복 · 없는 · 비활성 · 다른 성별 사진이면 400. */
    private Map<String, Double> styleOf(Integer userId, Gender gender, List<Integer> lookIds) {
        List<OnboardingLook> looks =
                onboardingLookRepository.findAllById(lookIds).stream()
                        .filter(look -> look.isSelectableBy(gender))
                        .toList();
        if (new HashSet<>(lookIds).size() != lookIds.size() || looks.size() != lookIds.size()) {
            throw new BusinessException(
                    ErrorCode.VALIDATION_ERROR,
                    List.of(new FieldReason("lookIds", "고를 수 없는 사진이 있습니다")));
        }
        return tasteService.taste(userId, looks);
    }

    private PersonalColor findColor(String code) {
        return personalColorRepository
                .findByCode(code)
                .orElseThrow(
                        () ->
                                new BusinessException(
                                        ErrorCode.VALIDATION_ERROR,
                                        List.of(new FieldReason("personalColor", "허용되지 않는 값입니다"))));
    }

    /** USER-03. 보낸 항목만 바꾼다. 사진은 보내면 취향을 다시 계산한다. 온보딩 전이면 403 (마이페이지는 온보딩 가드 뒤라 정상 흐름에선 없음). */
    @Transactional
    public void updateProfile(Integer userId, ProfileUpdateRequest request) {
        User user = findActiveUser(userId);
        if (!user.isOnboardingCompleted()) {
            throw new BusinessException(ErrorCode.ONBOARDING_REQUIRED);
        }
        LocalDateTime now = LocalDateTime.now(clock);
        PersonalColor color =
                request.personalColor() == null ? null : findColor(request.personalColor());

        if (request.username() != null) {
            user.changeUsername(request.username(), now);
        }
        if (request.ageGroup() != null
                || request.heightCm() != null
                || request.weightKg() != null
                || request.personalFit() != null
                || color != null
                || request.lookIds() != null) {
            UserInformation info =
                    userInformationRepository
                            .findById(userId)
                            .orElseGet(() -> UserInformation.ofSignup(userId, null, null, now));
            info.updateProfile(
                    request.ageGroup(),
                    request.heightCm(),
                    request.weightKg(),
                    request.personalFit(),
                    color,
                    now);
            if (request.lookIds() != null) {
                info.applyLooks(
                        request.lookIds(),
                        styleOf(userId, info.getGender(), request.lookIds()),
                        now);
            }
            userInformationRepository.save(info);
        }
    }

    /** USER-04. 소셜 회원은 409 (#86). 현재 비밀번호가 틀리면 401 (토큰 만료와 같은 code, FE 가 USER-01 로 구분). */
    @Transactional
    public void changePassword(Integer userId, PasswordChangeRequest request) {
        User user = findActiveUser(userId);
        rejectSocial(user);
        if (!passwordEncoder.matches(request.currentPassword(), user.getPasswordHash())) {
            throw new BusinessException(ErrorCode.UNAUTHORIZED);
        }
        user.changePassword(
                passwordEncoder.encode(request.newPassword()), LocalDateTime.now(clock));
        // 커밋 뒤 모든 기기 로그아웃 (#87)
        eventPublisher.publishEvent(new PasswordChangedEvent(userId));
    }

    /** USER-05. 회원 데이터를 지우고 재가입할 수 있게 한다 (#89). 없거나 이미 탈퇴 → 401. */
    @Transactional
    public void withdraw(Integer userId) {
        User user = findActiveUser(userId);
        String email = user.getEmail();
        userDataPurger.purge(userId);
        user.withdraw(LocalDateTime.now(clock));
        // 이메일 인증 기록 삭제 · 모든 기기 로그아웃
        eventPublisher.publishEvent(new UserWithdrawnEvent(userId, email));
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
        // 구 배열 취향은 null 로 읽힌다. 추천하려면 사진을 다시 골라야 한다 (#94)
        if (info.getStyle() == null) {
            throw new BusinessException(ErrorCode.ONBOARDING_REQUIRED);
        }
        return new RecommendProfile(
                info.getGender(),
                info.getAgeGroup(),
                info.getPersonalFit(),
                info.getStyle(),
                List.of(),
                info.getPersonalColor() == null ? null : info.getPersonalColor().getCode());
    }
}
