package com.ssafy.loom.auth.service;

import java.nio.charset.StandardCharsets;
import java.security.InvalidKeyException;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.util.HexFormat;
import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

/**
 * 인증 코드 · verificationToken 의 HMAC-SHA256 (#71). 서버 비밀키가 있어야 같은 값을 만들 수 있으므로, DB 가 새도 6자리 코드를 전부
 * 대입해 되돌릴 수 없다.
 */
@Component
public class VerificationHasher {

    private static final String ALGORITHM = "HmacSHA256";
    private static final int MIN_SECRET_BYTES = 32;

    private final SecretKeySpec key;

    public VerificationHasher(@Value("${loom.verification.secret:}") String secret) {
        byte[] bytes = secret.getBytes(StandardCharsets.UTF_8);
        if (bytes.length < MIN_SECRET_BYTES) {
            throw new IllegalStateException(
                    "loom.verification.secret(VERIFICATION_SECRET) 가 비었거나 32바이트보다 짧습니다."
                            + " backend/.env.example 참고");
        }
        this.key = new SecretKeySpec(bytes, ALGORITHM);
    }

    /** 64자 hex. {@code email_verifications.secret_hash} 에 저장하는 값. */
    public String hash(String raw) {
        try {
            Mac mac = Mac.getInstance(ALGORITHM);
            mac.init(key);
            return HexFormat.of().formatHex(mac.doFinal(raw.getBytes(StandardCharsets.UTF_8)));
        } catch (NoSuchAlgorithmException | InvalidKeyException e) {
            throw new IllegalStateException(e);
        }
    }

    /** 상수 시간 비교. 몇 번째 글자에서 틀렸는지 응답 시간으로 새지 않는다. */
    public boolean matches(String raw, String storedHash) {
        return MessageDigest.isEqual(
                hash(raw).getBytes(StandardCharsets.UTF_8),
                storedHash.getBytes(StandardCharsets.UTF_8));
    }
}
