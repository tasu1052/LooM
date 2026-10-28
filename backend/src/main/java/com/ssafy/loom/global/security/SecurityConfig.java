package com.ssafy.loom.global.security;

import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.http.SessionCreationPolicy;
import org.springframework.security.web.SecurityFilterChain;

/**
 * JWT 필터(S15P31A104-34) 전까지의 임시 설정. 전부 허용하고 사용자는 {@link CurrentUserArgumentResolver} 가 헤더에서 읽는다.
 */
@Configuration
public class SecurityConfig {

    // TODO(S15P31A104-34): JWT 필터 + 공개 API 화이트리스트로 교체
    @Bean
    public SecurityFilterChain securityFilterChain(HttpSecurity http) throws Exception {
        return http.csrf(csrf -> csrf.disable())
                .sessionManagement(s -> s.sessionCreationPolicy(SessionCreationPolicy.STATELESS))
                .authorizeHttpRequests(auth -> auth.anyRequest().permitAll())
                .build();
    }
}
