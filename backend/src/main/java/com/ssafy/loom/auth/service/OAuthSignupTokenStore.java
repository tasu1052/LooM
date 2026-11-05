package com.ssafy.loom.auth.service;

import com.ssafy.loom.global.type.Enums.AuthProvider;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.security.SecureRandom;
import java.time.Duration;
import java.util.Base64;
import java.util.HexFormat;
import java.util.Optional;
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

        // 새 번호표를 먼저 저장해야, 동시에 두 번 발급돼도 뒤에 온 쪽이 앞 번호표를 확실히 지운다
        redis.opsForValue().set(TOKEN_PREFIX + hash, json.writeValueAsString(claim), TTL);

        // SET ... GET EX 한 번으로 바꾸고 TTL 도 건다 (중간에 죽어도 TTL 없는 키가 남지 않는다)
        String activeKey = ACTIVE_PREFIX + claim.provider() + ":" + claim.providerUserId();
        String previous = redis.opsForValue().setGet(activeKey, hash, TTL);
        if (previous != null) {
            redis.delete(TOKEN_PREFIX + previous);
        }
        return token;
    }

    /** 번호표를 꺼내면서 지운다 (GETDEL, 1회용). 동시에 같은 번호표가 와도 하나만 값을 받는다. 없거나 만료 · 이미 썼으면 empty. */
    public Optional<SignupClaim> consume(String token) {
        String value = redis.opsForValue().getAndDelete(TOKEN_PREFIX + sha256(token));
        if (value == null) return Optional.empty();
        SignupClaim claim = json.readValue(value, SignupClaim.class);
        redis.delete(ACTIVE_PREFIX + claim.provider() + ":" + claim.providerUserId());
        return Optional.of(claim);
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
