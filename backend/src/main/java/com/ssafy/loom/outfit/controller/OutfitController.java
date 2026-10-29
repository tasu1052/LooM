package com.ssafy.loom.outfit.controller;

import com.ssafy.loom.global.response.ApiResponse;
import com.ssafy.loom.global.response.PageResponse;
import com.ssafy.loom.global.security.CurrentUser;
import com.ssafy.loom.outfit.dto.request.CreateOutfitRequest;
import com.ssafy.loom.outfit.dto.response.OutfitResponse;
import com.ssafy.loom.outfit.service.OutfitService;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import java.util.Map;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/outfits")
@RequiredArgsConstructor
public class OutfitController {

    private final OutfitService outfitService;

    /** OUTFIT-01 */
    @PostMapping
    public ResponseEntity<ApiResponse<Map<String, Integer>>> create(
            @CurrentUser Integer userId, @RequestBody CreateOutfitRequest request) {
        Integer id = outfitService.create(userId, request);
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(ApiResponse.success(Map.of("outfitId", id)));
    }

    /** OUTFIT-02 */
    @GetMapping
    public ResponseEntity<ApiResponse<PageResponse<OutfitResponse>>> list(
            @CurrentUser Integer userId,
            @RequestParam(defaultValue = "0") @Min(0) int page,
            @RequestParam(defaultValue = "20") @Min(1) @Max(100) int size) {
        return ResponseEntity.ok(ApiResponse.success(outfitService.list(userId, page, size)));
    }

    /** OUTFIT-03 */
    @GetMapping("/{outfitId}")
    public ResponseEntity<ApiResponse<OutfitResponse>> get(
            @CurrentUser Integer userId, @PathVariable Integer outfitId) {
        return ResponseEntity.ok(ApiResponse.success(outfitService.get(userId, outfitId)));
    }

    /** OUTFIT-05 */
    @DeleteMapping("/{outfitId}")
    public ResponseEntity<Void> delete(
            @CurrentUser Integer userId, @PathVariable Integer outfitId) {
        outfitService.delete(userId, outfitId);
        return ResponseEntity.noContent().build();
    }
}
