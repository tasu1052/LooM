package com.ssafy.loom.auth.client.oauth;

import com.ssafy.loom.global.exception.BusinessException;
import com.ssafy.loom.global.exception.ErrorCode;
import java.net.http.HttpClient;
import java.util.Set;
import java.util.function.Supplier;
import lombok.extern.slf4j.Slf4j;
import org.springframework.http.MediaType;
import org.springframework.http.client.JdkClientHttpRequestFactory;
import org.springframework.util.MultiValueMap;
import org.springframework.web.client.HttpClientErrorException;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientException;
import tools.jackson.core.JacksonException;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;

/**
 * 세 제공자 공통: 타임아웃 · 오류 변환 · 폼 POST · 실패 로그.
 *
 * <p>로그에는 제공자 · HTTP 상태 · 제공자 오류 코드만 남긴다. code · 토큰 · client secret 은 남기지 않는다.
 */
@Slf4j
abstract class AbstractOAuthClient implements OAuthClient {

    protected static final ObjectMapper JSON = new ObjectMapper();

    /**
     * 우리 client id · secret 이 틀렸을 때 제공자가 주는 오류 (OAuth 2.0 RFC 6749 5.2). 사용자 code 탓이 아니므로 {@code
     * OAUTH_CODE_INVALID} 대신 {@code OAUTH_PROVIDER_UNAVAILABLE} 로 돌려준다.
     */
    private static final Set<String> CLIENT_CONFIG_ERRORS =
            Set.of("invalid_client", "unauthorized_client");

    protected final OAuthProperties.Provider config;
    protected final String redirectUri;
    private final RestClient restClient;

    protected AbstractOAuthClient(OAuthProperties properties, OAuthProperties.Provider config) {
        // HttpURLConnection(Simple...) 은 POST 401 응답 본문을 버린다. 카카오 · 구글은 키 오류(invalid_client)를 401 로
        // 주므로
        // 본문을 읽을 수 있는 JDK HttpClient 를 쓴다
        HttpClient http = HttpClient.newBuilder().connectTimeout(properties.timeout()).build();
        JdkClientHttpRequestFactory factory = new JdkClientHttpRequestFactory(http);
        factory.setReadTimeout(properties.timeout());
        this.restClient = RestClient.builder().requestFactory(factory).build();
        this.config = config;
        this.redirectUri = properties.redirectUri(provider());
    }

    @Override
    public final OAuthUserInfo fetchUser(String code, String state) {
        // 키가 없으면 제공자가 401 을 줄 텐데, 그건 사용자 code 탓이 아니라 우리 설정 문제다
        if (config == null || !config.configured()) {
            log.warn("소셜 로그인 키가 비어 있음 provider={}", provider());
            throw unavailable();
        }
        return call(() -> exchange(code, state));
    }

    /** code → 제공자 토큰 → 사용자 정보. 제공자 응답이 이상하면 {@link #unavailable()} 을 던진다. */
    protected abstract OAuthUserInfo exchange(String code, String state);

    protected JsonNode postForm(String uri, MultiValueMap<String, String> form) {
        return restClient
                .post()
                .uri(uri)
                .contentType(MediaType.APPLICATION_FORM_URLENCODED)
                .accept(MediaType.APPLICATION_JSON)
                .body(form)
                .retrieve()
                .body(JsonNode.class);
    }

    protected JsonNode getWithBearer(String uri, String accessToken) {
        return restClient
                .get()
                .uri(uri)
                .header("Authorization", "Bearer " + accessToken)
                .accept(MediaType.APPLICATION_JSON)
                .retrieve()
                .body(JsonNode.class);
    }

    /**
     * 제공자가 요청을 거절했을 때 (4xx, 네이버는 200 + {@code error}). 우리 키 설정 오류면 503, 나머지(code 만료 · 재사용 · 위조,
     * redirect_uri 불일치)는 400.
     */
    protected BusinessException rejected(int status, String error) {
        if (error != null && CLIENT_CONFIG_ERRORS.contains(error)) {
            log.error(
                    "소셜 로그인 키 설정 오류 — client id · secret 확인 provider={} status={} error={}",
                    provider(),
                    status,
                    error);
            return unavailable();
        }
        log.warn("소셜 로그인 code 거절 provider={} status={} error={}", provider(), status, error);
        return codeInvalid();
    }

    /** 문자열 · 숫자 값을 문자열로. 없거나 null 이거나 빈 문자열이면 null. */
    protected static String text(JsonNode node) {
        if (node == null || node.isMissingNode() || node.isNull() || node.isContainer()) {
            return null;
        }
        String value = node.asString();
        return value == null || value.isBlank() ? null : value;
    }

    protected static String required(JsonNode node) {
        String value = text(node);
        if (value == null) throw unavailable();
        return value;
    }

    protected static BusinessException codeInvalid() {
        return new BusinessException(ErrorCode.OAUTH_CODE_INVALID);
    }

    protected static BusinessException unavailable() {
        return new BusinessException(ErrorCode.OAUTH_PROVIDER_UNAVAILABLE);
    }

    private <T> T call(Supplier<T> supplier) {
        try {
            return supplier.get();
        } catch (HttpClientErrorException e) {
            throw rejected(e.getStatusCode().value(), errorOf(e.getResponseBodyAsString()));
        } catch (RestClientException | JacksonException | IllegalArgumentException e) {
            // 5xx · 타임아웃 · 접속 실패 · JSON 아님
            log.warn("소셜 로그인 제공자 호출 실패 provider={} cause={}", provider(), e.toString());
            throw unavailable();
        } catch (BusinessException e) {
            // 필수 값 없음 · 구글 aud/iss 불일치 같은 응답 이상. rejected() 는 이미 로그를 남겼다
            if (e.getErrorCode() == ErrorCode.OAUTH_PROVIDER_UNAVAILABLE) {
                log.warn("소셜 로그인 제공자 응답 확인 실패 provider={}", provider());
            }
            throw e;
        }
    }

    /** 오류 본문의 {@code error} 값. JSON 이 아니거나 없으면 null. */
    private static String errorOf(String body) {
        try {
            return text(JSON.readTree(body).path("error"));
        } catch (JacksonException | IllegalArgumentException e) {
            return null;
        }
    }
}
