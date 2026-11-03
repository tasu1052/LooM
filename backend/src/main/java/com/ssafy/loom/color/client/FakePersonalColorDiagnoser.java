package com.ssafy.loom.color.client;

import java.math.BigDecimal;
import java.util.Arrays;
import java.util.List;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Component;

/**
 * 가짜 진단기. AI 진단 모델(S15P31A104-44)이 나오기 전까지 진단 흐름을 끝까지 돌리려고 둔다. 사진을 분석하지 않고, 같은 사진이면 같은 톤을 돌려준다.
 *
 * <p>TODO(S15P31A104-44): FastAPI /color/diagnose 를 부르는 구현으로 교체하고 이 클래스를 지운다.
 */
@Slf4j
@Component
public class FakePersonalColorDiagnoser implements PersonalColorDiagnoser {

    static final String MODEL_VERSION = "fake-0";

    private static final List<String> TONES =
            List.of(
                    "SPRING_LIGHT",
                    "SPRING_WARM",
                    "SPRING_BRIGHT",
                    "SUMMER_LIGHT",
                    "SUMMER_COOL",
                    "SUMMER_SOFT",
                    "AUTUMN_SOFT",
                    "AUTUMN_WARM",
                    "AUTUMN_DEEP",
                    "WINTER_DEEP",
                    "WINTER_COOL",
                    "WINTER_BRIGHT");

    @Override
    public Result diagnose(byte[] image, String contentType) {
        log.warn("가짜 퍼스널 컬러 진단기 사용 중 — 실제 AI 연결 전 (S15P31A104-44)");
        String tone = TONES.get(Math.floorMod(Arrays.hashCode(image), TONES.size()));
        return Result.completed(tone, new BigDecimal("0.8215"), MODEL_VERSION);
    }
}
