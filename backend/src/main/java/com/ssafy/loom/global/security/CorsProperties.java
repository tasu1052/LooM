package com.ssafy.loom.global.security;

import java.util.List;
import org.springframework.boot.context.properties.ConfigurationProperties;

/**
 * application.properties 의 {@code loom.cors.*}.
 *
 * @param allowedOrigins 브라우저에서 API 를 직접 호출할 수 있는 프론트 출처. 운영은 Ansible 이 환경변수 CORS_ALLOWED_ORIGINS
 *     (쉼표 구분) 로 넣는다
 */
@ConfigurationProperties(prefix = "loom.cors")
public record CorsProperties(List<String> allowedOrigins) {}
