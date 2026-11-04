package com.ssafy.loom.auth.client.oauth;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.ssafy.loom.global.exception.BusinessException;
import com.ssafy.loom.global.exception.ErrorCode;
import com.sun.net.httpserver.HttpServer;
import java.io.IOException;
import java.net.InetSocketAddress;
import java.net.URLDecoder;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.util.Base64;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.function.Function;
import java.util.stream.Collectors;
import org.assertj.core.api.ThrowableAssert.ThrowingCallable;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Nested;
import org.junit.jupiter.api.Test;

/** 실제 제공자 대신 로컬 목 서버 (S15P31A104-91). 성공 · 4xx · 5xx · 타임아웃. */
class OAuthClientTest {

    private static final Duration TIMEOUT = Duration.ofMillis(300);

    private HttpServer server;
    private ExecutorService executor;
    private final Map<String, Reply> replies = new ConcurrentHashMap<>();
    private final Map<String, String> requestBodies = new ConcurrentHashMap<>();
    private final Map<String, String> authHeaders = new ConcurrentHashMap<>();

    record Reply(int status, String body, long delayMillis) {
        static Reply ok(String body) {
            return new Reply(200, body, 0);
        }

        static Reply status(int status) {
            return new Reply(status, "{\"error\":\"x\"}", 0);
        }

        static Reply slow() {
            return new Reply(200, "{}", TIMEOUT.toMillis() * 4);
        }
    }

    @BeforeEach
    void startServer() throws IOException {
        server = HttpServer.create(new InetSocketAddress("127.0.0.1", 0), 0);
        executor = Executors.newCachedThreadPool();
        server.setExecutor(executor);
        server.createContext(
                "/",
                exchange -> {
                    String path = exchange.getRequestURI().getPath();
                    requestBodies.put(
                            path,
                            new String(
                                    exchange.getRequestBody().readAllBytes(),
                                    StandardCharsets.UTF_8));
                    String auth = exchange.getRequestHeaders().getFirst("Authorization");
                    if (auth != null) authHeaders.put(path, auth);
                    Reply reply = replies.getOrDefault(path, Reply.status(404));
                    try {
                        Thread.sleep(reply.delayMillis());
                    } catch (InterruptedException e) {
                        Thread.currentThread().interrupt();
                    }
                    byte[] data = reply.body().getBytes(StandardCharsets.UTF_8);
                    exchange.getResponseHeaders().add("Content-Type", "application/json");
                    try {
                        exchange.sendResponseHeaders(reply.status(), data.length);
                        try (var out = exchange.getResponseBody()) {
                            out.write(data);
                        }
                    } catch (IOException ignored) {
                        // 클라이언트가 타임아웃으로 먼저 끊은 경우
                    }
                });
        server.start();
    }

    @AfterEach
    void stopServer() {
        server.stop(0);
        executor.shutdownNow();
    }

    private String url(String path) {
        return "http://127.0.0.1:" + server.getAddress().getPort() + path;
    }

    private OAuthProperties.Provider provider(String userInfoPath) {
        return new OAuthProperties.Provider(
                "client-id",
                "secret",
                url("/token"),
                userInfoPath == null ? null : url(userInfoPath));
    }

    private OAuthProperties properties(OAuthProperties.Provider provider) {
        return new OAuthProperties(
                "http://localhost:5173/oauth/callback", TIMEOUT, provider, provider, provider);
    }

    private Map<String, String> form(String path) {
        return java.util.Arrays.stream(requestBodies.get(path).split("&"))
                .map(pair -> pair.split("=", 2))
                .collect(
                        Collectors.toMap(
                                kv -> kv[0],
                                kv -> URLDecoder.decode(kv[1], StandardCharsets.UTF_8)));
    }

    private static void assertError(ThrowingCallable call, ErrorCode code) {
        assertThatThrownBy(call)
                .isInstanceOf(BusinessException.class)
                .extracting(e -> ((BusinessException) e).getErrorCode())
                .isEqualTo(code);
    }

    /** 세 제공자 공통 실패 케이스: 토큰 주소 4xx · 5xx · 타임아웃, 사용자 정보 4xx. */
    abstract class CommonFailures {

        abstract OAuthClient client();

        abstract String userInfoPath();

        void tokenOk() {
            replies.put("/token", Reply.ok(tokenBody()));
        }

        String tokenBody() {
            return "{\"access_token\":\"provider-access\"}";
        }

        String state() {
            return "state-1";
        }

        @Test
        void tokenEndpoint4xxIsCodeInvalid() {
            replies.put("/token", Reply.status(400));
            assertError(() -> client().fetchUser("code", state()), ErrorCode.OAUTH_CODE_INVALID);
        }

