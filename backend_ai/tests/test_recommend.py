from decimal import Decimal

from fastapi.testclient import TestClient

from app.api.routes.recommend import get_loader
from app.main import app
from app.services.recommend import Candidate, Profile, Query, recommend, score

D = Decimal
TOPS = [
    Candidate(1, D(30000), "SLIM", "SUMMER", {"CASUAL_DAILY"}, {"DAILY"}, {"SPRING_LIGHT"}),
    Candidate(2, D(50000), "OVER", "WINTER", {"STREET_HIPHOP"}, {"TRAVEL"}, set()),
    Candidate(3, D(90000), "SLIM", "SUMMER", {"CASUAL_DAILY", "FORMAL_CLASSIC"}, {"WORK"}, {"SPRING_LIGHT"}),
    Candidate(4, D(10000), None, None, set(), set(), set()),  # all unknown
]
PROFILE = Profile("MALE", "TWENTIES", "SLIM", {"CASUAL_DAILY"}, {"DAILY"}, "SPRING_LIGHT")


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


def test_api_two_steps():
    def fake_loader(category, ids=None):
        return TOPS if ids is None else [c for c in TOPS if c.clothes_id in ids]

    app.dependency_overrides[get_loader] = lambda: fake_loader
    client = TestClient(app)
    user = {"personalFit": "SLIM", "styles": ["CASUAL_DAILY"], "situations": ["DAILY"], "personalColor": "SPRING_LIGHT"}
    r1 = client.post("/recommend", json={"user": user, "category": "TOP"})
    assert r1.status_code == 200
    body = r1.json()
    assert body["modelVersion"] == "rec-v0.1" and body["items"][0]["clothesId"] == 1 and len(body["items"]) <= 8
    r2 = client.post("/recommend", json={"user": user, "category": "BOTTOM", "selectedItems": [1]})
    assert r2.status_code == 200 and 1 not in [i["clothesId"] for i in r2.json()["items"]]
    assert client.post("/recommend", json={"user": user, "category": "SET"}).status_code == 422
    app.dependency_overrides.clear()
