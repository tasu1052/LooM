package com.ssafy.loom.global.security;

import java.time.Duration;
import org.springframework.boot.context.properties.ConfigurationProperties;

/**
 * application.properties 의 {@code loom.jwt.*}.
 *
 * @param secret HS256 서명 키. 32바이트 이상, 환경변수 JWT_SECRET 로만 넣는다
 * @param accessTokenValidity accessToken 유효 시간 (30분, DECISIONS #53)
 */
@ConfigurationProperties(prefix = "loom.jwt")
public record JwtProperties(String secret, Duration accessTokenValidity) {}
