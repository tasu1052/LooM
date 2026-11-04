package com.ssafy.loom.color.client;

import com.ssafy.loom.global.exception.BusinessException;
import com.ssafy.loom.global.exception.ErrorCode;
import java.io.IOException;
import java.math.BigDecimal;
import java.time.Duration;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.io.ByteArrayResource;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.client.MultipartBodyBuilder;
import org.springframework.http.client.SimpleClientHttpRequestFactory;
import org.springframework.stereotype.Component;
import org.springframework.web.client.ResourceAccessException;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientException;
import org.springframework.web.client.RestClientResponseException;

/**
 * FastAPI {@code POST /color/diagnose} (docs/api/color.md "BE ↔ AI" 절, S15P31A104-102).
 *
 * <p>사진 문제(FACE_NOT_FOUND 등)는 200 + FAILED 로 오므로 {@link Result#failed} 로 돌려준다. AI 서버가 일시적으로 못 쓰는
 * 상태(503 · 연결 실패 · 타임아웃)는 {@code AI_SERVICE_UNAVAILABLE}, 그 밖의 응답(422 등)은 BE 버그로 보고 그대로 예외를 던진다. 사진
 * 바이트는 로그에 남기지 않는다 (#39).
 */
@Slf4j
@Component
public class AiColorDiagnoseClient implements PersonalColorDiagnoser {

    private static final Duration CONNECT_TIMEOUT = Duration.ofSeconds(2);

    private final RestClient restClient;

    /**
     * @param readTimeout 진단 1회는 CPU 에서 5~6초, AI 재기동 직후 첫 요청은 모델 로드로 11~17초. 진단은 비동기라 넉넉히 둔다
     */
    public AiColorDiagnoseClient(
            @Value("${loom.ai.base-url}") String baseUrl,
            @Value("${loom.ai.color-timeout:20s}") Duration readTimeout) {
        SimpleClientHttpRequestFactory factory = new SimpleClientHttpRequestFactory();
        factory.setConnectTimeout(CONNECT_TIMEOUT);
        factory.setReadTimeout(readTimeout);
        this.restClient = RestClient.builder().baseUrl(baseUrl).requestFactory(factory).build();
    }

    record Response(
            String status,
            String personalColor,
            BigDecimal confidence,
            String failureCode,
            String modelVersion) {}

    @Override
    public Result diagnose(byte[] image, String contentType) {
        MultipartBodyBuilder body = new MultipartBodyBuilder();
        body.part("image", new NamedByteArrayResource(image))
                .contentType(MediaType.parseMediaType(contentType));

        Response response;
        try {
            response =
                    restClient
                            .post()
                            .uri("/color/diagnose")
                            .contentType(MediaType.MULTIPART_FORM_DATA)
                            .body(body.build())
                            .retrieve()
                            .body(Response.class);
        } catch (RestClientResponseException e) {
            if (e.getStatusCode().isSameCodeAs(HttpStatus.SERVICE_UNAVAILABLE)) {
                log.warn("AI /color/diagnose 503: {}", e.getResponseBodyAsString());
                throw new BusinessException(ErrorCode.AI_SERVICE_UNAVAILABLE);
            }
            throw new IllegalStateException(
                    "AI /color/diagnose 예상하지 못한 응답 " + e.getStatusCode().value(), e);
        } catch (RestClientException e) {
            // 연결 실패는 ResourceAccessException, 응답을 기다리다 끊긴 읽기 타임아웃은 본문 추출 예외로 감싸져 온다
            if (e instanceof ResourceAccessException || causedByIo(e)) {
                log.warn("AI /color/diagnose 연결 실패 · 타임아웃: {}", e.getMessage());
                throw new BusinessException(ErrorCode.AI_SERVICE_UNAVAILABLE);
            }
            throw new IllegalStateException("AI /color/diagnose 응답을 읽지 못함", e);
        }
        return toResult(response);
    }

    private static boolean causedByIo(Throwable e) {
        for (Throwable cause = e.getCause(); cause != null; cause = cause.getCause()) {
            if (cause instanceof IOException) {
                return true;
            }
        }
        return false;
    }

    private static Result toResult(Response response) {
        if (response == null) {
            throw new IllegalStateException("AI /color/diagnose 응답 본문 없음");
        }
        if ("COMPLETED".equals(response.status())
                && response.personalColor() != null
                && response.confidence() != null) {
            return Result.completed(
                    response.personalColor(), response.confidence(), response.modelVersion());
        }
        if ("FAILED".equals(response.status()) && response.failureCode() != null) {
            return Result.failed(response.failureCode(), response.modelVersion());
        }
        throw new IllegalStateException("AI /color/diagnose 알 수 없는 응답 status=" + response.status());
    }

    /** FastAPI UploadFile 은 파일 이름이 있어야 파일 part 로 받는다. 원본 이름은 보내지 않는다. */
    private static final class NamedByteArrayResource extends ByteArrayResource {

        NamedByteArrayResource(byte[] bytes) {
            super(bytes);
        }

        @Override
        public String getFilename() {
            return "image";
        }
    }
}
