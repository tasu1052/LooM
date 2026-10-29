package com.ssafy.loom.global.security;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.io.IOException;
import java.util.List;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpHeaders;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.web.filter.OncePerRequestFilter;

/**
 * 요청마다 한 번, {@code Authorization: Bearer {accessToken}} 을 읽어 로그인 사용자를 세운다.
 *
 * <p>토큰이 없거나 틀려도 여기서 막지 않는다. 사용자를 세우지 않고 넘기면, 인증이 필요한 경로에서 {@link RestAuthenticationEntryPoint} 가
 * 401 을 낸다. 공개 경로는 토큰과 상관없이 통과한다.
 */
@RequiredArgsConstructor
public class JwtAuthenticationFilter extends OncePerRequestFilter {

    private static final String BEARER_PREFIX = "Bearer ";

    private final JwtProvider jwtProvider;

    @Override
    protected void doFilterInternal(
            HttpServletRequest request, HttpServletResponse response, FilterChain chain)
            throws ServletException, IOException {
        String header = request.getHeader(HttpHeaders.AUTHORIZATION);
        if (header != null && header.startsWith(BEARER_PREFIX)) {
            jwtProvider
                    .parse(header.substring(BEARER_PREFIX.length()).trim())
                    .ifPresent(
                            user -> {
                                var authority = new SimpleGrantedAuthority("ROLE_" + user.role());
                                var authentication =
                                        new UsernamePasswordAuthenticationToken(
                                                user, null, List.of(authority));
                                SecurityContextHolder.getContext()
                                        .setAuthentication(authentication);
                            });
        }
        chain.doFilter(request, response);
    }
}
