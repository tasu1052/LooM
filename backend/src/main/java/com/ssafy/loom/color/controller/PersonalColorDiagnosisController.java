package com.ssafy.loom.color.controller;

import com.ssafy.loom.color.dto.response.DiagnosisAcceptedResponse;
import com.ssafy.loom.color.dto.response.DiagnosisResponse;
import com.ssafy.loom.color.service.PersonalColorDiagnosisService;
import com.ssafy.loom.global.response.ApiResponse;
import com.ssafy.loom.global.security.CurrentUser;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestPart;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.multipart.MultipartFile;

@RestController
@RequestMapping("/api/personal-color/diagnoses")
@RequiredArgsConstructor
public class PersonalColorDiagnosisController {

    private final PersonalColorDiagnosisService diagnosisService;

    /** COLOR-01 */
    @PostMapping(consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public ResponseEntity<ApiResponse<DiagnosisAcceptedResponse>> request(
            @CurrentUser Integer userId, @RequestPart("image") MultipartFile image) {
        return ResponseEntity.status(HttpStatus.ACCEPTED)
                .body(ApiResponse.success(diagnosisService.request(userId, image)));
    }

    /** COLOR-02 */
    @GetMapping("/{diagnosisId}")
    public ResponseEntity<ApiResponse<DiagnosisResponse>> get(
            @CurrentUser Integer userId, @PathVariable Integer diagnosisId) {
        return ResponseEntity.ok(ApiResponse.success(diagnosisService.get(userId, diagnosisId)));
    }
}
