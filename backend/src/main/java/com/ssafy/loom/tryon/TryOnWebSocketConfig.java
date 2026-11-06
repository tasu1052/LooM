package com.ssafy.loom.tryon;

import com.ssafy.loom.global.security.CorsProperties;
import java.util.List;
import org.springframework.context.annotation.Configuration;
import org.springframework.web.socket.config.annotation.EnableWebSocket;
import org.springframework.web.socket.config.annotation.WebSocketConfigurer;
import org.springframework.web.socket.config.annotation.WebSocketHandlerRegistry;

@Configuration
@EnableWebSocket
public class TryOnWebSocketConfig implements WebSocketConfigurer {
    private final TryOnSignalHandler handler;
    private final CorsProperties cors;

    public TryOnWebSocketConfig(TryOnSignalHandler handler, CorsProperties cors) {
        this.handler = handler;
        this.cors = cors;
    }

    @Override
    public void registerWebSocketHandlers(WebSocketHandlerRegistry registry) {
        List<String> configuredOrigins = cors.allowedOrigins();
        String[] allowedOrigins =
                configuredOrigins == null
                        ? new String[0]
                        : configuredOrigins.stream()
                                .filter(origin -> !origin.contains("*"))
                                .toArray(String[]::new);
        registry.addHandler(handler, "/api/try-on/signal").setAllowedOrigins(allowedOrigins);
    }
}
