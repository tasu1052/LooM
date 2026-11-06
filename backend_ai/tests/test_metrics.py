"""/metrics 노출과 진단 메트릭 (S15P31A104-106). 메트릭은 프로세스 전역이라 값의 증가분으로 확인한다."""

import threading

from fastapi.testclient import TestClient
from prometheus_client import REGISTRY

from app.api.routes.color import get_diagnoser
from app.main import app
from app.services.color import FACE_NOT_FOUND, DiagnosisFailure
from tests.test_color import FakeDiagnoser

client = TestClient(app)


def _sample(name: str, **labels) -> float:
    return REGISTRY.get_sample_value(name, labels) or 0.0


def _diagnose(fake):
    app.dependency_overrides[get_diagnoser] = lambda: fake
    try:
        return client.post("/color/diagnose", files={"image": ("face.jpg", b"jpeg-bytes", "image/jpeg")})
    finally:
        app.dependency_overrides.clear()


def test_metrics_endpoint_exposes_prometheus_text():
    res = client.get("/metrics")
    assert res.status_code == 200
    assert res.headers["content-type"].startswith("text/plain")
    assert "loom_ai_inflight" in res.text
    assert "loom_ai_diagnose_seconds" in res.text


def test_metrics_and_health_are_not_counted_as_requests():
    client.get("/health")
    client.get("/metrics")
    body = client.get("/metrics").text
    assert 'handler="/health"' not in body
    assert 'handler="/metrics"' not in body


def test_completed_diagnosis_is_timed():
    before = _sample("loom_ai_diagnose_seconds_count", outcome="COMPLETED")

    assert _diagnose(FakeDiagnoser(result=("SPRING_BRIGHT", 0.97))).status_code == 200

    assert _sample("loom_ai_diagnose_seconds_count", outcome="COMPLETED") == before + 1
    assert _sample("loom_ai_inflight") == 0


def test_failure_is_counted_by_code():
    before = _sample("loom_ai_failure_total", code=FACE_NOT_FOUND)
    timed_before = _sample("loom_ai_diagnose_seconds_count", outcome="FAILED")

    _diagnose(FakeDiagnoser(failure=DiagnosisFailure(FACE_NOT_FOUND, "얼굴을 찾지 못했습니다.")))

    assert _sample("loom_ai_failure_total", code=FACE_NOT_FOUND) == before + 1
    assert _sample("loom_ai_diagnose_seconds_count", outcome="FAILED") == timed_before + 1


def test_unknown_failure_code_is_grouped_as_other():
    before = _sample("loom_ai_failure_total", code="OTHER")

    _diagnose(FakeDiagnoser(failure=DiagnosisFailure("BRAND_NEW_CODE", "새 실패")))

    assert _sample("loom_ai_failure_total", code="OTHER") == before + 1
    assert _sample("loom_ai_failure_total", code="BRAND_NEW_CODE") == 0


def test_unexpected_error_is_timed_as_error_and_inflight_released():
    before = _sample("loom_ai_diagnose_seconds_count", outcome="ERROR")
    error_client = TestClient(app, raise_server_exceptions=False)
    app.dependency_overrides[get_diagnoser] = lambda: FakeDiagnoser(failure=RuntimeError("boom"))
    try:
        res = error_client.post("/color/diagnose", files={"image": ("face.jpg", b"x", "image/jpeg")})
    finally:
        app.dependency_overrides.clear()

    assert res.status_code == 500
    assert _sample("loom_ai_diagnose_seconds_count", outcome="ERROR") == before + 1
    assert _sample("loom_ai_inflight") == 0


def test_inflight_counts_concurrent_diagnoses():
    """두 요청이 동시에 추론 중이면 inflight 가 2 — 동시 진단 병목을 보는 지표."""
    entered = threading.Barrier(3)
    release = threading.Event()

    class BlockingDiagnoser(FakeDiagnoser):
        def diagnose(self, data: bytes):
            entered.wait(timeout=5)
            release.wait(timeout=5)
            return ("SPRING_BRIGHT", 0.9)

    app.dependency_overrides[get_diagnoser] = lambda: BlockingDiagnoser()
    try:
        threads = [
            threading.Thread(
                target=client.post,
                args=("/color/diagnose",),
                kwargs={"files": {"image": ("face.jpg", b"x", "image/jpeg")}},
            )
            for _ in range(2)
        ]
        for t in threads:
            t.start()
        entered.wait(timeout=5)  # 두 요청이 모두 diagnose() 안에 들어옴
        assert _sample("loom_ai_inflight") == 2
        release.set()
        for t in threads:
            t.join(timeout=5)
    finally:
        app.dependency_overrides.clear()

    assert _sample("loom_ai_inflight") == 0


def test_model_load_time_and_version_recorded(monkeypatch):
    import app.services.color as color_service

    class LoadedDiagnoser(FakeDiagnoser):
        def __init__(self, *args):
            super().__init__()
            self.model_version = "convnext_base_metrics_v9"

    monkeypatch.setattr(color_service, "ColorDiagnoser", LoadedDiagnoser)
    monkeypatch.setattr(color_service, "_diagnoser", None)

    color_service.get_diagnoser()

    assert _sample("loom_ai_model_info", model_version="convnext_base_metrics_v9") == 1
    assert _sample("loom_ai_model_load_seconds") >= 0
