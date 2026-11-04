package com.ssafy.loom.auth.client.oauth;

import com.ssafy.loom.global.type.Enums.AuthProvider;
import java.time.Duration;
import java.util.Locale;
import org.springframework.boot.context.properties.ConfigurationProperties;

/**
 * application.properties 의 {@code loom.oauth.*} (DECISIONS #83).
 *
 * @param redirectBaseUri FE 콜백 앞부분. 뒤에 {@code /kakao} 처럼 소문자 provider 를 붙인다. 제공자 콘솔 · FE 와 글자 하나까지
 *     같아야 한다
 * @param timeout 제공자 호출 접속 · 읽기 타임아웃 (5초)
 */
@ConfigurationProperties(prefix = "loom.oauth")
public record OAuthProperties(
        String redirectBaseUri, Duration timeout, Provider kakao, Provider google, Provider naver) {

    /**
     * @param clientId 환경변수 {@code *_CLIENT_ID}
     * @param clientSecret 환경변수 {@code *_CLIENT_SECRET}. BE 에만 둔다
     * @param tokenUri code → 제공자 토큰 교환 주소
     * @param userInfoUri 사용자 정보 주소. 구글은 id_token 을 쓰므로 비어 있다
     */
    public record Provider(
            String clientId, String clientSecret, String tokenUri, String userInfoUri) {

        boolean configured() {
            return clientId != null
                    && !clientId.isBlank()
                    && clientSecret != null
                    && !clientSecret.isBlank();
        }
    }

    public String redirectUri(AuthProvider provider) {
        return redirectBaseUri + "/" + provider.name().toLowerCase(Locale.ROOT);
    }
}
