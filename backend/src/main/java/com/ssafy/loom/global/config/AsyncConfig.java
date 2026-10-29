package com.ssafy.loom.global.config;

import org.springframework.context.annotation.Configuration;
import org.springframework.scheduling.annotation.EnableAsync;

/** {@code @Async} 사용. 실행기는 Spring Boot 기본 applicationTaskExecutor (인증 메일 발송 등). */
@Configuration
@EnableAsync
public class AsyncConfig {}
