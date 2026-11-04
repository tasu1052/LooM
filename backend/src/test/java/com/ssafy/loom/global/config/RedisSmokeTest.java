package com.ssafy.loom.global.config;

import static org.assertj.core.api.Assertions.assertThat;

import java.time.Duration;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.data.redis.core.StringRedisTemplate;

/** compose.yaml 의 테스트용 Redis(6380)에 실제로 붙어 SET · GET · TTL 이 동작하는지 확인한다 (S15P31A104-101). */
@SpringBootTest
class RedisSmokeTest {

    @Autowired private StringRedisTemplate redis;

    @Test
    void 테스트_Redis_에_TTL_과_함께_저장하고_다시_읽는다() {
        String key = "smoke:" + UUID.randomUUID();

        redis.opsForValue().set(key, "ok", Duration.ofSeconds(30));

        assertThat(redis.opsForValue().get(key)).isEqualTo("ok");
        assertThat(redis.getExpire(key)).isBetween(1L, 30L);
        redis.delete(key);
    }
}
