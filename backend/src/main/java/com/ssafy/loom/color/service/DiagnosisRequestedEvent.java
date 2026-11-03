package com.ssafy.loom.color.service;

/** COLOR-01 접수 커밋 후 진단을 돌린다. 사진은 이 이벤트의 메모리에만 있고 진단이 끝나면 버려진다 (#39). */
public record DiagnosisRequestedEvent(Integer diagnosisId, byte[] image, String contentType) {}
