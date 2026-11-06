"""Prometheus 메트릭 (S15P31A104-106). /metrics 로 노출하고 같은 compose 네트워크의 Prometheus 만 수집한다.

라벨에는 사진 내용 · 파일 이름 · 사용자 식별자를 넣지 않는다. 실패 코드처럼 값이 바깥에서 오는 라벨은
아는 값만 그대로 쓰고 나머지는 OTHER 로 묶어 라벨 종류가 늘어나지 않게 한다.
"""

from fastapi import FastAPI
from prometheus_client import Counter, Gauge, Histogram
from prometheus_fastapi_instrumentator import Instrumentator

# CPU 진단 5~6초, 재기동 직후 첫 요청은 모델 로드로 15초 이상 (BE 읽기 타임아웃 20초)
DIAGNOSE_BUCKETS = (0.5, 1, 2, 3, 5, 7.5, 10, 15, 20, 30, 45, 60)

DIAGNOSE_SECONDS = Histogram(
    "loom_ai_diagnose_seconds",
    "퍼스널 컬러 진단 추론 시간 (업로드 읽기 제외)",
    ["outcome"],  # COMPLETED | FAILED | ERROR
    buckets=DIAGNOSE_BUCKETS,
)
INFLIGHT = Gauge("loom_ai_inflight", "지금 추론 중인 진단 요청 수")
FAILURES = Counter("loom_ai_failure", "사진 문제로 끝난 진단 (실패 코드별)", ["code"])
MODEL_LOAD_SECONDS = Gauge("loom_ai_model_load_seconds", "진단 모델 로드에 걸린 시간 (마지막 로드 기준)")
MODEL_INFO = Gauge("loom_ai_model_info", "로드된 진단 모델 (값은 항상 1)", ["model_version"])


def failure_label(code: str, known: set[str]) -> str:
    return code if code in known else "OTHER"


def setup_metrics(app: FastAPI) -> None:
    """HTTP 요청 메트릭을 붙이고 /metrics 를 연다. 수집 · 헬스체크 요청은 집계에서 뺀다."""
    Instrumentator(excluded_handlers=["/metrics", "/health"]).instrument(app).expose(
        app, endpoint="/metrics", include_in_schema=False
    )
