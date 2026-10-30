package com.ssafy.loom.auth.service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import org.junit.jupiter.api.Test;

class VerificationHasherTest {

    private static final String SECRET = "test-only-verification-secret-not-for-real-use-0123";

    private final VerificationHasher hasher = new VerificationHasher(SECRET);

    @Test
    void 같은_값은_같은_해시_평문은_남지_않는다() {
        String hash = hasher.hash("123456");

        assertThat(hash).isEqualTo(hasher.hash("123456")).hasSize(64).doesNotContain("123456");
        assertThat(hasher.matches("123456", hash)).isTrue();
        assertThat(hasher.matches("123457", hash)).isFalse();
    }

    @Test
    void 비밀키가_다르면_해시도_다르다() {
        VerificationHasher other =
                new VerificationHasher("another-test-only-verification-secret-0123456789");

        assertThat(other.hash("123456")).isNotEqualTo(hasher.hash("123456"));
    }

    @Test
    void 비밀키가_없거나_32바이트보다_짧으면_기동_실패() {
        assertThatThrownBy(() -> new VerificationHasher(""))
                .isInstanceOf(IllegalStateException.class);
        assertThatThrownBy(() -> new VerificationHasher("short-secret"))
                .isInstanceOf(IllegalStateException.class);
    }
}
