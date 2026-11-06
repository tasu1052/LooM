package com.ssafy.loom.user.service;

/**
 * 회원이 탈퇴했다 (USER-05). 받는 쪽이 인증 데이터를 정리한다 (#89).
 *
 * @param email 덮어쓰기 전의 이메일. 인증 기록을 지울 때 쓴다
 */
public record UserWithdrawnEvent(Integer userId, String email) {}
