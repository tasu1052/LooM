package com.ssafy.loom.color.service;

import com.ssafy.loom.color.dto.response.DiagnosisAcceptedResponse;
import com.ssafy.loom.color.dto.response.DiagnosisResponse;
import com.ssafy.loom.color.entity.PersonalColorDiagnosis;
import com.ssafy.loom.color.repository.PersonalColorDiagnosisRepository;
import com.ssafy.loom.global.exception.BusinessException;
import com.ssafy.loom.global.exception.ErrorCode;
import java.io.IOException;
import java.io.UncheckedIOException;
import java.time.Clock;
import java.time.LocalDateTime;
import java.util.Set;
import lombok.RequiredArgsConstructor;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;

@Service
@RequiredArgsConstructor
@Transactional(readOnly = true)
public class PersonalColorDiagnosisService {

    private static final Set<String> IMAGE_TYPES = Set.of("image/jpeg", "image/png");

    private final PersonalColorDiagnosisRepository diagnosisRepository;
    private final ApplicationEventPublisher eventPublisher;
    private final Clock clock;

    /** COLOR-01. PENDING 행을 만들고 바로 돌려준다. 진단은 커밋 뒤 {@link DiagnosisProcessor} 가 돌린다. */
    @Transactional
    public DiagnosisAcceptedResponse request(Integer userId, MultipartFile image) {
        if (image == null || image.isEmpty() || !IMAGE_TYPES.contains(image.getContentType())) {
            throw new BusinessException(ErrorCode.VALIDATION_ERROR);
        }
        byte[] bytes;
        try {
            bytes = image.getBytes();
        } catch (IOException e) {
            throw new UncheckedIOException(e);
        }
        PersonalColorDiagnosis diagnosis =
                diagnosisRepository.save(
                        PersonalColorDiagnosis.request(userId, LocalDateTime.now(clock)));
        eventPublisher.publishEvent(
                new DiagnosisRequestedEvent(diagnosis.getId(), bytes, image.getContentType()));
        return new DiagnosisAcceptedResponse(diagnosis.getId());
    }

    /** COLOR-02. 본인 진단만. 없거나 남의 것이면 404 (#62). */
    public DiagnosisResponse get(Integer userId, Integer diagnosisId) {
        return diagnosisRepository
                .findByIdAndUserId(diagnosisId, userId)
                .map(DiagnosisResponse::from)
                .orElseThrow(() -> new BusinessException(ErrorCode.RESOURCE_NOT_FOUND));
    }
}
