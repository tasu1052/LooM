package com.ssafy.loom.tryon;

import static org.assertj.core.api.Assertions.assertThat;

import com.ssafy.loom.tryon.TryOnUsageLimiter.Admission;
import java.time.Clock;
import java.time.Instant;
import java.time.ZoneOffset;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.data.redis.core.StringRedisTemplate;

/** 착장 사용량 상한을 테스트 Redis 에서 확인한다 (S15P31A104-130). */
@SpringBootTest
class TryOnUsageLimiterTest {

    private static final Integer USER = 913_001;
    private static final Integer OTHER = 913_002;

    /** 2026-11-09 23:59 KST */
    private static final Instant BEFORE_MIDNIGHT_KST = Instant.parse("2026-11-09T14:59:00Z");

    @Autowired StringRedisTemplate redis;

    @AfterEach
    void cleanUp() {
        for (Integer id : new Integer[] {USER, OTHER}) {
            redis.delete(TryOnUsageLimiter.ACTIVE_PREFIX + id);
            redis.delete(redis.keys(TryOnUsageLimiter.DAILY_PREFIX + id + ":*"));
        }
    }

    private TryOnUsageLimiter limiter(Instant now, int dailyLimit, int maxConcurrent) {
        return new TryOnUsageLimiter(
                redis, Clock.fixed(now, ZoneOffset.UTC), dailyLimit, maxConcurrent);
    }

    @Test
    void 같은_사용자는_동시에_한_세션만_끝나면_다시_가능() {
        var limiter = limiter(BEFORE_MIDNIGHT_KST, 10, 5);

        assertThat(limiter.admit(USER, "a")).isEqualTo(Admission.OK);
        assertThat(limiter.admit(USER, "b")).isEqualTo(Admission.ALREADY_ACTIVE);
        assertThat(redis.getExpire(TryOnUsageLimiter.ACTIVE_PREFIX + USER)).isBetween(1L, 130L);

        limiter.release(USER, "a");
        assertThat(limiter.admit(USER, "b")).isEqualTo(Admission.OK);
    }

    @Test
    void 다른_세션의_잠금은_지우지_않는다() {
        var limiter = limiter(BEFORE_MIDNIGHT_KST, 10, 5);
        limiter.admit(USER, "a");
        // a 의 잠금이 TTL 로 풀리고 b 가 잡은 뒤 a 가 늦게 닫히는 경우
        redis.opsForValue().set(TryOnUsageLimiter.ACTIVE_PREFIX + USER, "b");

        limiter.release(USER, "a");

        assertThat(redis.opsForValue().get(TryOnUsageLimiter.ACTIVE_PREFIX + USER)).isEqualTo("b");
    }

    @Test
    void 하루_상한에_닿으면_거절하고_KST_날짜가_바뀌면_다시_가능() {
        var today = limiter(BEFORE_MIDNIGHT_KST, 2, 5);
        today.countIssued(USER);
        today.countIssued(USER);

        assertThat(today.admit(USER, "a")).isEqualTo(Admission.DAILY_LIMIT);
        // 거절은 잠금을 남기지 않는다
        assertThat(redis.hasKey(TryOnUsageLimiter.ACTIVE_PREFIX + USER)).isFalse();
        assertThat(redis.getExpire(today.dailyKey(USER))).isGreaterThan(86_400L);

        var tomorrow = limiter(BEFORE_MIDNIGHT_KST.plusSeconds(120), 2, 5);
        assertThat(tomorrow.admit(USER, "a")).isEqualTo(Admission.OK);
    }

    @Test
    void 횟수는_발급을_센_만큼만_늘어난다() {
        var limiter = limiter(BEFORE_MIDNIGHT_KST, 2, 5);
        limiter.admit(USER, "a");
        limiter.release(USER, "a");

        assertThat(redis.opsForValue().get(limiter.dailyKey(USER))).isNull();
    }

    @Test
    void 전체_동시_상한이면_거절하고_자리가_나면_다시_가능() {
        var limiter = limiter(BEFORE_MIDNIGHT_KST, 10, 1);
        assertThat(limiter.admit(USER, "a")).isEqualTo(Admission.OK);

        assertThat(limiter.admit(OTHER, "b")).isEqualTo(Admission.BUSY);
        assertThat(redis.hasKey(TryOnUsageLimiter.ACTIVE_PREFIX + OTHER)).isFalse();

        limiter.release(USER, "a");
        assertThat(limiter.admit(OTHER, "b")).isEqualTo(Admission.OK);
    }

    @Test
    void 하루_상한이_0이면_횟수와_상관없이_허용하고_횟수는_센다() {
        var limiter = limiter(BEFORE_MIDNIGHT_KST, 0, 5);
        for (int i = 0; i < 3; i++) limiter.countIssued(USER);

        assertThat(limiter.admit(USER, "a")).isEqualTo(Admission.OK);
        assertThat(redis.opsForValue().get(limiter.dailyKey(USER))).isEqualTo("3");
    }
}
