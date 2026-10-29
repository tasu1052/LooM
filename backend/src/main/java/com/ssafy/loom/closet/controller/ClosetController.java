package com.ssafy.loom.closet.controller;

import com.ssafy.loom.closet.dto.request.AddClosetClothesRequest;
import com.ssafy.loom.closet.dto.request.AddClosetOutfitRequest;
import com.ssafy.loom.closet.dto.response.ClosetItemResponse;
import com.ssafy.loom.closet.service.ClosetService;
import com.ssafy.loom.global.response.ApiResponse;
import com.ssafy.loom.global.response.PageResponse;
import com.ssafy.loom.global.security.CurrentUser;
import com.ssafy.loom.global.type.Enums.Category;
import com.ssafy.loom.global.type.Enums.ClosetType;
import jakarta.validation.Valid;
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
@RequestMapping("/api/closet")
@RequiredArgsConstructor
public class ClosetController {

    private final ClosetService closetService;

    /** CLOSET-01 */
    @GetMapping
    public ResponseEntity<ApiResponse<PageResponse<ClosetItemResponse>>> list(
            @CurrentUser Integer userId,
            @RequestParam(defaultValue = "ALL") ClosetType type,
            @RequestParam(required = false) Category category,
            @RequestParam(defaultValue = "0") @Min(0) int page,
            @RequestParam(defaultValue = "20") @Min(1) @Max(100) int size) {
        return ResponseEntity.ok(
                ApiResponse.success(closetService.list(userId, type, category, page, size)));
    }

    /** CLOSET-02 */
    @PostMapping("/clothes")
    public ResponseEntity<ApiResponse<Map<String, Integer>>> addClothes(
            @CurrentUser Integer userId, @Valid @RequestBody AddClosetClothesRequest request) {
        Integer id = closetService.addClothes(userId, request.clothesId());
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(ApiResponse.success(Map.of("closetClothesId", id)));
    }

    /** CLOSET-03 */
    @PostMapping("/outfits")
    public ResponseEntity<ApiResponse<Map<String, Integer>>> addOutfit(
            @CurrentUser Integer userId, @Valid @RequestBody AddClosetOutfitRequest request) {
        Integer id = closetService.addOutfit(userId, request.clothesIds());
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(ApiResponse.success(Map.of("closetOutfitId", id)));
    }

    /** CLOSET-04 */
    @DeleteMapping("/clothes/{closetClothesId}")
    public ResponseEntity<Void> deleteClothes(
            @CurrentUser Integer userId, @PathVariable Integer closetClothesId) {
        closetService.deleteClothes(userId, closetClothesId);
        return ResponseEntity.noContent().build();
    }

    /** CLOSET-05 */
    @DeleteMapping("/outfits/{closetOutfitId}")
    public ResponseEntity<Void> deleteOutfit(
            @CurrentUser Integer userId, @PathVariable Integer closetOutfitId) {
        closetService.deleteOutfit(userId, closetOutfitId);
        return ResponseEntity.noContent().build();
    }
}
