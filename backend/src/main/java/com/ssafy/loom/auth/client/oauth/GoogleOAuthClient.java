package com.ssafy.loom.auth.client.oauth;

import com.ssafy.loom.global.type.Enums.AuthProvider;
import java.nio.charset.StandardCharsets;
import java.util.Base64;
import java.util.Set;
import org.springframework.stereotype.Component;
import org.springframework.util.LinkedMultiValueMap;
import org.springframework.util.MultiValueMap;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;

/**
 * 구글: {@code oauth2.googleapis.com/token} 응답의 id_token 에서 sub · email · email_verified · name 을
 * 읽는다.
 *
 * <p>id_token 은 구글 토큰 주소에서 HTTPS 로 직접 받은 값이라 서명 검증 없이 payload 만 읽는다 (구글 OpenID Connect 안내와 같음). 대신
 * aud(우리 client_id) · iss 는 확인한다.
 */
@Component
public class GoogleOAuthClient extends AbstractOAuthClient {

    private static final Set<String> ISSUERS =
            Set.of("accounts.google.com", "https://accounts.google.com");
    private static final ObjectMapper JSON = new ObjectMapper();

    public GoogleOAuthClient(OAuthProperties properties) {
        super(properties, properties.google());
    }

    @Override
    public AuthProvider provider() {
        return AuthProvider.GOOGLE;
    }

    @Override
    protected OAuthUserInfo exchange(String code, String state) {
        MultiValueMap<String, String> form = new LinkedMultiValueMap<>();
        form.add("grant_type", "authorization_code");
        form.add("client_id", config.clientId());
        form.add("client_secret", config.clientSecret());
        form.add("redirect_uri", redirectUri);
        form.add("code", code);
        String idToken = required(postForm(config.tokenUri(), form).path("id_token"));

        JsonNode claims = decodePayload(idToken);
        if (!config.clientId().equals(text(claims.path("aud")))
                || !ISSUERS.contains(text(claims.path("iss")))) {
            throw unavailable();
        }
        String email = text(claims.path("email"));
        boolean verified = email != null && claims.path("email_verified").asBoolean(false);
        return new OAuthUserInfo(
                required(claims.path("sub")), email, verified, text(claims.path("name")));
    }

    private static JsonNode decodePayload(String jwt) {
        String[] parts = jwt.split("\\.");
        if (parts.length != 3) throw unavailable();
        byte[] payload = Base64.getUrlDecoder().decode(parts[1]);
        return JSON.readTree(new String(payload, StandardCharsets.UTF_8));
    }
}
