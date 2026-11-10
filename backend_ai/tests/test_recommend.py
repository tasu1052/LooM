import random
from datetime import date
from decimal import Decimal

from fastapi.testclient import TestClient

from app.api.routes.recommend import get_loader, get_palette_loader
from app.main import app
from app.services.recommend import (
    Candidate,
    POOL_N,
    Profile,
    Query,
    STYLE_KEYS,
    TOP_N,
    _color_match,
    _style_score,
    apply_filters,
    is_warm_season,
    recommend,
    score,
)

D = Decimal
PALETTE = frozenset({"#C9551A", "#B61314"})  # SPRING_LIGHT seed colors (V6)


def vec(**kw: float) -> dict[str, float]:
    """10-key style vector; keys not given are 0."""
    return {k: kw.get(k, 0.0) for k in STYLE_KEYS}


# V5 shape: fit/season/style = Jev choice + probabilities, situations = per-situation 0~1 scores,
# personal color = signature_color hex.
TOPS = [
    Candidate(1, D(30000), "SLIM", "SUMMER", {"CASUAL_BASIC"}, {"DAILY": 1.0, "WORK": 0.2}, "#C9551A",
              vec(CASUAL_BASIC=1.0)),
    Candidate(2, D(50000), "OVER", "WINTER", {"STREET_HIPHOP"}, {"DAILY": 0.0, "TRAVEL": 0.8}, None,
              vec(STREET_HIPHOP=1.0)),
    Candidate(3, D(90000), "SLIM", "SUMMER", {"CASUAL_BASIC"}, {"WORK": 1.0}, "#C9551A",
              vec(CASUAL_BASIC=1.0)),
    Candidate(4, D(10000), None, None, set(), {}, None),  # all unknown
]
TASTE = vec(CASUAL_BASIC=1.0)
PROFILE = Profile("MALE", "TWENTIES", "SLIM", TASTE, {"DAILY"}, "SPRING_LIGHT", PALETTE)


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


def test_style_score_matches_prototype_example():
    # prototype doc: taste (minimal .5 / casual .3 / classic .2) x clothes (.6 / .2 / .15) = 0.39
    taste = vec(MINIMAL_MODERN=0.5, CASUAL_BASIC=0.3, CLASSIC_FORMAL=0.2)
    probs = vec(MINIMAL_MODERN=0.6, CASUAL_BASIC=0.2, CLASSIC_FORMAL=0.15)
    assert round(_style_score(probs, taste), 4) == 0.39


def test_style_score_counts_other_and_unknown():
    taste = vec(CASUAL_BASIC=0.5, OTHER=0.5)
    # OTHER is a real key on both sides, not dropped
    assert _style_score(vec(OTHER=1.0), taste) == 0.5
    # missing data on either side is unknown, not mismatch
    assert _style_score({}, taste) is None
    assert _style_score(vec(OTHER=1.0), {}) is None


def test_score_style_uses_vector_not_binary():
    q = Query(Profile(styles=vec(CASUAL_BASIC=0.5, STREET_HIPHOP=0.5)))
    assert score(TOPS[0], q)[1]["style"] == 0.5
    assert score(TOPS[1], q)[1]["style"] == 0.5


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
    user = {"personalFit": "SLIM", "styles": TASTE, "situations": ["DAILY"], "personalColor": "SPRING_LIGHT"}
    r1 = client.post("/recommend", json={"user": user, "category": "TOP"})
    assert r1.status_code == 200
    body = r1.json()
    assert body["modelVersion"] == "rec-v0.3" and body["items"][0]["clothesId"] == 1 and len(body["items"]) <= 40
    r2 = client.post("/recommend", json={"user": user, "category": "BOTTOM", "selectedItems": [1]})
    assert r2.status_code == 200 and 1 not in [i["clothesId"] for i in r2.json()["items"]]
    assert client.post("/recommend", json={"user": user, "category": "SET"}).status_code == 422
    app.dependency_overrides.clear()


def test_api_rejects_invalid_style_vector():
    app.dependency_overrides[get_loader] = lambda: (lambda category, ids=None: TOPS)
    app.dependency_overrides[get_palette_loader] = lambda: (lambda code: PALETTE)
    client = TestClient(app)

    def post(styles):
        return client.post("/recommend", json={"user": {"styles": styles}, "category": "TOP"})

    assert post(["CASUAL_DAILY"]).status_code == 422  # legacy array no longer accepted
    assert post({"CASUAL_BASIC": 1.0}).status_code == 422  # not 10 keys
    assert post({**TASTE, "OTHER": 0.5}).status_code == 422  # sum != 1
    assert post({**TASTE, "CASUAL_BASIC": 1.5, "OTHER": -0.5}).status_code == 422  # out of range
    assert post({**TASTE, "BOGUS": 0.0}).status_code == 422  # unknown key
    assert post(None).status_code == 200  # unknown taste -> style scored as unknown
    app.dependency_overrides.clear()


def cand(cid, price=10000, **kw):
    return Candidate(cid, D(price), None, None, **kw)


def ids(cands):
    return [c.clothes_id for c in cands]


