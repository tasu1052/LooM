package com.ssafy.loom.tryon;

import org.springframework.context.annotation.Configuration;
import org.springframework.web.socket.config.annotation.EnableWebSocket;
import org.springframework.web.socket.config.annotation.WebSocketConfigurer;
import org.springframework.web.socket.config.annotation.WebSocketHandlerRegistry;

@Configuration
@EnableWebSocket
public class TryOnWebSocketConfig implements WebSocketConfigurer {
    private final TryOnSignalHandler handler;

    public TryOnWebSocketConfig(TryOnSignalHandler handler) {
        this.handler = handler;
    }

    @Override
    public void registerWebSocketHandlers(WebSocketHandlerRegistry registry) {
        registry.addHandler(handler, "/api/try-on/signal");
    }
}
