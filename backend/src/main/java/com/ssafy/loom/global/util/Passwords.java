package com.ssafy.loom.global.util;

/**
 * 비밀번호 규칙 (#13 #70). 8~64자, 영문 1 + 숫자 1 필수, 특수문자 허용, 공백 · 비ASCII 금지. 가입 · 재설정 · 변경이 같은 규칙을 쓴다.
 * {@code @Pattern(regexp = Passwords.REGEX, message = Passwords.MESSAGE)}
 */
public final class Passwords {

    public static final String REGEX = "^(?=.*[A-Za-z])(?=.*\\d)[\\x21-\\x7E]{8,64}$";
    public static final String MESSAGE = "8~64자, 영문과 숫자를 포함해주세요. 공백 · 한글은 쓸 수 없어요.";

    private Passwords() {}
}
