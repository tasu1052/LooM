package com.ssafy.loom.auth.client.oauth;

import com.ssafy.loom.global.exception.BusinessException;
import com.ssafy.loom.global.exception.ErrorCode;
import java.util.function.Supplier;
import org.springframework.http.MediaType;
import org.springframework.http.client.SimpleClientHttpRequestFactory;
import org.springframework.util.MultiValueMap;
import org.springframework.web.client.HttpClientErrorException;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientException;
import tools.jackson.core.JacksonException;
import tools.jackson.databind.JsonNode;

/** 세 제공자 공통: 타임아웃 · 오류 변환 · 폼 POST. */
abstract class AbstractOAuthClient implements OAuthClient {

    protected final OAuthProperties.Provider config;
    protected final String redirectUri;
    private final RestClient restClient;

    protected AbstractOAuthClient(OAuthProperties properties, OAuthProperties.Provider config) {
        SimpleClientHttpRequestFactory factory = new SimpleClientHttpRequestFactory();
        factory.setConnectTimeout(properties.timeout());
        factory.setReadTimeout(properties.timeout());
        this.restClient = RestClient.builder().requestFactory(factory).build();
        this.config = config;
        this.redirectUri = properties.redirectUri(provider());
    }

    @Override
    public final OAuthUserInfo fetchUser(String code, String state) {
        // 키가 없으면 제공자가 401 을 줄 텐데, 그건 사용자 code 탓이 아니라 우리 설정 문제다
        if (config == null || !config.configured()) throw unavailable();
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

    private static <T> T call(Supplier<T> supplier) {
        try {
            return supplier.get();
        } catch (HttpClientErrorException e) {
            // 4xx: code 만료 · 재사용 · 위조, redirect_uri 불일치
            throw codeInvalid();
        } catch (RestClientException | JacksonException | IllegalArgumentException e) {
            // 5xx · 타임아웃 · 접속 실패 · JSON 아님
            throw unavailable();
        }
    }
}
