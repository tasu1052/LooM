package com.ssafy.loom.global.config;

import static org.hamcrest.Matchers.hasItem;
import static org.hamcrest.Matchers.not;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import org.junit.jupiter.api.Nested;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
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
    // 실제 운영 설정 파일의 값으로 꺼지는지 확인한다
    @TestPropertySource(locations = "classpath:application-prod.properties")
    class 운영_환경 {

        @Autowired MockMvc mockMvc;

        @Test
        void API_문서와_화면이_열리지_않는다() throws Exception {
            mockMvc.perform(get("/v3/api-docs")).andExpect(status().isNotFound());
            mockMvc.perform(get("/swagger-ui/index.html")).andExpect(status().isNotFound());
        }
    }
}
