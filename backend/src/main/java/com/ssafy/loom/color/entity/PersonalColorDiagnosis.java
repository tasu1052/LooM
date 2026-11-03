package com.ssafy.loom.color.entity;

import com.ssafy.loom.global.type.Enums.DiagnosisStatus;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;
import java.math.BigDecimal;
import java.time.LocalDateTime;
import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;

/** 퍼스널 컬러 진단 이력 (#56). 접수 1회 = 1행이고 지우지 않는다. 사진은 저장하지 않는다 (#39). */
@Entity
@Table(name = "personal_color_diagnoses")
@Getter
@NoArgsConstructor(access = AccessLevel.PROTECTED)
public class PersonalColorDiagnosis {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Column(name = "diagnosis_id")
    private Integer id;

    @Column(name = "user_id", nullable = false)
    private Integer userId;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false)
    private DiagnosisStatus status;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "personal_color_id")
    private PersonalColor personalColor;

    private BigDecimal confidence;

    @Column(name = "model_version")
    private String modelVersion;

    @Column(name = "failure_code")
    private String failureCode;

    @Column(name = "failure_reason")
    private String failureReason;

    @Column(name = "created_at", nullable = false)
    private LocalDateTime createdAt;

    @Column(name = "completed_at")
    private LocalDateTime completedAt;

    /** COLOR-01 접수. */
    public static PersonalColorDiagnosis request(Integer userId, LocalDateTime now) {
        PersonalColorDiagnosis diagnosis = new PersonalColorDiagnosis();
        diagnosis.userId = userId;
        diagnosis.status = DiagnosisStatus.PENDING;
        diagnosis.createdAt = now;
        return diagnosis;
    }

    public void startProcessing() {
        status = DiagnosisStatus.PROCESSING;
    }

    public void complete(
            PersonalColor personalColor,
            BigDecimal confidence,
            String modelVersion,
            LocalDateTime now) {
        this.status = DiagnosisStatus.COMPLETED;
        this.personalColor = personalColor;
        this.confidence = confidence;
        this.modelVersion = modelVersion;
        this.completedAt = now;
    }

    public void fail(String failureCode, String failureReason, LocalDateTime now) {
        this.status = DiagnosisStatus.FAILED;
        this.failureCode = failureCode;
        this.failureReason = failureReason;
        this.completedAt = now;
    }

    public boolean isFinished() {
        return status == DiagnosisStatus.COMPLETED || status == DiagnosisStatus.FAILED;
    }
}
