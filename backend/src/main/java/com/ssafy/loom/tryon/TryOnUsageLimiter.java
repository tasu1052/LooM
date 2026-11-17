package com.ssafy.loom.tryon;

import java.time.Clock;
import java.time.Duration;
import java.time.LocalDate;
import java.time.ZoneId;
import java.time.format.DateTimeFormatter;
import java.util.List;
import java.util.concurrent.atomic.AtomicInteger;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.data.redis.core.script.DefaultRedisScript;
import org.springframework.stereotype.Component;

/**
 * 착장 세션 사용량 상한 (S15P31A104-130). Decart 과금을 막는 게 목적이라 Redis 가 안 되면 예외를 그대로 던져 착장을 막는다.
 *
 * <ul>
 *   <li>{@code tryon:active:{userId}} → 세션 id. 사용자별 동시 1세션. 서버가 죽어도 TTL 로 풀린다
 *   <li>{@code tryon:daily:{userId}:{yyyyMMdd}} → 오늘(KST) Decart 토큰을 받은 횟수. 상한이 0 이하면 세기만 하고 막지 않는다
 *   <li>서비스 전체 동시 세션 수는 메모리 카운터. BE 가 한 대라서 충분하고, 인스턴스가 늘면 Redis 로 옮긴다
 * </ul>
 */
@Component
public class TryOnUsageLimiter {

    static final String ACTIVE_PREFIX = "tryon:active:";
    static final String DAILY_PREFIX = "tryon:daily:";

    /** 세션 60초(#80 · S15P31A104-187) + 인증 대기 · 종료 여유. 정상 종료 때는 바로 지운다 */
    static final Duration ACTIVE_TTL = Duration.ofSeconds(70);

    private static final Duration DAILY_TTL = Duration.ofDays(2);
    private static final ZoneId KST = ZoneId.of("Asia/Seoul");
    private static final DateTimeFormatter DAY = DateTimeFormatter.BASIC_ISO_DATE;

    /** 내 세션 키일 때만 지운다. TTL 이 지나 다른 세션이 잡은 키를 지우지 않도록 */
    private static final DefaultRedisScript<Long> RELEASE =
            new DefaultRedisScript<>(
                    "if redis.call('get', KEYS[1]) == ARGV[1] then return redis.call('del', KEYS[1])"
                            + " else return 0 end",
                    Long.class);

    public enum Admission {
        OK,
        ALREADY_ACTIVE,
        DAILY_LIMIT,
        BUSY
    }

    private final StringRedisTemplate redis;
    private final Clock clock;
    private final int dailyLimit;
    private final int maxConcurrent;
    private final AtomicInteger active = new AtomicInteger();

    public TryOnUsageLimiter(
            StringRedisTemplate redis,
            Clock clock,
            @Value("${loom.tryon.daily-limit-per-user:0}") int dailyLimit,
            @Value("${loom.tryon.max-concurrent:5}") int maxConcurrent) {
        this.redis = redis;
        this.clock = clock;
        this.dailyLimit = dailyLimit;
        this.maxConcurrent = maxConcurrent;
    }

    /** 세션 시작 가능 여부. OK 면 사용자 잠금과 전체 자리를 잡은 상태라 반드시 {@link #release} 로 돌려준다. 거절이면 아무것도 잡지 않는다. */
    public Admission admit(Integer userId, String sessionId) {
        String activeKey = ACTIVE_PREFIX + userId;
        if (!Boolean.TRUE.equals(
                redis.opsForValue().setIfAbsent(activeKey, sessionId, ACTIVE_TTL))) {
            return Admission.ALREADY_ACTIVE;
        }
        try {
            String used = dailyLimit > 0 ? redis.opsForValue().get(dailyKey(userId)) : null;
            if (used != null && Integer.parseInt(used) >= dailyLimit) {
                releaseLock(activeKey, sessionId);
                return Admission.DAILY_LIMIT;
            }
            if (active.getAndUpdate(n -> n < maxConcurrent ? n + 1 : n) >= maxConcurrent) {
                releaseLock(activeKey, sessionId);
                return Admission.BUSY;
            }
            return Admission.OK;
        } catch (RuntimeException e) {
            releaseLock(activeKey, sessionId);
            throw e;
        }
    }

    /** Decart 토큰 발급에 성공했을 때만 하루 횟수를 올린다. 발급 실패 · 인증 실패는 세지 않는다 */
    public void countIssued(Integer userId) {
        String key = dailyKey(userId);
        Long count = redis.opsForValue().increment(key);
        if (count != null && count == 1) redis.expire(key, DAILY_TTL);
    }

    /** admit 이 OK 였던 세션이 끝날 때 한 번. Redis 가 안 돼도 잠금은 TTL 로 풀리니 예외를 삼킨다 */
    public void release(Integer userId, String sessionId) {
        active.updateAndGet(n -> Math.max(0, n - 1));
        try {
            releaseLock(ACTIVE_PREFIX + userId, sessionId);
        } catch (RuntimeException ignored) {
        }
    }

    private void releaseLock(String key, String sessionId) {
        redis.execute(RELEASE, List.of(key), sessionId);
    }

    String dailyKey(Integer userId) {
        return DAILY_PREFIX + userId + ":" + LocalDate.now(clock.withZone(KST)).format(DAY);
    }
}
