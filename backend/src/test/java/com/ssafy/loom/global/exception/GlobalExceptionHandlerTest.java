package com.ssafy.loom.global.exception;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.ssafy.loom.global.response.ApiResponse;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RestController;

class GlobalExceptionHandlerTest {

    private MockMvc mockMvc;

    @BeforeEach
    void setUp() {
        mockMvc =
                MockMvcBuilders.standaloneSetup(new SampleController())
                        .setControllerAdvice(new GlobalExceptionHandler())
                        .build();
    }

    @Test
    void 성공_응답은_data로_감싼다() throws Exception {
        mockMvc.perform(get("/sample/ok"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.name").value("loom"))
                .andExpect(jsonPath("$.error").doesNotExist())
                .andExpect(jsonPath("$.requestId").doesNotExist());
    }

    @Test
    void BusinessException은_ErrorCode의_상태와_코드로_변환된다() throws Exception {
        mockMvc.perform(get("/sample/not-found"))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.error.code").value("RESOURCE_NOT_FOUND"))
                .andExpect(jsonPath("$.error.message").value("요청한 리소스를 찾을 수 없습니다."))
                .andExpect(jsonPath("$.error.fields").doesNotExist())
                .andExpect(jsonPath("$.requestId").isNotEmpty())
                .andExpect(jsonPath("$.data").doesNotExist());
    }

    @Test
    void 검증_실패는_VALIDATION_ERROR와_필드_사유를_내려준다() throws Exception {
        mockMvc.perform(
                        post("/sample/validate")
                                .contentType(MediaType.APPLICATION_JSON)
                                .content("{\"email\":\"not-an-email\"}"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.error.code").value("VALIDATION_ERROR"))
                .andExpect(jsonPath("$.error.fields[0].field").value("email"))
                .andExpect(jsonPath("$.error.fields[0].reason").value("이메일 형식 오류"))
                .andExpect(jsonPath("$.requestId").isNotEmpty());
    }

    @RestController
    static class SampleController {

        @GetMapping("/sample/ok")
        ResponseEntity<ApiResponse<SampleResponse>> ok() {
            return ResponseEntity.ok(ApiResponse.success(new SampleResponse("loom")));
        }

        @GetMapping("/sample/not-found")
        ResponseEntity<ApiResponse<Void>> notFound() {
            throw new BusinessException(ErrorCode.RESOURCE_NOT_FOUND);
        }

        @PostMapping("/sample/validate")
        ResponseEntity<ApiResponse<Void>> validate(@Valid @RequestBody SampleRequest request) {
            return ResponseEntity.noContent().build();
        }
    }

    record SampleResponse(String name) {}

    record SampleRequest(@NotBlank @Email(message = "이메일 형식 오류") String email) {}
}
