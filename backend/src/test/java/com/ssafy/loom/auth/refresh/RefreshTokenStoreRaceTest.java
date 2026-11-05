package com.ssafy.loom.auth.refresh;

import static org.assertj.core.api.Assertions.assertThat;

import com.ssafy.loom.auth.refresh.RefreshTokenStore.Rotation;
import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.time.ZoneId;
import java.time.ZoneOffset;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.data.redis.core.StringRedisTemplate;

/** 재발급 도중 폐기가 끼어드는 경합을 테스트 Redis 에서 재현한다 (#87, MR !72 리뷰). */
@SpringBootTest
class RefreshTokenStoreRaceTest {

    private static final Integer USER_ID = 987_654;

    @Autowired StringRedisTemplate redis;

    private Runnable onClockRead = () -> {};

    /** rotate() 는 family 확인 직후 시각을 읽는다. 그 순간에 폐기를 끼워 넣는다. */
    private final Clock clock =
            new Clock() {
                @Override
                public long millis() {
                    onClockRead.run();
                    return instant().toEpochMilli();
                }

                @Override
                public Instant instant() {
                    return Instant.now();
                }

                @Override
                public ZoneId getZone() {
                    return ZoneOffset.UTC;
                }

                @Override
                public Clock withZone(ZoneId zone) {
                    return this;
                }
            };

    @Test
    void 재발급_도중_전체_폐기되면_거절하고_family_를_되살리지_않는다() {
        RefreshTokenStore store =
                new RefreshTokenStore(
                        redis,
                        new RefreshProperties(Duration.ofDays(14), Duration.ofSeconds(10), false),
                        clock);
        String token = store.issue(USER_ID);
        String tokenKey = RefreshTokenStore.TOKEN_PREFIX + RefreshTokenStore.sha256(token);
        Object familyId = redis.opsForHash().get(tokenKey, "familyId");
        onClockRead = () -> store.revokeAll(USER_ID);

        Rotation result = store.rotate(token);

        assertThat(result).isEqualTo(new Rotation.Rejected(true));
        assertThat(redis.hasKey(RefreshTokenStore.FAMILY_PREFIX + familyId)).isFalse();
        redis.delete(tokenKey);
    }
}
