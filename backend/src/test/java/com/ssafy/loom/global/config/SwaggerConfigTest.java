package com.ssafy.loom.global.config;

import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.hasItem;
import static org.hamcrest.Matchers.not;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.util.Properties;
import org.junit.jupiter.api.Nested;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.core.io.ClassPathResource;
import org.springframework.core.io.support.PropertiesLoaderUtils;
import org.springframework.test.context.TestPropertySource;
import org.springframework.test.web.servlet.MockMvc;

class SwaggerConfigTest {

    @Nested
    @SpringBootTest
    @AutoConfigureMockMvc
    class 개발_환경 {

        @Autowired MockMvc mockMvc;

        @Test
        void 로그인_없이_API_문서와_화면이_열린다() throws Exception {
            mockMvc.perform(get("/v3/api-docs"))
                    .andExpect(status().isOk())
                    .andExpect(jsonPath("$.paths['/api/auth/email-verifications'].post").exists())
                    .andExpect(
                            jsonPath("$.components.securitySchemes.bearerAuth.scheme")
                                    .value("bearer"));
            mockMvc.perform(get("/swagger-ui/index.html")).andExpect(status().isOk());
            mockMvc.perform(get("/swagger-ui.html")).andExpect(status().is3xxRedirection());
        }

        @Test
        void CurrentUser_userId_는_요청_파라미터로_보이지_않는다() throws Exception {
            mockMvc.perform(get("/v3/api-docs"))
                    .andExpect(
                            jsonPath("$.paths['/api/closet'].get.parameters[*].name")
                                    .value(not(hasItem("userId"))))
                    .andExpect(
                            jsonPath("$.paths['/api/closet'].get.parameters[*].name")
                                    .value(hasItem("type")));
        }
    }

    @Nested
    @SpringBootTest
    @AutoConfigureMockMvc
    // prod 파일 전체를 읽으면 다른 설정(환경변수 참조 등) 때문에 깨질 수 있어 끄는 값만 넣는다
    @TestPropertySource(
            properties = {"springdoc.api-docs.enabled=false", "springdoc.swagger-ui.enabled=false"})
    class 비활성_설정 {

        @Autowired MockMvc mockMvc;

        @Test
        void API_문서와_화면이_열리지_않는다() throws Exception {
            mockMvc.perform(get("/v3/api-docs")).andExpect(status().isNotFound());
            mockMvc.perform(get("/swagger-ui/index.html")).andExpect(status().isNotFound());
        }
    }

    /** 위 비활성 값이 실제 운영 설정 파일에 들어 있는지. Spring 을 띄우지 않으므로 Docker 없이 돈다. */
    @Test
    void 운영_설정_파일은_API_문서와_화면을_끈다() throws Exception {
        Properties prod =
                PropertiesLoaderUtils.loadProperties(
                        new ClassPathResource("application-prod.properties"));

        assertThat(prod.getProperty("springdoc.api-docs.enabled")).isEqualTo("false");
        assertThat(prod.getProperty("springdoc.swagger-ui.enabled")).isEqualTo("false");
    }
}
