package com.ssafy.loom.global.util;

import java.util.Locale;

/** 이메일 정규화 (docs/api/auth.md 공통 규칙). 저장 · 조회 · 중복 검사 모두 이 값으로 한다. */
public final class Emails {

    private Emails() {}

    /** 앞뒤 공백 제거 + 소문자. {@code " User@Loom.style "} → {@code "user@loom.style"} */
    public static String normalize(String email) {
        return email == null ? null : email.trim().toLowerCase(Locale.ROOT);
    }
}
