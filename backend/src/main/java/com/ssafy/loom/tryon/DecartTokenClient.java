package com.ssafy.loom.tryon;

import com.ssafy.loom.global.exception.BusinessException;
import com.ssafy.loom.global.exception.ErrorCode;
import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.util.Map;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.client.SimpleClientHttpRequestFactory;
import org.springframework.stereotype.Component;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientException;

@Component
public class DecartTokenClient {
    private static final int TOKEN_TTL_SECONDS = 30;
    private static final int MAX_SESSION_SECONDS = 120;
    private final RestClient client;
    private final String apiKey;
    private final Clock clock;

    public DecartTokenClient(
            @Value("${loom.decart.base-url}") String baseUrl,
            @Value("${loom.decart.api-key}") String apiKey,
            Clock clock) {
        SimpleClientHttpRequestFactory factory = new SimpleClientHttpRequestFactory();
        factory.setConnectTimeout(Duration.ofSeconds(3));
        factory.setReadTimeout(Duration.ofSeconds(3));
        this.client = RestClient.builder().baseUrl(baseUrl).requestFactory(factory).build();
        this.apiKey = apiKey;
        this.clock = clock;
    }

    public record RealtimeConstraints(Integer maxSessionDuration) {}

    public record TokenConstraints(RealtimeConstraints realtime) {}

    public record ProviderResponse(
            String apiKey, Instant expiresAt, TokenConstraints constraints) {}

    public record TokenResponse(String token, long expiresIn) {}

    public TokenResponse issue() {
        if (apiKey == null || apiKey.isBlank()) throw failure();
        try {
            ProviderResponse response =
                    client.post()
                            .uri("/v1/client/tokens")
                            .header("X-API-KEY", apiKey)
                            .body(
                                    Map.of(
                                            "expiresIn",
                                            TOKEN_TTL_SECONDS,
                                            "constraints",
                                            Map.of(
                                                    "realtime",
                                                    Map.of(
                                                            "maxSessionDuration",
                                                            MAX_SESSION_SECONDS))))
                            .retrieve()
                            .body(ProviderResponse.class);
            if (response == null
                    || response.apiKey() == null
                    || response.apiKey().isBlank()
                    || response.expiresAt() == null
                    || response.constraints() == null
                    || response.constraints().realtime() == null
                    || !Integer.valueOf(MAX_SESSION_SECONDS)
                            .equals(response.constraints().realtime().maxSessionDuration()))
                throw failure();
            long remaining =
                    Math.min(
                            TOKEN_TTL_SECONDS,
                            Duration.between(clock.instant(), response.expiresAt()).getSeconds());
            if (remaining <= 0) throw failure();
            return new TokenResponse(response.apiKey(), remaining);
        } catch (RestClientException | IllegalArgumentException e) {
            throw failure();
        }
    }

    private BusinessException failure() {
        return new BusinessException(ErrorCode.TRYON_PROVIDER_UNAVAILABLE);
    }
}