        @Test
        void tokenEndpointInvalidClientIsUnavailable() {
            // 우리 client id · secret 이 틀린 경우. 사용자에게 "다시 로그인" 을 시키지 않는다
            replies.put(
                    "/token",
                    new Reply(401, "{\"error\":\"invalid_client\",\"error_code\":\"KOE010\"}", 0));
            assertError(
                    () -> client().fetchUser("code", state()),
                    ErrorCode.OAUTH_PROVIDER_UNAVAILABLE);
        }

        @Test
        void tokenEndpoint4xxWithoutJsonBodyIsCodeInvalid() {
            replies.put("/token", new Reply(400, "Bad Request", 0));
            assertError(() -> client().fetchUser("code", state()), ErrorCode.OAUTH_CODE_INVALID);
        }

        @Test
        void tokenEndpoint5xxIsUnavailable() {
            replies.put("/token", Reply.status(502));
            assertError(
                    () -> client().fetchUser("code", state()),
                    ErrorCode.OAUTH_PROVIDER_UNAVAILABLE);
        }

        @Test
        void tokenEndpointTimeoutIsUnavailable() {
            replies.put("/token", Reply.slow());
            assertError(
                    () -> client().fetchUser("code", state()),
                    ErrorCode.OAUTH_PROVIDER_UNAVAILABLE);
        }

        @Test
        void unconfiguredClientIsUnavailableWithoutCallingProvider() {
            var empty = new OAuthProperties.Provider("", "", url("/token"), url("/me"));
            OAuthClient client = create(properties(empty));
            assertError(
                    () -> client.fetchUser("code", state()), ErrorCode.OAUTH_PROVIDER_UNAVAILABLE);
            assertThat(requestBodies).isEmpty();
        }

        abstract OAuthClient create(OAuthProperties properties);
    }

    @Nested
    class Kakao extends CommonFailures {

        @Override
        OAuthClient create(OAuthProperties properties) {
            return new KakaoOAuthClient(properties);
        }

        @Override
        OAuthClient client() {
            return create(properties(provider(userInfoPath())));
        }

        @Override
        String userInfoPath() {
            return "/v2/user/me";
        }

        @Test
        void exchangesCodeAndReadsVerifiedEmail() {
            tokenOk();
            replies.put(
                    "/v2/user/me",
                    Reply.ok(
                            """
                            {"id": 4242, "kakao_account": {"email": "Rumi@Kakao.com",
                             "is_email_valid": true, "is_email_verified": true,
                             "profile": {"nickname": "루미"}}}
                            """));

            OAuthUserInfo user = client().fetchUser("the-code", null);

            assertThat(user).isEqualTo(new OAuthUserInfo("4242", "Rumi@Kakao.com", true, "루미"));
            assertThat(form("/token"))
                    .containsEntry("grant_type", "authorization_code")
                    .containsEntry("client_id", "client-id")
                    .containsEntry("client_secret", "secret")
                    .containsEntry("redirect_uri", "http://localhost:5173/oauth/callback/kakao")
                    .containsEntry("code", "the-code");
            assertThat(authHeaders.get("/v2/user/me")).isEqualTo("Bearer provider-access");
        }

        @Test
        void unverifiedOrMissingEmail() {
            tokenOk();
            replies.put(
                    "/v2/user/me",
                    Reply.ok(
                            "{\"id\":1,\"kakao_account\":{\"email\":\"a@b.c\",\"is_email_valid\":true,\"is_email_verified\":false}}"));
            assertThat(client().fetchUser("c", null))
                    .isEqualTo(new OAuthUserInfo("1", "a@b.c", false, null));

            replies.put("/v2/user/me", Reply.ok("{\"id\":1,\"kakao_account\":{}}"));
            assertThat(client().fetchUser("c", null))
                    .isEqualTo(new OAuthUserInfo("1", null, false, null));
        }

        @Test
        void userInfo4xxIsCodeInvalidAnd5xxIsUnavailable() {
            tokenOk();
            replies.put("/v2/user/me", Reply.status(401));
            assertError(() -> client().fetchUser("c", null), ErrorCode.OAUTH_CODE_INVALID);
            replies.put("/v2/user/me", Reply.status(500));
            assertError(() -> client().fetchUser("c", null), ErrorCode.OAUTH_PROVIDER_UNAVAILABLE);
        }
    }

    @Nested
    class Google extends CommonFailures {

        @Override
        OAuthClient create(OAuthProperties properties) {
            return new GoogleOAuthClient(properties);
        }

        @Override
        OAuthClient client() {
            return create(properties(provider(null)));
        }

        @Override
        String userInfoPath() {
            return null;
        }

