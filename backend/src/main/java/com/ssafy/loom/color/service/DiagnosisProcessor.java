package com.ssafy.loom.color.service;

import com.ssafy.loom.color.client.PersonalColorDiagnoser;
import com.ssafy.loom.color.client.PersonalColorDiagnoser.Result;
import com.ssafy.loom.color.entity.PersonalColor;
import com.ssafy.loom.color.entity.PersonalColorDiagnosis;
import com.ssafy.loom.color.repository.PersonalColorDiagnosisRepository;
import com.ssafy.loom.color.repository.PersonalColorRepository;
import com.ssafy.loom.global.exception.BusinessException;
import java.time.Clock;
import java.time.LocalDateTime;
import java.util.Map;
import java.util.Optional;
import java.util.function.Consumer;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.scheduling.annotation.Async;
import org.springframework.stereotype.Component;
import org.springframework.transaction.event.TransactionPhase;
import org.springframework.transaction.event.TransactionalEventListener;
import org.springframework.transaction.support.TransactionTemplate;

/**
 * 접수된 진단을 실제로 돌린다. 접수 행이 커밋된 뒤(AFTER_COMMIT) 별도 스레드(@Async)에서 PENDING → PROCESSING → COMPLETED |
 * FAILED 로 바꾼다. AI 를 기다리는 동안 DB 트랜잭션을 잡지 않도록 상태 변경마다 짧게 커밋한다.
 */
@Slf4j
@Component
@RequiredArgsConstructor
public class DiagnosisProcessor {

    static final String AI_UNAVAILABLE = "AI_UNAVAILABLE";
    static final String UNKNOWN_RESULT = "UNKNOWN_RESULT";

    /** failure_code → 사용자에게 보여줄 문장. 원인 코드는 이력에만 남긴다 (#56). */
    private static final Map<String, String> FAILURE_REASONS =
            Map.of(
                    "FACE_NOT_FOUND",
                    "얼굴을 찾지 못했어요. 정면이 잘 보이게 다시 촬영해주세요.",
                    "MULTIPLE_FACES",
                    "여러 얼굴이 보여요. 한 사람만 나오게 다시 촬영해주세요.",
                    "LOW_QUALITY",
                    "얼굴이 너무 작거나 사진 비율이 맞지 않아요. 얼굴이 크게 나오게 다시 촬영해주세요.",
                    "INVALID_IMAGE",
                    "사진을 읽을 수 없어요. 다른 사진으로 다시 시도해주세요.",
                    AI_UNAVAILABLE,
                    "진단 서버에 일시적인 문제가 있어요. 잠시 후 다시 시도해주세요.");

    private static final String DEFAULT_REASON = "진단하지 못했어요. 다른 사진으로 다시 시도해주세요.";

    private final PersonalColorDiagnoser diagnoser;
    private final PersonalColorDiagnosisRepository diagnosisRepository;
    private final PersonalColorRepository personalColorRepository;
    private final TransactionTemplate transactionTemplate;
    private final Clock clock;

    @Async
    @TransactionalEventListener(phase = TransactionPhase.AFTER_COMMIT)
    public void onRequested(DiagnosisRequestedEvent event) {
        Integer id = event.diagnosisId();
        update(id, PersonalColorDiagnosis::startProcessing);

        Result result;
        try {
            result = diagnoser.diagnose(event.image(), event.contentType());
        } catch (BusinessException e) {
            log.warn("퍼스널 컬러 진단 AI 호출 실패 diagnosisId={}", id);
            fail(id, AI_UNAVAILABLE);
            return;
        } catch (RuntimeException e) {
            log.error("퍼스널 컬러 진단 중 예외 diagnosisId={}", id, e);
            fail(id, UNKNOWN_RESULT);
            return;
        }

        if (!result.isCompleted()) {
            fail(id, result.failureCode());
            return;
        }
        Optional<PersonalColor> color = personalColorRepository.findByCode(result.personalColor());
        if (color.isEmpty()) {
            log.warn("AI 가 모르는 퍼스널 컬러 code={} diagnosisId={}", result.personalColor(), id);
            fail(id, UNKNOWN_RESULT);
            return;
        }
        update(
                id,
                diagnosis ->
                        diagnosis.complete(
                                color.get(),
                                result.confidence(),
                                result.modelVersion(),
                                LocalDateTime.now(clock)));
    }

    private void fail(Integer id, String failureCode) {
        String reason = FAILURE_REASONS.getOrDefault(failureCode, DEFAULT_REASON);
        update(id, diagnosis -> diagnosis.fail(failureCode, reason, LocalDateTime.now(clock)));
    }

    private void update(Integer id, Consumer<PersonalColorDiagnosis> change) {
        transactionTemplate.executeWithoutResult(
                status -> diagnosisRepository.findById(id).ifPresent(change));
    }
}
