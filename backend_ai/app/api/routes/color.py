import time
from typing import Literal

from fastapi import APIRouter, Depends, File, HTTPException, UploadFile
from pydantic import BaseModel

from app.core.metrics import DIAGNOSE_SECONDS, FAILURES, INFLIGHT, failure_label
from app.services import color
from app.services.color import (
    FACE_NOT_FOUND,
    INVALID_IMAGE,
    LOW_QUALITY,
    MULTIPLE_FACES,
    ColorDiagnoser,
    DiagnosisFailure,
)

router = APIRouter(tags=["color"])

KNOWN_FAILURES = {FACE_NOT_FOUND, MULTIPLE_FACES, LOW_QUALITY, INVALID_IMAGE}


class ColorDiagnoseResponse(BaseModel):
    status: Literal["COMPLETED", "FAILED"]
    personalColor: str | None = None
    confidence: float | None = None
    failureCode: str | None = None
    failureMessage: str | None = None
    modelVersion: str
    elapsedMs: int


def get_diagnoser() -> ColorDiagnoser:
    try:
        return color.get_diagnoser()
    except RuntimeError as error:
        raise HTTPException(status_code=503, detail=f"진단 모델 로드 실패: {error}") from error


@router.post("/color/diagnose", response_model=ColorDiagnoseResponse, response_model_exclude_none=True)
def post_color_diagnose(
    image: UploadFile = File(...), diagnoser: ColorDiagnoser = Depends(get_diagnoser)
) -> ColorDiagnoseResponse:
    t0 = time.perf_counter()
    data = image.file.read()
    image.file.close()  # 업로드 스풀(메모리·임시파일) 즉시 삭제 — 사진은 보관하지 않는다 (#39)
    outcome = "ERROR"
    started = time.perf_counter()
    INFLIGHT.inc()
    try:
        personal_color, confidence = diagnoser.diagnose(data)
        outcome = "COMPLETED"
        return ColorDiagnoseResponse(
            status="COMPLETED",
            personalColor=personal_color,
            confidence=confidence,
            modelVersion=diagnoser.model_version,
            elapsedMs=int((time.perf_counter() - t0) * 1000),
        )
    except DiagnosisFailure as failure:
        outcome = "FAILED"
        FAILURES.labels(code=failure_label(failure.code, KNOWN_FAILURES)).inc()
        return ColorDiagnoseResponse(
            status="FAILED",
            failureCode=failure.code,
            failureMessage=failure.message,
            modelVersion=diagnoser.model_version,
            elapsedMs=int((time.perf_counter() - t0) * 1000),
        )
    finally:
        INFLIGHT.dec()
        DIAGNOSE_SECONDS.labels(outcome=outcome).observe(time.perf_counter() - started)
