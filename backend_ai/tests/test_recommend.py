from decimal import Decimal

from fastapi.testclient import TestClient

from app.api.routes.recommend import get_loader, get_palette_loader
from app.main import app
from app.services.recommend import (
    Candidate,
    Profile,
    Query,
    _color_match,
    normalize_styles,
    recommend,
    score,
)

D = Decimal
PALETTE = frozenset({"#C9551A", "#B61314"})  # SPRING_LIGHT seed colors (V6)
# V5 shape: fit/season/style = Jev choice, situations = per-situation 0~1 scores,
# personal color = signature_color hex.
TOPS = [
    Candidate(1, D(30000), "SLIM", "SUMMER", {"CASUAL_BASIC"}, {"DAILY": 1.0, "WORK": 0.2}, "#C9551A"),
    Candidate(2, D(50000), "OVER", "WINTER", {"STREET_HIPHOP"}, {"DAILY": 0.0, "TRAVEL": 0.8}, None),
    Candidate(3, D(90000), "SLIM", "SUMMER", {"CASUAL_BASIC"}, {"WORK": 1.0}, "#C9551A"),
    Candidate(4, D(10000), None, None, set(), {}, None),  # all unknown
]
PROFILE = Profile("MALE", "TWENTIES", "SLIM", {"CASUAL_BASIC"}, {"DAILY"}, "SPRING_LIGHT", PALETTE)


def test_score_full_match_and_unknown_normalization():
    q = Query(PROFILE)
    assert score(TOPS[0], q)[0] == 1.0
    s, parts, cov = score(TOPS[3], q)
    assert s == 0.0 and cov == 0.0 and all(v is None for v in parts.values())
    # id 2: fit/style/situation mismatch, personal color unknown -> 0, coverage 0.85
    s2, _, cov2 = score(TOPS[1], q)
    assert s2 == 0.0 and cov2 == 0.85


def test_filters_budget_and_dislike_weight():
    out = recommend(TOPS, Query(PROFILE, budget=D(40000)))
    assert [r["clothesId"] for r in out] == [1, 4]
    out = recommend(TOPS, Query(PROFILE, dislikes={1}))
    assert out[0]["clothesId"] == 3 and out[1]["clothesId"] == 1 and out[1]["score"] == 0.5


def test_combo_with_selected_and_request_situation_overrides_profile():
    q = Query(PROFILE, selected=[TOPS[0]], situation="WORK")
    out = recommend(TOPS, q)
    ids = [r["clothesId"] for r in out]
    assert 1 not in ids  # already chosen
    assert ids[0] == 3 and out[0]["breakdown"]["combo"] == 1.0 and out[0]["breakdown"]["situation"] == 1.0


def test_legacy_style_enum_maps_to_jev_style_keys():
    # BE still sends the old 4-value Style enum; clothes carry Jev StyleKeys (#92)
    assert normalize_styles(["CASUAL_DAILY"]) == {"CASUAL_BASIC"}
    assert normalize_styles(["FORMAL_CLASSIC"]) == {"CLASSIC_FORMAL"}
    assert normalize_styles(["AMEKAJI_GORPCORE"]) == {"AMEKAJI_WORKWEAR", "GORPCORE_OUTDOOR"}
    # StyleKeys (future vector contract) pass through unchanged
    assert normalize_styles(["GORPCORE_OUTDOOR"]) == {"GORPCORE_OUTDOOR"}


def test_color_match_by_palette_distance():
    assert _color_match("#C9551A", PALETTE) == 1.0  # exact palette color
    assert _color_match("#C4581F", PALETTE) == 1.0  # near a palette color
    assert _color_match("#0000FF", PALETTE) == 0.0  # far from every palette color
    assert _color_match(None, PALETTE) is None
    assert _color_match("#C9551A", frozenset()) is None
    assert _color_match("bogus", PALETTE) is None


def test_api_two_steps():
    def fake_loader(category, ids=None):
        return TOPS if ids is None else [c for c in TOPS if c.clothes_id in ids]

    app.dependency_overrides[get_loader] = lambda: fake_loader
    app.dependency_overrides[get_palette_loader] = lambda: (lambda code: PALETTE)
    client = TestClient(app)
    user = {"personalFit": "SLIM", "styles": ["CASUAL_DAILY"], "situations": ["DAILY"], "personalColor": "SPRING_LIGHT"}
    r1 = client.post("/recommend", json={"user": user, "category": "TOP"})
    assert r1.status_code == 200
    body = r1.json()
    assert body["modelVersion"] == "rec-v0.2" and body["items"][0]["clothesId"] == 1 and len(body["items"]) <= 8
    r2 = client.post("/recommend", json={"user": user, "category": "BOTTOM", "selectedItems": [1]})
    assert r2.status_code == 200 and 1 not in [i["clothesId"] for i in r2.json()["items"]]
    assert client.post("/recommend", json={"user": user, "category": "SET"}).status_code == 422
    app.dependency_overrides.clear()
