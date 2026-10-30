package com.ssafy.loom.global.config;

import com.ssafy.loom.global.security.CurrentUser;
import io.swagger.v3.oas.models.Components;
import io.swagger.v3.oas.models.OpenAPI;
import io.swagger.v3.oas.models.info.Info;
import io.swagger.v3.oas.models.security.SecurityRequirement;
import io.swagger.v3.oas.models.security.SecurityScheme;
import org.springdoc.core.utils.SpringDocUtils;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

/**
 * Swagger UI ({@code /swagger-ui/index.html}) · OpenAPI ({@code /v3/api-docs}). 운영(prod)에서는
 * application-prod.properties 로 끈다.
 *
 * <p>[Authorize] 에 로그인으로 받은 accessToken 을 넣으면 보호 API 도 호출할 수 있다 ("Bearer " 없이 토큰만).
 */
@Configuration
public class SwaggerConfig {

    private static final String BEARER = "bearerAuth";

    static {
        // @CurrentUser userId 는 토큰에서 채워지므로 요청 파라미터로 보이지 않게 한다
        SpringDocUtils.getConfig().addAnnotationsToIgnore(CurrentUser.class);
    }

    @Bean
    OpenAPI loomOpenApi() {
        return new OpenAPI()
                .info(
                        new Info()
                                .title("Loom API")
                                .description("명세 정본은 docs/API.md · docs/api/*.md")
                                .version("v1"))
                .components(
                        new Components()
                                .addSecuritySchemes(
                                        BEARER,
                                        new SecurityScheme()
                                                .type(SecurityScheme.Type.HTTP)
                                                .scheme("bearer")
                                                .bearerFormat("JWT")))
                .addSecurityItem(new SecurityRequirement().addList(BEARER));
    }
}
