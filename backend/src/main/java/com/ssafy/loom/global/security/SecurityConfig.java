package com.ssafy.loom.global.security;

import java.time.Clock;
import java.util.List;
import org.springframework.boot.context.properties.EnableConfigurationProperties;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.annotation.web.configurers.AbstractHttpConfigurer;
import org.springframework.security.config.http.SessionCreationPolicy;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.security.web.authentication.UsernamePasswordAuthenticationFilter;
import org.springframework.web.cors.CorsConfiguration;
import org.springframework.web.cors.CorsConfigurationSource;
import org.springframework.web.cors.UrlBasedCorsConfigurationSource;

/**
 * 경로별 출입 규칙. 공개 경로는 누구나, 나머지는 accessToken 이 있어야 한다 (docs/API.md 1.3).
 *
 * <p>서버에 로그인 세션을 두지 않는다(STATELESS). 요청마다 토큰으로 사용자를 확인하고, 컨트롤러는 {@code @CurrentUser Integer userId}
 * 로 받는다 ({@link CurrentUserArgumentResolver}).
 */
@Configuration
@EnableConfigurationProperties({JwtProperties.class, CorsProperties.class})
public class SecurityConfig {

    /**
     * 로그인 없이 쓰는 경로. AUTH-06 · 07 은 accessToken 대신 refresh 쿠키로 확인한다 (#87). actuator 는 management
     * 포트에만 매핑되고 그 포트는 외부에 열지 않는다 (S15P31A104-105)
     */
    private static final String[] PUBLIC_PATHS = {
        "/api/auth/**",
        "/api/try-on/signal",
        "/actuator/health",
        "/actuator/prometheus",
        "/swagger-ui.html",
        "/swagger-ui/**",
        "/v3/api-docs/**"
    };

    @Bean
    SecurityFilterChain securityFilterChain(
            HttpSecurity http, JwtProvider jwtProvider, RestAuthenticationEntryPoint entryPoint)
            throws Exception {
        return http
                // CSRF 토큰은 쓰지 않는다. 일반 API 는 Authorization 헤더라 대상이 아니고, 쿠키(loom_refresh)는
                // Path=/api/auth
                // 로 AUTH-06 · 07 에만 실리며 SameSite=Strict + X-Loom-Client 헤더로 막는다 (#87). 기본 로그인 폼 ·
                // Basic 인증도 끈다
                .csrf(AbstractHttpConfigurer::disable)
                .formLogin(AbstractHttpConfigurer::disable)
                .httpBasic(AbstractHttpConfigurer::disable)
                // 프론트(Amplify)와 API 의 도메인이 달라 브라우저가 CORS 를 검사한다. 아래 corsConfigurationSource 사용
                .cors(cors -> {})
                .sessionManagement(
                        session -> session.sessionCreationPolicy(SessionCreationPolicy.STATELESS))
                .authorizeHttpRequests(
                        auth ->
                                auth.requestMatchers(PUBLIC_PATHS)
                                        .permitAll()
                                        .anyRequest()
                                        .authenticated())
                .exceptionHandling(exception -> exception.authenticationEntryPoint(entryPoint))
                .addFilterBefore(
                        new JwtAuthenticationFilter(jwtProvider),
                        UsernamePasswordAuthenticationFilter.class)
                .build();
    }

    /**
     * 허용한 프론트 출처에서만 브라우저 호출을 받는다. 운영은 loom.ai.kr ↔ api.loom.ai.kr 교차 출처라, refresh 쿠키가 오가는 AUTH-06 ·
     * 07 을 위해 credentials 를 허용한다 (허용 출처는 정확히 지정, * 금지). X-Loom-Client 는 그 두 API 의 CSRF 2차 방어 헤더.
     * preflight 결과는 1시간 캐시.
     */
    @Bean
    CorsConfigurationSource corsConfigurationSource(CorsProperties properties) {
        CorsConfiguration config = new CorsConfiguration();
        config.setAllowedOrigins(
                properties.allowedOrigins() == null ? List.of() : properties.allowedOrigins());
        config.setAllowedMethods(List.of("GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"));
        config.setAllowedHeaders(List.of("Authorization", "Content-Type", "X-Loom-Client"));
        config.setAllowCredentials(true);
        config.setMaxAge(3600L);

        UrlBasedCorsConfigurationSource source = new UrlBasedCorsConfigurationSource();
        source.registerCorsConfiguration("/api/**", config);
        return source;
    }

    /** 비밀번호는 BCrypt 로만 저장 · 비교한다 (AUTH-03 · 04 · 05). */
    @Bean
    PasswordEncoder passwordEncoder() {
        return new BCryptPasswordEncoder();
    }

    /** 현재 시각. 테스트에서 시각을 고정하려고 Bean 으로 둔다. */
    @Bean
    Clock clock() {
        return Clock.systemUTC();
    }
}
