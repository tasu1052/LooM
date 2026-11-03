package com.ssafy.loom.color.dto.response;

import com.ssafy.loom.color.entity.PersonalColorDiagnosis;
import com.ssafy.loom.global.type.Enums.DiagnosisStatus;
import java.math.BigDecimal;

/**
 * COLOR-02. COMPLETED 면 personalColor · confidence, FAILED 면 failureReason 만 채운다. 그 외 상태에서는 셋 다
 * null.
 */
public record DiagnosisResponse(
        Integer diagnosisId,
        DiagnosisStatus status,
        String personalColor,
        BigDecimal confidence,
        String failureReason) {

    public static DiagnosisResponse from(PersonalColorDiagnosis diagnosis) {
        boolean completed = diagnosis.getStatus() == DiagnosisStatus.COMPLETED;
        boolean failed = diagnosis.getStatus() == DiagnosisStatus.FAILED;
        return new DiagnosisResponse(
                diagnosis.getId(),
                diagnosis.getStatus(),
                completed ? diagnosis.getPersonalColor().getCode() : null,
                completed ? diagnosis.getConfidence() : null,
                failed ? diagnosis.getFailureReason() : null);
    }
}
