from fastapi.testclient import TestClient

from app.api.routes.color import get_diagnoser
from app.main import app
from app.services.color import (
    FACE_NOT_FOUND,
    MODEL_CLASS_TO_PERSONAL_COLOR,
    DiagnosisFailure,
)

PERSONAL_COLORS_12 = {
    "SPRING_LIGHT", "SPRING_WARM", "SPRING_BRIGHT",
    "SUMMER_LIGHT", "SUMMER_COOL", "SUMMER_SOFT",
    "AUTUMN_SOFT", "AUTUMN_WARM", "AUTUMN_DEEP",
    "WINTER_DEEP", "WINTER_COOL", "WINTER_BRIGHT",
}  # docs/API.md 4장 (#37 #58)


class FakeDiagnoser:
    model_version = "convnext_base_test_v1"

    def __init__(self, result=None, failure=None):
        self.result = result
        self.failure = failure

    def diagnose(self, data: bytes):
        if self.failure:
            raise self.failure
        return self.result


def _post(fake):
    app.dependency_overrides[get_diagnoser] = lambda: fake
    try:
        client = TestClient(app)
        return client.post("/color/diagnose", files={"image": ("face.jpg", b"jpeg-bytes", "image/jpeg")})
    finally:
        app.dependency_overrides.clear()


def test_mapping_covers_exactly_the_12_personal_colors():
    assert set(MODEL_CLASS_TO_PERSONAL_COLOR.values()) == PERSONAL_COLORS_12
    assert len(MODEL_CLASS_TO_PERSONAL_COLOR) == 12


def test_diagnose_completed():
    r = _post(FakeDiagnoser(result=("SPRING_BRIGHT", 0.9731)))
    assert r.status_code == 200
    body = r.json()
    assert body["status"] == "COMPLETED"
    assert body["personalColor"] == "SPRING_BRIGHT" and body["confidence"] == 0.9731
    assert body["modelVersion"] == "convnext_base_test_v1" and body["elapsedMs"] >= 0
    assert "failureCode" not in body


def test_diagnose_failed_face_not_found():
    r = _post(FakeDiagnoser(failure=DiagnosisFailure(FACE_NOT_FOUND, "얼굴을 찾지 못했습니다.")))
    assert r.status_code == 200
    body = r.json()
    assert body["status"] == "FAILED" and body["failureCode"] == "FACE_NOT_FOUND"
    assert body["failureMessage"] and "personalColor" not in body


def test_image_part_required():
    app.dependency_overrides[get_diagnoser] = lambda: FakeDiagnoser()
    try:
        assert TestClient(app).post("/color/diagnose").status_code == 422
    finally:
        app.dependency_overrides.clear()


def test_foreground_mask_follows_data_variant():
    import torch

    from app.services.color import LAPA_LABELS, foreground_mask

    hair = LAPA_LABELS.index("hair")
    nose = LAPA_LABELS.index("nose")
    seg = torch.tensor([[0, LAPA_LABELS.index("face")], [hair, nose]])
    # RGB-M: 배경(0)만 제외 — 머리카락 포함
    assert foreground_mask(seg, "RGB-M").tolist() == [[False, True], [True, True]]
    # RGB-M-skin: 머리카락도 제외
    assert foreground_mask(seg, "RGB-M-skin").tolist() == [[False, True], [False, True]]
