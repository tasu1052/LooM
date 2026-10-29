package com.ssafy.loom.auth.service;

import com.ssafy.loom.global.type.Enums.VerificationPurpose;

/** 새 인증 코드를 저장했다. 커밋된 뒤에 메일을 보내려고 이벤트로 넘긴다. */
public record VerificationCodeIssuedEvent(String email, VerificationPurpose purpose, String code) {}
