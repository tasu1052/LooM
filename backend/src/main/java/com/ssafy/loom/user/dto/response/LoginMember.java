package com.ssafy.loom.user.dto.response;

/** 로그인(AUTH-04)에 필요한 회원 정보. User 엔티티를 auth 도메인에 넘기지 않으려고 쓴다. */
public record LoginMember(
        Integer userId, String passwordHash, String role, boolean onboardingCompleted) {}
