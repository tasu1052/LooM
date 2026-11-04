package com.ssafy.loom.auth.client.oauth;

import com.ssafy.loom.global.exception.BusinessException;
import com.ssafy.loom.global.exception.ErrorCode;
import com.ssafy.loom.global.type.Enums.AuthProvider;
import org.springframework.stereotype.Component;
import org.springframework.util.LinkedMultiValueMap;
import org.springframework.util.MultiValueMap;
import tools.jackson.databind.JsonNode;

/**
 * 네이버: {@code nid.naver.com/oauth2.0/token} (state 필수) → {@code openapi.naver.com/v1/nid/me}.
 *
 * <p>네이버 토큰 주소는 잘못된 code 에도 200 + {@code error} 를 준다 → {@code OAUTH_CODE_INVALID} (키 설정 오류면 {@code
 * OAUTH_PROVIDER_UNAVAILABLE}). 네이버는 인증 여부 값을 주지 않고 계정 이메일만 내주므로 이메일이 있으면 인증된 것으로 본다. 닉네임은 받지 않는다
 * (#85).
 */
@Component
public class NaverOAuthClient extends AbstractOAuthClient {

    public NaverOAuthClient(OAuthProperties properties) {
        super(properties, properties.naver());
    }

    @Override
    public AuthProvider provider() {
        return AuthProvider.NAVER;
    }

    @Override
    protected OAuthUserInfo exchange(String code, String state) {
        if (state == null || state.isBlank()) {
            throw new BusinessException(ErrorCode.VALIDATION_ERROR);
        }
        MultiValueMap<String, String> form = new LinkedMultiValueMap<>();
        form.add("grant_type", "authorization_code");
        form.add("client_id", config.clientId());
        form.add("client_secret", config.clientSecret());
        form.add("code", code);
        form.add("state", state);
        JsonNode token = postForm(config.tokenUri(), form);
        String error = text(token.path("error"));
        if (error != null) throw rejected(200, error);
        String accessToken = required(token.path("access_token"));

        JsonNode me = getWithBearer(config.userInfoUri(), accessToken);
        if (!"00".equals(text(me.path("resultcode")))) throw unavailable();
        JsonNode profile = me.path("response");
        String email = text(profile.path("email"));
        return new OAuthUserInfo(required(profile.path("id")), email, email != null, null);
    }
}
