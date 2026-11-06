package com.ssafy.loom.auth.refresh;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.security.SecureRandom;
import java.time.Clock;
import java.util.Base64;
import java.util.HexFormat;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.stereotype.Component;

/**
 * refresh token 저장소 (DECISIONS #87, docs/api/auth-session.md). 원문은 쿠키로만 주고 Redis 에는 SHA-256 키만 둔다.
 * 만료는 TTL 로 자동 삭제.
 *
 * <ul>
 *   <li>{@code refresh:{sha256}} → Hash userId · familyId · remember(로그인 유지) · rotatedAt(회전 시각 ms,
 *       없으면 미사용)
 *   <li>{@code refresh-family:{familyId}} → userId. 이 키가 있어야 family 가 살아 있다. 폐기 = 삭제
 *   <li>{@code user-families:{userId}} → Set familyId. 비밀번호 변경 · 재설정 때 전부 폐기
 * </ul>
 */
@Component
public class RefreshTokenStore {

    static final String TOKEN_PREFIX = "refresh:";
    static final String FAMILY_PREFIX = "refresh-family:";
    static final String USER_PREFIX = "user-families:";

    private static final int TOKEN_BYTES = 32;

    private final StringRedisTemplate redis;
    private final RefreshProperties properties;
    private final Clock clock;
    private final SecureRandom random = new SecureRandom();

    public RefreshTokenStore(StringRedisTemplate redis, RefreshProperties properties, Clock clock) {
        this.redis = redis;
        this.properties = properties;
        this.clock = clock;
    }

    /** 재발급 결과. 실패는 쿠키를 지울지(무효 · 탈취)와 그대로 둘지(동시 요청 경합)로 나뉜다. */
    public sealed interface Rotation {
        /**
         * @param remember 로그인 유지 선택. 새 쿠키도 같은 수명으로 준다 (#90)
         */
        record Rotated(Integer userId, String token, boolean remember) implements Rotation {}

        /**
         * @param clearCookie false 면 같은 브라우저의 다른 요청이 이미 새 쿠키를 받았을 수 있으니 쿠키를 건드리지 않는다
         */
        record Rejected(boolean clearCookie) implements Rotation {}
    }

    /** 로그인 1회 = 새 family. AUTH-04 · AUTH-08(LOGIN) · AUTH-09 성공 때. */
    public String issue(Integer userId, boolean remember) {
        String familyId = UUID.randomUUID().toString();
        redis.opsForSet().add(USER_PREFIX + userId, familyId);
        redis.opsForValue()
                .set(FAMILY_PREFIX + familyId, String.valueOf(userId), properties.validity());
        return saveToken(userId, familyId, remember);
    }

    /** 로그인 유지를 선택한 발급. */
    public String issue(Integer userId) {
        return issue(userId, true);
    }

    /**
     * AUTH-06. 회전 판정은 {@code HSETNX rotatedAt} 한 번으로 원자적이다 — 동시 요청 중 하나만 새 토큰을 받는다. 이미 회전된 토큰이 유예
     * 시간 안에 오면 경합, 지나서 오면 탈취로 보고 family 를 폐기한다.
     */
    public Rotation rotate(String token) {
        String key = TOKEN_PREFIX + sha256(token);
        Map<Object, Object> entry = redis.opsForHash().entries(key);
        if (entry.isEmpty()) return new Rotation.Rejected(true);
        Integer userId = Integer.valueOf((String) entry.get("userId"));
        String familyId = (String) entry.get("familyId");
        if (!Boolean.TRUE.equals(redis.hasKey(FAMILY_PREFIX + familyId))) {
            return new Rotation.Rejected(true);
        }

        long now = clock.millis();
        boolean first =
                Boolean.TRUE.equals(
                        redis.opsForHash().putIfAbsent(key, "rotatedAt", String.valueOf(now)));
        if (!first) {
            long rotatedAt = Long.parseLong((String) redis.opsForHash().get(key, "rotatedAt"));
            if (now - rotatedAt <= properties.reuseGrace().toMillis()) {
                return new Rotation.Rejected(false);
            }
            redis.delete(FAMILY_PREFIX + familyId);
            return new Rotation.Rejected(true);
        }
        // 쓸 때마다 14일 연장 (슬라이딩). SET XX 라서 위 확인 뒤에 폐기된 family 는 되살아나지 않는다
        boolean alive =
                Boolean.TRUE.equals(
                        redis.opsForValue()
                                .setIfPresent(
                                        FAMILY_PREFIX + familyId,
                                        String.valueOf(userId),
                                        properties.validity()));
        if (!alive) return new Rotation.Rejected(true);
        // remember 가 없으면 이 필드 전에 발급한 14일 토큰이다
        boolean remember = !"false".equals(entry.get("remember"));
        return new Rotation.Rotated(userId, saveToken(userId, familyId, remember), remember);
    }

    /** 이 토큰의 family 폐기 (AUTH-07 · 탈퇴 회원 재발급). 없는 토큰이면 아무것도 하지 않는다. */
    public void revokeFamilyOf(String token) {
        Object familyId = redis.opsForHash().get(TOKEN_PREFIX + sha256(token), "familyId");
        if (familyId != null) redis.delete(FAMILY_PREFIX + familyId);
    }

    /** 그 사용자의 모든 기기 로그아웃 (AUTH-05 재설정 · USER-04 변경 뒤). */
    public void revokeAll(Integer userId) {
        Set<String> families = redis.opsForSet().members(USER_PREFIX + userId);
        if (families != null) {
            families.forEach(familyId -> redis.delete(FAMILY_PREFIX + familyId));
        }
        redis.delete(USER_PREFIX + userId);
    }

    private String saveToken(Integer userId, String familyId, boolean remember) {
        byte[] bytes = new byte[TOKEN_BYTES];
        random.nextBytes(bytes);
        String token = Base64.getUrlEncoder().withoutPadding().encodeToString(bytes);
        String key = TOKEN_PREFIX + sha256(token);
        redis.opsForHash()
                .putAll(
                        key,
                        Map.of(
                                "userId",
                                String.valueOf(userId),
                                "familyId",
                                familyId,
                                "remember",
                                String.valueOf(remember)));
        redis.expire(key, properties.validity());
        redis.expire(USER_PREFIX + userId, properties.validity());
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