def test_filter_gender_keeps_own_and_unisex():
    cs = [cand(1, gender="MALE"), cand(2, gender="FEMALE"), cand(3, gender="UNISEX"), cand(4)]
    assert ids(apply_filters(cs, Query(Profile(gender="MALE")))) == [1, 3, 4]
    assert ids(apply_filters(cs, Query(Profile(gender="FEMALE")))) == [2, 3, 4]
    assert ids(apply_filters(cs, Query(Profile()))) == [1, 2, 3, 4]  # no user gender -> no filter


def test_filter_budget_is_strictly_under():
    cs = [cand(1, 49999), cand(2, 50000), cand(3, 50001)]
    assert ids(apply_filters(cs, Query(Profile(), budget=D(50000)))) == [1]


def test_filter_situation_below_half_excluded():
    cs = [cand(1, situations={"WORK": 0.5}), cand(2, situations={"WORK": 0.49}), cand(3, situations={"DAILY": 1.0}), cand(4)]
    # 0.5 passes (boundary), 0.49 is out, a row without the requested situation / without scores passes
    assert ids(apply_filters(cs, Query(Profile(), situation="WORK"))) == [1, 3, 4]
    # no requested situation -> no filter, even if the profile has situations
    assert ids(apply_filters(cs, Query(Profile(situations={"WORK"})))) == [1, 2, 3, 4]


def test_warm_season_requested_wins_else_may_to_september():
    assert is_warm_season("SUMMER", date(2026, 12, 1)) is True
    assert is_warm_season("WINTER", date(2026, 7, 1)) is False
    assert is_warm_season("SPRING_AUTUMN", date(2026, 7, 1)) is False
    assert [is_warm_season(None, date(2026, m, 1)) for m in (4, 5, 9, 10)] == [False, True, True, False]


def test_filter_thick_outer_only_in_warm_season():
    thick = cand(1, main_category="OUTER", season_probs={"WINTER": 0.51})
    edge = cand(2, main_category="OUTER", season_probs={"WINTER": 0.5})
    thin = cand(3, main_category="OUTER", season_probs={"WINTER": 0.1})
    top = cand(4, main_category="TOP", season_probs={"WINTER": 0.9})  # not an outer
    cs = [thick, edge, thin, top]
    assert ids(apply_filters(cs, Query(Profile(), season="SUMMER"))) == [2, 3, 4]
    assert ids(apply_filters(cs, Query(Profile(), today=date(2026, 7, 1)))) == [2, 3, 4]
    assert ids(apply_filters(cs, Query(Profile(), season="WINTER"))) == [1, 2, 3, 4]
    assert ids(apply_filters(cs, Query(Profile(), today=date(2026, 11, 9)))) == [1, 2, 3, 4]


def test_recommend_returns_up_to_forty():
    assert TOP_N == 40
    cs = [cand(i, style_probs=vec(CASUAL_BASIC=1.0)) for i in range(1, 51)]
    out = recommend(cs, Query(Profile(styles=TASTE)))
    assert len(out) == 40
    assert len(recommend(cs[:5], Query(Profile(styles=TASTE)))) == 5


# Resampling (#102, S15P31A104-159). score = CASUAL_BASIC probability (only style is known),
# so ranked_cands(k) gives k candidates with distinct scores: id 1 highest, id k lowest.
def ranked_cands(k):
    return [cand(i, style_probs=vec(CASUAL_BASIC=round(1.0 - i * 0.005, 4))) for i in range(1, k + 1)]


def Q():
    return Query(Profile(styles=TASTE))


def test_resample_at_most_top_n_is_deterministic():
    cs = ranked_cands(40)
    expected = [r["clothesId"] for r in recommend(cs, Q())]
    assert expected == list(range(1, 41))  # plain score order, no sampling
    assert [r["clothesId"] for r in recommend(cs, Q(), rng=random.Random(7))] == expected


def test_resample_same_seed_same_result_other_seed_other_mix():
    cs = ranked_cands(80)
    one = [r["clothesId"] for r in recommend(cs, Q(), rng=random.Random(1))]
    assert one == [r["clothesId"] for r in recommend(cs, Q(), rng=random.Random(1))]
    other = [r["clothesId"] for r in recommend(cs, Q(), rng=random.Random(2))]
    assert set(one) != set(other)  # "다른 추천 보기" actually differs


def test_resample_keeps_score_order_and_prefers_high_scores():
    cs = ranked_cands(POOL_N)
    high = set(range(1, 21))  # top-20 scores
    low = set(range(POOL_N - 19, POOL_N + 1))  # bottom-20 scores
    high_hits = low_hits = 0
    for seed in range(20):
        out = recommend(cs, Q(), rng=random.Random(seed))
        scores = [r["score"] for r in out]
        assert scores == sorted(scores, reverse=True)  # FE contract: score desc
        picked = {r["clothesId"] for r in out}
        high_hits += len(high & picked)
        low_hits += len(low & picked)
    assert high_hits > low_hits  # weight follows the (feedback-adjusted) score


def test_resample_never_picks_below_pool():
    cs = ranked_cands(POOL_N + 10)
    below_pool = set(range(POOL_N + 1, POOL_N + 11))
    for seed in range(5):
        picked = {r["clothesId"] for r in recommend(cs, Q(), rng=random.Random(seed))}
        assert len(picked) == TOP_N and not (picked & below_pool)
