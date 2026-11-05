package com.ssafy.loom.auth.service;

import com.ssafy.loom.global.type.Enums.AuthProvider;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.security.SecureRandom;
import java.time.Duration;
import java.util.Base64;
import java.util.HexFormat;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.stereotype.Component;
import tools.jackson.databind.json.JsonMapper;

/**
 * 소셜 첫 가입 번호표 signupToken (#85, docs/api/auth-social.md). 원문은 응답으로만 주고 Redis 에는 SHA-256 키만 둔다.
 *
 * <ul>
 *   <li>{@code oauth-signup:{sha256}} → {@link SignupClaim} JSON, TTL 10분
 *   <li>{@code oauth-signup-active:{provider}:{providerUserId}} → 그 계정의 마지막 sha256. 새로 발급하면 앞 번호표를
 *       지운다
 * </ul>
 */
@Component
public class OAuthSignupTokenStore {

    static final Duration TTL = Duration.ofMinutes(10);
    static final String TOKEN_PREFIX = "oauth-signup:";
    static final String ACTIVE_PREFIX = "oauth-signup-active:";

    private static final int TOKEN_BYTES = 32;

    private final StringRedisTemplate redis;
    private final JsonMapper json = JsonMapper.builder().build();
    private final SecureRandom random = new SecureRandom();

    public OAuthSignupTokenStore(StringRedisTemplate redis) {
        this.redis = redis;
    }

    /** 제공자 인증을 마친 사람의 가입용 정보. AUTH-09 가 이 값으로 회원을 만든다. */
    public record SignupClaim(
            AuthProvider provider, String providerUserId, String email, String suggestedUsername) {}

    /** 번호표를 만들고 원문을 돌려준다. 같은 제공자 계정에 아직 안 쓴 번호표가 있으면 그것은 무효가 된다. */
    public String issue(SignupClaim claim) {
        byte[] bytes = new byte[TOKEN_BYTES];
        random.nextBytes(bytes);
        String token = Base64.getUrlEncoder().withoutPadding().encodeToString(bytes);
        String hash = sha256(token);

        String activeKey = ACTIVE_PREFIX + claim.provider() + ":" + claim.providerUserId();
        String previous = redis.opsForValue().getAndSet(activeKey, hash);
        redis.expire(activeKey, TTL);
        if (previous != null) {
            redis.delete(TOKEN_PREFIX + previous);
        }
        redis.opsForValue().set(TOKEN_PREFIX + hash, json.writeValueAsString(claim), TTL);
        return token;
    }

    static String sha256(String raw) {
        try {
            byte[] digest =
                    MessageDigest.getInstance("SHA-256")
                            .digest(raw.getBytes(StandardCharsets.UTF_8));
            return HexFormat.of().formatHex(digest);
        } catch (NoSuchAlgorithmException e) {
            throw new IllegalStateException(e);
        }
    }
}
