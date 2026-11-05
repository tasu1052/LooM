package com.ssafy.loom.user.service;

/** 비밀번호 재설정(AUTH-05) · 변경(USER-04) 이 커밋됐다. 받는 쪽이 그 사용자의 모든 refresh 를 폐기한다 (#87). */
public record PasswordChangedEvent(Integer userId) {}
