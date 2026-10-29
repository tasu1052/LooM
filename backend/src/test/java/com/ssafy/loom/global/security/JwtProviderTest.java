package com.ssafy.loom.global.security;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.time.ZoneOffset;
import org.junit.jupiter.api.Test;

class JwtProviderTest {

    private static final String SECRET = "test-only-jwt-secret-not-for-real-use-0123456789";
    private static final Instant NOW = Instant.parse("2026-10-29T00:00:00Z");

    private static JwtProvider providerAt(Instant now, String secret) {
        return new JwtProvider(
                new JwtProperties(secret, Duration.ofMinutes(30)),
                Clock.fixed(now, ZoneOffset.UTC));
    }

    @Test
    void 발급한_토큰에서_userId와_role을_꺼낸다() {
        JwtProvider provider = providerAt(NOW, SECRET);

        JwtProvider.IssuedToken token = provider.issue(7, "USER");

        assertThat(token.expiresIn()).isEqualTo(1800);
        assertThat(provider.parse(token.value())).contains(new AuthUser(7, "USER"));
    }

    @Test
    void 만료된_토큰은_거부한다() {
        String token = providerAt(NOW, SECRET).issue(7, "USER").value();

        JwtProvider later = providerAt(NOW.plus(Duration.ofMinutes(30)).plusSeconds(1), SECRET);

        assertThat(later.parse(token)).isEmpty();
    }

    @Test
    void 다른_키로_서명된_토큰은_거부한다() {
        String forged =
                providerAt(NOW, "another-secret-that-is-long-enough-0123456789")
                        .issue(7, "ADMIN")
                        .value();

        assertThat(providerAt(NOW, SECRET).parse(forged)).isEmpty();
    }

    @Test
    void 내용을_고친_토큰과_형식이_틀린_문자열은_거부한다() {
        JwtProvider provider = providerAt(NOW, SECRET);
        String[] parts = provider.issue(7, "USER").value().split("\\.");
        String tampered = parts[0] + "." + parts[1] + "x." + parts[2];

        assertThat(provider.parse(tampered)).isEmpty();
        assertThat(provider.parse("not-a-jwt")).isEmpty();
    }

    @Test
    void 서명_키가_32바이트보다_짧으면_기동하지_않는다() {
        assertThatThrownBy(() -> providerAt(NOW, "too-short"))
                .isInstanceOf(IllegalStateException.class)
                .hasMessageContaining("JWT_SECRET");
        assertThatThrownBy(() -> providerAt(NOW, null)).isInstanceOf(IllegalStateException.class);
    }
}