        private String idToken(String claimsJson) {
            Function<String, String> b64 =
                    s ->
                            Base64.getUrlEncoder()
                                    .withoutPadding()
                                    .encodeToString(s.getBytes(StandardCharsets.UTF_8));
            return b64.apply("{\"alg\":\"RS256\"}") + "." + b64.apply(claimsJson) + ".sig";
        }

        private void tokenWithClaims(String claimsJson) {
            replies.put("/token", Reply.ok("{\"id_token\":\"" + idToken(claimsJson) + "\"}"));
        }

        @Test
        void readsClaimsFromIdToken() {
            tokenWithClaims(
                    """
                    {"iss":"https://accounts.google.com","aud":"client-id","sub":"1097",
                     "email":"rumi@gmail.com","email_verified":true,"name":"Rumi"}
                    """);

            OAuthUserInfo user = client().fetchUser("the-code", null);

            assertThat(user).isEqualTo(new OAuthUserInfo("1097", "rumi@gmail.com", true, "Rumi"));
            assertThat(form("/token"))
                    .containsEntry("redirect_uri", "http://localhost:5173/oauth/callback/google")
                    .containsEntry("client_secret", "secret")
                    .containsEntry("code", "the-code");
        }

        @Test
        void unverifiedEmailAndNoName() {
            tokenWithClaims(
                    "{\"iss\":\"accounts.google.com\",\"aud\":\"client-id\",\"sub\":\"7\",\"email\":\"x@y.z\",\"email_verified\":false}");
            assertThat(client().fetchUser("c", null))
                    .isEqualTo(new OAuthUserInfo("7", "x@y.z", false, null));
        }

        @Test
        void foreignAudienceOrBrokenTokenIsUnavailable() {
            tokenWithClaims("{\"iss\":\"accounts.google.com\",\"aud\":\"other\",\"sub\":\"7\"}");
            assertError(() -> client().fetchUser("c", null), ErrorCode.OAUTH_PROVIDER_UNAVAILABLE);

            replies.put("/token", Reply.ok("{\"id_token\":\"not-a-jwt\"}"));
            assertError(() -> client().fetchUser("c", null), ErrorCode.OAUTH_PROVIDER_UNAVAILABLE);
        }
    }

    @Nested
    class Naver extends CommonFailures {

        @Override
        OAuthClient create(OAuthProperties properties) {
            return new NaverOAuthClient(properties);
        }

        @Override
        OAuthClient client() {
            return create(properties(provider(userInfoPath())));
        }

        @Override
        String userInfoPath() {
            return "/v1/nid/me";
        }

        @Test
        void sendsStateAndIgnoresNickname() {
            tokenOk();
            replies.put(
                    "/v1/nid/me",
                    Reply.ok(
                            "{\"resultcode\":\"00\",\"message\":\"success\",\"response\":{\"id\":\"nv-1\",\"email\":\"rumi@naver.com\",\"nickname\":\"루미\"}}"));

            OAuthUserInfo user = client().fetchUser("the-code", "state-1");

            assertThat(user).isEqualTo(new OAuthUserInfo("nv-1", "rumi@naver.com", true, null));
            assertThat(form("/token"))
                    .containsEntry("state", "state-1")
                    .containsEntry("code", "the-code")
                    .containsEntry("client_secret", "secret");
            assertThat(authHeaders.get("/v1/nid/me")).isEqualTo("Bearer provider-access");
        }

        @Test
        void errorBodyWith200IsCodeInvalid() {
            replies.put(
                    "/token",
                    Reply.ok(
                            "{\"error\":\"invalid_request\",\"error_description\":\"no valid data in session\"}"));
            assertError(() -> client().fetchUser("c", "s"), ErrorCode.OAUTH_CODE_INVALID);
        }

        @Test
        void invalidClientWith200IsUnavailable() {
            replies.put(
                    "/token",
                    Reply.ok(
                            "{\"error\":\"invalid_client\",\"error_description\":\"client authentication failed\"}"));
            assertError(() -> client().fetchUser("c", "s"), ErrorCode.OAUTH_PROVIDER_UNAVAILABLE);
        }

        @Test
        void missingStateIsValidationErrorWithoutCallingProvider() {
            assertError(() -> client().fetchUser("c", null), ErrorCode.VALIDATION_ERROR);
            assertThat(requestBodies).isEmpty();
        }

        @Test
        void userInfo5xxIsUnavailable() {
            tokenOk();
            replies.put("/v1/nid/me", Reply.status(503));
            assertError(() -> client().fetchUser("c", "s"), ErrorCode.OAUTH_PROVIDER_UNAVAILABLE);
        }
    }
}
