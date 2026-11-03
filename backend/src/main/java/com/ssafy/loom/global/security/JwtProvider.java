package com.ssafy.loom.global.security;

import com.nimbusds.jose.jwk.source.ImmutableSecret;
import java.nio.charset.StandardCharsets;
import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.util.Optional;
import javax.crypto.SecretKey;
import javax.crypto.spec.SecretKeySpec;
import org.springframework.security.oauth2.jose.jws.MacAlgorithm;
import org.springframework.security.oauth2.jwt.JwsHeader;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.security.oauth2.jwt.JwtClaimsSet;
import org.springframework.security.oauth2.jwt.JwtEncoderParameters;
import org.springframework.security.oauth2.jwt.JwtException;
import org.springframework.security.oauth2.jwt.JwtTimestampValidator;
import org.springframework.security.oauth2.jwt.NimbusJwtDecoder;
import org.springframework.security.oauth2.jwt.NimbusJwtEncoder;
import org.springframework.stereotype.Component;

/**
 * accessToken(JWT HS256) 발급과 검증. 서버 비밀키로 서명하므로 서버만 만들 수 있고, 내용을 바꾸면 서명이 틀어진다.
 *
 * <p>토큰 내용: {@code sub}=userId, {@code role}, {@code iat} 발급 시각, {@code exp} 만료 시각.
 */
@Component
public class JwtProvider {

    private static final int MIN_SECRET_BYTES = 32; // HS256 은 256비트 이상 키가 필요하다
    private static final String ROLE_CLAIM = "role";

    private final NimbusJwtEncoder encoder;
    private final NimbusJwtDecoder decoder;
    private final Duration validity;
    private final Clock clock;

    public JwtProvider(JwtProperties properties, Clock clock) {
        byte[] secret = requireSecret(properties.secret());
        SecretKey key = new SecretKeySpec(secret, "HmacSHA256");
        this.encoder = new NimbusJwtEncoder(new ImmutableSecret<>(key));
        this.decoder = NimbusJwtDecoder.withSecretKey(key).macAlgorithm(MacAlgorithm.HS256).build();
        // 만료 판정에 여유 시간을 두지 않는다 (기본은 60초 봐준다)
        JwtTimestampValidator expiry = new JwtTimestampValidator(Duration.ZERO);
        expiry.setClock(clock);
        this.decoder.setJwtValidator(expiry);
        this.validity = properties.accessTokenValidity();
        this.clock = clock;
    }

    /** 로그인 성공 시 발급한다 (AUTH-04). */
    public IssuedToken issue(Integer userId, String role) {
        Instant now = clock.instant();
        JwtClaimsSet claims =
                JwtClaimsSet.builder()
                        .subject(String.valueOf(userId))
                        .claim(ROLE_CLAIM, role)
                        .issuedAt(now)
                        .expiresAt(now.plus(validity))
                        .build();
        JwsHeader header = JwsHeader.with(MacAlgorithm.HS256).build();
        String value = encoder.encode(JwtEncoderParameters.from(header, claims)).getTokenValue();
        return new IssuedToken(value, validity.toSeconds());
    }

    /** 서명 · 만료 · 형식이 맞으면 사용자, 하나라도 틀리면 empty. 이유는 구분하지 않는다 (모두 401). */
    public Optional<AuthUser> parse(String token) {
        try {
            Jwt jwt = decoder.decode(token);
            return Optional.of(
                    new AuthUser(
                            Integer.valueOf(jwt.getSubject()), jwt.getClaimAsString(ROLE_CLAIM)));
        } catch (JwtException | NumberFormatException e) {
            return Optional.empty();
        }
    }

    private static byte[] requireSecret(String secret) {
        byte[] bytes = secret == null ? new byte[0] : secret.getBytes(StandardCharsets.UTF_8);
        if (bytes.length < MIN_SECRET_BYTES) {
            throw new IllegalStateException(
                    "loom.jwt.secret(JWT_SECRET) 가 비었거나 32바이트보다 짧습니다. backend/.env.example 참고");
        }
        return bytes;
    }

    /**
     * @param expiresIn 초 단위 유효 시간 (응답의 expiresIn)
     */
    public record IssuedToken(String value, long expiresIn) {}
}
