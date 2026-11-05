package com.ssafy.loom.auth.refresh;

import java.time.Duration;
import org.springframework.boot.context.properties.ConfigurationProperties;

/**
 * application.properties 의 {@code loom.auth.refresh.*} (DECISIONS #87, docs/api/auth-session.md).
 *
 * @param validity refresh 수명. 재발급할 때마다 지금부터 다시 센다 (슬라이딩, 14일)
 * @param reuseGrace 회전된 토큰이 다시 와도 동시 요청으로 보고 봐주는 시간 (10초). 지나면 탈취로 보고 family 를 폐기한다
 * @param cookieSecure 쿠키 Secure. 운영(https)은 true, 로컬 http 개발은 false
 */
@ConfigurationProperties(prefix = "loom.auth.refresh")
public record RefreshProperties(Duration validity, Duration reuseGrace, boolean cookieSecure) {}
