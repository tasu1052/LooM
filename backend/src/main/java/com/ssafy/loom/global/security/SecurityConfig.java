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

    /** 로그인 없이 쓰는 경로. AUTH-06 · 07 은 보류라 /api/auth/** 로 묶어 둔다 (#53) */
    private static final String[] PUBLIC_PATHS = {
        "/api/auth/**",
        "/api/try-on/signal",
        "/actuator/health",
        "/swagger-ui.html",
        "/swagger-ui/**",
        "/v3/api-docs/**"
    };

    @Bean
    SecurityFilterChain securityFilterChain(
            HttpSecurity http, JwtProvider jwtProvider, RestAuthenticationEntryPoint entryPoint)
            throws Exception {
        return http
                // 쿠키 세션을 쓰지 않으므로 CSRF 토큰이 필요 없다. 기본 로그인 폼 · Basic 인증도 끈다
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
     * 허용한 프론트 출처에서만 브라우저 호출을 받는다. 토큰은 Authorization 헤더로 보내고 쿠키는 쓰지 않으므로 credentials 는 허용하지 않는다.
     * preflight 결과는 1시간 캐시.
     */
    @Bean
    CorsConfigurationSource corsConfigurationSource(CorsProperties properties) {
        CorsConfiguration config = new CorsConfiguration();
        config.setAllowedOrigins(
                properties.allowedOrigins() == null ? List.of() : properties.allowedOrigins());
        config.setAllowedMethods(List.of("GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"));
        config.setAllowedHeaders(List.of("Authorization", "Content-Type"));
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
