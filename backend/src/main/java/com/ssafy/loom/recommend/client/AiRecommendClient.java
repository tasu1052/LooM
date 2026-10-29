package com.ssafy.loom.recommend.client;

import com.ssafy.loom.global.exception.BusinessException;
import com.ssafy.loom.global.exception.ErrorCode;
import com.ssafy.loom.global.type.Enums.Category;
import com.ssafy.loom.global.type.Enums.Season;
import com.ssafy.loom.global.type.Enums.Situation;
import com.ssafy.loom.user.dto.response.RecommendProfile;
import java.math.BigDecimal;
import java.time.Duration;
import java.util.List;
import java.util.Map;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.client.SimpleClientHttpRequestFactory;
import org.springframework.stereotype.Component;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientException;

/** FastAPI /recommend (docs/api/rec.md BE↔AI 절). 실패·타임아웃은 503 AI_SERVICE_UNAVAILABLE. */
@Slf4j
@Component
public class AiRecommendClient {

    private static final Duration TIMEOUT = Duration.ofSeconds(3);

    private final RestClient restClient;

    public AiRecommendClient(@Value("${loom.ai.base-url}") String baseUrl) {
        SimpleClientHttpRequestFactory factory = new SimpleClientHttpRequestFactory();
        factory.setConnectTimeout(TIMEOUT);
        factory.setReadTimeout(TIMEOUT);
        this.restClient = RestClient.builder().baseUrl(baseUrl).requestFactory(factory).build();
    }

    public record Request(
            RecommendProfile user,
            Category category,
            List<Integer> selectedItems,
            Situation situation,
            Season season,
            BigDecimal budget,
            List<Integer> likes,
            List<Integer> dislikes) {}

    public record Item(
            Integer clothesId, double score, double coverage, Map<String, Double> breakdown) {}

    public record Response(
            String modelVersion, Category category, List<Item> items, int elapsedMs) {}

    public Response recommend(Request request) {
        try {
            Response response =
                    restClient
                            .post()
                            .uri("/recommend")
                            .body(request)
                            .retrieve()
                            .body(Response.class);
            if (response == null) {
                throw new BusinessException(ErrorCode.AI_SERVICE_UNAVAILABLE);
            }
            return response;
        } catch (RestClientException e) {
            log.warn("AI /recommend 실패: {}", e.getMessage());
            throw new BusinessException(ErrorCode.AI_SERVICE_UNAVAILABLE);
        }
    }
}
