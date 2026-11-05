package com.ssafy.loom.global.exception;

import com.ssafy.loom.global.response.ApiResponse;
import com.ssafy.loom.global.response.ApiResponse.ErrorBody;
import com.ssafy.loom.global.response.ApiResponse.FieldReason;
import java.util.List;
import java.util.UUID;
import lombok.extern.slf4j.Slf4j;
import org.springframework.http.ResponseEntity;
import org.springframework.http.converter.HttpMessageNotReadableException;
import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.web.bind.MissingServletRequestParameterException;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;
import org.springframework.web.method.annotation.HandlerMethodValidationException;
import org.springframework.web.method.annotation.MethodArgumentTypeMismatchException;
import org.springframework.web.multipart.MultipartException;
import org.springframework.web.multipart.support.MissingServletRequestPartException;
import org.springframework.web.servlet.resource.NoResourceFoundException;

@Slf4j
@RestControllerAdvice
public class GlobalExceptionHandler {

    @ExceptionHandler(BusinessException.class)
    public ResponseEntity<ApiResponse<Void>> handleBusiness(BusinessException e) {
        return toResponse(e.getErrorCode(), e.getMessage(), e.getFields());
    }

    @ExceptionHandler(MethodArgumentNotValidException.class)
    public ResponseEntity<ApiResponse<Void>> handleInvalid(MethodArgumentNotValidException e) {
        List<FieldReason> fields =
                e.getBindingResult().getFieldErrors().stream()
                        .map(error -> new FieldReason(error.getField(), error.getDefaultMessage()))
                        .toList();
        return toResponse(ErrorCode.VALIDATION_ERROR, fields);
    }

    @ExceptionHandler({
        HttpMessageNotReadableException.class,
        MissingServletRequestParameterException.class,
        MissingServletRequestPartException.class,
        MultipartException.class,
        MethodArgumentTypeMismatchException.class,
        HandlerMethodValidationException.class
    })
    public ResponseEntity<ApiResponse<Void>> handleBadRequest(Exception e) {
        return toResponse(ErrorCode.VALIDATION_ERROR, null);
    }

    @ExceptionHandler(NoResourceFoundException.class)
    public ResponseEntity<ApiResponse<Void>> handleNoResource(NoResourceFoundException e) {
        return toResponse(ErrorCode.RESOURCE_NOT_FOUND, null);
    }

    @ExceptionHandler(Exception.class)
    public ResponseEntity<ApiResponse<Void>> handleUnexpected(Exception e) {
        log.error("Unhandled exception", e);
        return toResponse(ErrorCode.INTERNAL_ERROR, null);
    }

    private ResponseEntity<ApiResponse<Void>> toResponse(
            ErrorCode errorCode, List<FieldReason> fields) {
        return toResponse(errorCode, errorCode.getMessage(), fields);
    }

    private ResponseEntity<ApiResponse<Void>> toResponse(
            ErrorCode errorCode, String message, List<FieldReason> fields) {
        ErrorBody body = new ErrorBody(errorCode.getCode(), message, fields);
        String requestId = UUID.randomUUID().toString();
        return ResponseEntity.status(errorCode.getStatus())
                .body(ApiResponse.failure(body, requestId));
    }
}
