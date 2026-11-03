package com.ssafy.loom.auth.client;

import com.ssafy.loom.global.type.Enums.VerificationPurpose;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Profile;
import org.springframework.mail.SimpleMailMessage;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.stereotype.Component;

/**
 * Gmail SMTP 발송 (#17). dev · prod 모두 진짜 메일 (#76). 접속 · 타임아웃(5초)은 application.properties 의
 * spring.mail.*
 */
@Component
@Profile("!test")
public class SmtpVerificationMailClient implements VerificationMailClient {

    private final JavaMailSender mailSender;
    private final String from;

    public SmtpVerificationMailClient(
            JavaMailSender mailSender, @Value("${spring.mail.username}") String from) {
        this.mailSender = mailSender;
        this.from = from;
    }

    @Override
    public void send(String email, VerificationPurpose purpose, String code) {
        SimpleMailMessage message = new SimpleMailMessage();
        message.setFrom(from);
        message.setTo(email);
        message.setSubject(subject(purpose));
        message.setText("인증번호: " + code + "\n\n5분 안에 입력해주세요. 요청하지 않았다면 이 메일을 무시하세요.");
        mailSender.send(message);
    }

    private static String subject(VerificationPurpose purpose) {
        return switch (purpose) {
            case SIGNUP -> "[Loom] 회원가입 인증번호";
            case PASSWORD_RESET -> "[Loom] 비밀번호 재설정 인증번호";
        };
    }
}
