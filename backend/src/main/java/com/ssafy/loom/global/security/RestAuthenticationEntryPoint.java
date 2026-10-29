package com.ssafy.loom.global.security;

import com.ssafy.loom.global.exception.ErrorCode;
import com.ssafy.loom.global.response.ApiResponse;
import com.ssafy.loom.global.response.ApiResponse.ErrorBody;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.util.UUID;
import lombok.RequiredArgsConstructor;
import org.springframework.http.MediaType;
import org.springframework.security.core.AuthenticationException;
import org.springframework.security.web.AuthenticationEntryPoint;
import org.springframework.stereotype.Component;
import tools.jackson.databind.json.JsonMapper;

/**
 * 인증이 필요한 경로에 로그인 사용자가 없을 때(토큰 없음 · 만료 · 위조) 401 을 우리 오류 형식으로 쓴다.
 *
 * <p>Security 필터는 컨트롤러 앞에서 돌아서 {@code GlobalExceptionHandler} 가 잡지 못한다. 그래서 여기서 직접 쓴다.
 */
@Component
@RequiredArgsConstructor
public class RestAuthenticationEntryPoint implements AuthenticationEntryPoint {

    private final JsonMapper jsonMapper;

    @Override
    public void commence(
            HttpServletRequest request,
            HttpServletResponse response,
            AuthenticationException authException)
            throws IOException {
        ErrorCode code = ErrorCode.UNAUTHORIZED;
        ErrorBody body = new ErrorBody(code.getCode(), code.getMessage(), null);
        response.setStatus(code.getStatus().value());
        response.setContentType(MediaType.APPLICATION_JSON_VALUE);
        response.setCharacterEncoding(StandardCharsets.UTF_8.name());
        jsonMapper.writeValue(
                response.getWriter(), ApiResponse.failure(body, UUID.randomUUID().toString()));
    }
}
