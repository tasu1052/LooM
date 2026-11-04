package com.ssafy.loom.color.client;

import java.math.BigDecimal;

/**
 * 얼굴 사진 → 퍼스널 컬러. 구현은 {@link AiColorDiagnoseClient} (FastAPI {@code /color/diagnose}).
 *
 * <p>AI 서버 장애 · 타임아웃은 {@link com.ssafy.loom.global.exception.BusinessException}
 * (AI_SERVICE_UNAVAILABLE) 로 던진다. 얼굴을 못 찾는 등 사진 문제는 {@link Result#failed} 로 돌려준다.
 */
public interface PersonalColorDiagnoser {

    Result diagnose(byte[] image, String contentType);

    /** 성공이면 personalColor(12톤 code) · confidence(0~1), 실패면 failureCode 가 있다. */
    record Result(
            String personalColor, BigDecimal confidence, String modelVersion, String failureCode) {

        public static Result completed(
                String personalColor, BigDecimal confidence, String modelVersion) {
            return new Result(personalColor, confidence, modelVersion, null);
        }

        public static Result failed(String failureCode, String modelVersion) {
            return new Result(null, null, modelVersion, failureCode);
        }

        public boolean isCompleted() {
            return failureCode == null;
        }
    }
}
