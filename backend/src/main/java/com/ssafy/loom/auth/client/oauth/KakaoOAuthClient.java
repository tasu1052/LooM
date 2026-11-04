package com.ssafy.loom.auth.client.oauth;

import com.ssafy.loom.global.type.Enums.AuthProvider;
import org.springframework.stereotype.Component;
import org.springframework.util.LinkedMultiValueMap;
import org.springframework.util.MultiValueMap;
import tools.jackson.databind.JsonNode;

/**
 * 카카오: {@code kauth.kakao.com/oauth/token} → {@code kapi.kakao.com/v2/user/me}.
 *
 * <p>이메일은 {@code is_email_valid} · {@code is_email_verified} 가 모두 true 일 때만 인증된 것으로 본다.
 */
@Component
public class KakaoOAuthClient extends AbstractOAuthClient {

    public KakaoOAuthClient(OAuthProperties properties) {
        super(properties, properties.kakao());
    }

    @Override
    public AuthProvider provider() {
        return AuthProvider.KAKAO;
    }

    @Override
    protected OAuthUserInfo exchange(String code, String state) {
        MultiValueMap<String, String> form = new LinkedMultiValueMap<>();
        form.add("grant_type", "authorization_code");
        form.add("client_id", config.clientId());
        form.add("client_secret", config.clientSecret());
        form.add("redirect_uri", redirectUri);
        form.add("code", code);
        String accessToken = required(postForm(config.tokenUri(), form).path("access_token"));

        JsonNode me = getWithBearer(config.userInfoUri(), accessToken);
        JsonNode account = me.path("kakao_account");
        String email = text(account.path("email"));
        boolean verified =
                email != null
                        && account.path("is_email_valid").asBoolean(false)
                        && account.path("is_email_verified").asBoolean(false);
        String nickname = text(account.path("profile").path("nickname"));
        return new OAuthUserInfo(required(me.path("id")), email, verified, nickname);
    }
}
