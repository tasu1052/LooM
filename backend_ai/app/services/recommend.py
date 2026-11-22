"""Step-wise clothes recommendation: filter (Jira -20) then score (Jira -21).

Pure functions, no I/O. Candidate rows come from app.db.load_candidates.
Matches the V5 clothes schema (#81): Jev JSONB verdicts + signature_color.
Only randomness: over TOP_N candidates the 40 are resampled per call (#102) — pass rng for determinism.
"""

import math
import random
import re
from dataclasses import dataclass, field
from datetime import date, datetime, timedelta, timezone
from decimal import Decimal

MODEL_VERSION = "rec-v0.4"  # v0.4: continuous fit/color/situation + season score (-140). v0.3: style vector (-122)
TOP_N = 40  # DECISIONS #96 (revises #44): AI returns 40, FE shows 8 at a time

# Resampling (#102, -159): over TOP_N candidates, the 40 are drawn score-weighted from the
# score top POOL_N, so "다른 추천 보기" re-requests differ. Untuned starting values.
POOL_N = 120  # below this rank is noise, not variety
TEMPERATURE = 0.2  # weight = exp(score / TEMPERATURE); 0.2 -> a full point of score ~ x148

KST = timezone(timedelta(hours=9))  # Korea has no DST
WARM_MONTHS = range(5, 10)  # May~Sep counts as warm when the request has no season (#98)
SITUATION_MIN = 0.5  # DECISIONS #99: requested situation scoring below this is excluded
THICK_OUTER_WINTER = 0.5  # warm season: OUTER with winter probability above this is excluded (#98)

# visual_attrs hard filters (-141): photo-judged attributes + name keywords. No verdict -> pass.
SHORT_SLEEVES = {"short", "sleeveless"}
SLEEVE_NAME = re.compile(r"반팔|반소매|민소매|슬리브리스")
SHORTS_NAME = re.compile(r"반바지|쇼츠|하프\s?팬츠")
PHOTO_TYPE_CATEGORY = {"top": "TOP", "bottom": "BOTTOM", "outerwear": "OUTER"}  # dress/accessory: never a candidate

# Initial weights (-21), not tuned. COMBO applies only when selectedItems given (#46).
WEIGHTS = {"style": 0.35, "fit": 0.25, "situation": 0.25, "personalColor": 0.15}
COMBO_WEIGHT = 0.10
LIKE_FACTOR = 1.1
DISLIKE_FACTOR = 0.5  # DECISIONS #30: lower weight, do not exclude

FIT_MISMATCH = 0.35  # PoC: matching fit is 1, a mismatch is not 0 but 0.35
COLOR_SCALE = 300.0  # PoC: color = 1 - (distance to nearest palette color / 300), floored at 0
NEUTRAL = 0.5  # color / situation when the data is missing
SEASON_WEIGHT = 0.25  # PoC: final = (base + 0.25 * season) / 1.25, only when a season is requested

# Jev style keys (#92). The taste vector and clothes.style.probabilities both use all 10, OTHER included.
STYLE_KEYS = (
    "CASUAL_BASIC",
    "MINIMAL_MODERN",
    "CLASSIC_FORMAL",
    "STREET_HIPHOP",
    "AMEKAJI_WORKWEAR",
    "GORPCORE_OUTDOOR",
    "SPORTY_ATHLEISURE",
    "PREPPY_COLLEGIATE",
    "ROMANTIC_FEMININE",
    "OTHER",
)


@dataclass
class Candidate:
    clothes_id: int
    price: Decimal
    fit: str | None  # Jev choice: SLIM|STANDARD|OVER
    season: str | None  # Jev choice: SPRING_AUTUMN|SUMMER|WINTER
    styles: set[str] = field(default_factory=set)  # Jev style choice (StyleKey), used by combo
    situations: dict[str, float] = field(default_factory=dict)  # per-situation 0~1 scores
    signature_color: str | None = None  # #RRGGBB
    style_probs: dict[str, float] = field(default_factory=dict)  # Jev style probabilities (StyleKey -> 0~1)
    gender: str | None = None  # MALE|FEMALE|UNISEX
    main_category: str | None = None  # TOP|BOTTOM|OUTER
    season_probs: dict[str, float] = field(default_factory=dict)  # Jev season probabilities
    name: str = ""  # clothes_name, used for keyword fallbacks of the visual_attrs filters
    visual_attrs: dict = field(default_factory=dict)  # photo-judged type/length/sleeve/logo/neck (V11); {} = not loaded


@dataclass
class Profile:
    gender: str | None = None
    age_group: str | None = None
    personal_fit: str | None = None
    styles: dict[str, float] = field(default_factory=dict)  # taste vector from BE (10 keys, sum 1, #92)
    situations: set[str] = field(default_factory=set)
    personal_color: str | None = None  # 12-tone code, kept for snapshots/logs
    palette: frozenset[str] = frozenset()  # that tone's palette hex colors (db.load_palette)


@dataclass
class Query:
    profile: Profile
    selected: list[Candidate] = field(default_factory=list)
    situation: str | None = None
    season: str | None = None
    budget: Decimal | None = None
    likes: set[int] = field(default_factory=set)
    dislikes: set[int] = field(default_factory=set)
    today: date | None = None  # KST date; None = now. Only matters when season is not requested


def is_warm_season(season: str | None, today: date | None = None) -> bool:
    """Requested season wins (only SUMMER is warm); without one, May~Sep (KST) is warm (#98)."""
    if season:
        return season == "SUMMER"
    return (today or datetime.now(KST).date()).month in WARM_MONTHS


def _photo_mismatch(c: Candidate) -> bool:
    """Photo type is dress/accessory, or maps to a different main_category. Unknown type passes."""
    photo = c.visual_attrs.get("type")
    if not photo:
        return False
    return PHOTO_TYPE_CATEGORY.get(photo) != c.main_category


def _is_short_sleeve_top(c: Candidate) -> bool:
    if c.main_category != "TOP":
        return False
    return c.visual_attrs.get("sleeve") in SHORT_SLEEVES or bool(SLEEVE_NAME.search(c.name))


def _is_shorts(c: Candidate) -> bool:
    if c.main_category != "BOTTOM":
        return False
    return c.visual_attrs.get("length") == "shorts" or bool(SHORTS_NAME.search(c.name))


def apply_filters(cands: list[Candidate], q: Query) -> list[Candidate]:
    """Hard constraints. Never relaxed silently (-20): fewer than TOP_N is a valid answer."""
    selected_ids = {c.clothes_id for c in q.selected}
    gender = q.profile.gender
    warm = is_warm_season(q.season, q.today)
    out = []
    for c in cands:
        if c.clothes_id in selected_ids:
            continue
        if gender and c.gender and c.gender not in (gender, "UNISEX"):
            continue
        if q.budget is not None and c.price >= q.budget:  # "N원 미만"
            continue
        if q.situation:
            fit_score = c.situations.get(q.situation)
            if fit_score is not None and fit_score < SITUATION_MIN:
                continue
        if warm and c.main_category == "OUTER" and c.season_probs.get("WINTER", 0.0) > THICK_OUTER_WINTER:
            continue
        if _photo_mismatch(c):
            continue
        # short sleeves / shorts only in a warm season (no exception for workout situations)
        if not warm and (_is_short_sleeve_top(c) or _is_shorts(c)):
            continue
        out.append(c)
    return out


def _fit_score(clothes_fit: str | None, personal_fit: str | None) -> float | None:
    """1.0 match, FIT_MISMATCH on mismatch, None = unknown (missing data on either side)."""
    if not clothes_fit or not personal_fit:
        return None
    return 1.0 if clothes_fit == personal_fit else FIT_MISMATCH


def _style_score(probs: dict[str, float], taste: dict[str, float]) -> float | None:
    """Sum over keys of taste[k] * clothes probability[k] (0~1), None = unknown (missing data on either side)."""
    if not probs or not taste:
        return None
    return round(sum(w * probs.get(k, 0.0) for k, w in taste.items()), 4)


def _situation_score(scores: dict[str, float], target: str | None) -> float:
    """Requested situation's score, else the mean of all known situations. NEUTRAL when the clothes has none."""
    if target:
        return scores.get(target, NEUTRAL)
    return round(sum(scores.values()) / len(scores), 4) if scores else NEUTRAL


def _rgb(hex_code: str) -> tuple[int, int, int]:
    h = hex_code.lstrip("#")
    return int(h[0:2], 16), int(h[2:4], 16), int(h[4:6], 16)


def _color_score(signature: str | None, palette: frozenset[str]) -> float:
    """1 - nearest palette distance / COLOR_SCALE, floored at 0. NEUTRAL when either side is unknown."""
    if not signature or not palette:
        return NEUTRAL
    try:
        sr, sg, sb = _rgb(signature)
        nearest = min(
            ((sr - pr) ** 2 + (sg - pg) ** 2 + (sb - pb) ** 2) ** 0.5 for pr, pg, pb in map(_rgb, palette)
        )
    except ValueError:
        return NEUTRAL
    return round(max(0.0, 1.0 - nearest / COLOR_SCALE), 4)


def score(c: Candidate, q: Query) -> tuple[float, dict[str, float | None], float]:
    """Returns (score 0..1, per-component breakdown, coverage = share of known weight)."""
    p = q.profile
    parts: dict[str, float | None] = {
        "style": _style_score(c.style_probs, p.styles),
        "fit": _fit_score(c.fit, p.personal_fit),
        "situation": _situation_score(c.situations, q.situation),
        "personalColor": _color_score(c.signature_color, p.palette),
    }
    weights = dict(WEIGHTS)
    if q.selected:
        # ponytail: combo fit = shares a style tag or season with any already-chosen item.
        # Upgrade to color-harmony / learned pair scores when AI side defines the formula.
        shared = any(c.styles & s.styles or (c.season and c.season == s.season) for s in q.selected)
        parts["combo"] = 1.0 if shared else 0.0
        weights["combo"] = COMBO_WEIGHT

    known = {k: w for k, w in weights.items() if parts[k] is not None}
    total_w = sum(weights.values())
    known_w = sum(known.values())
    coverage = known_w / total_w
    # unknown -> normalized out, not treated as mismatch (-21)
    base = sum(parts[k] * w for k, w in known.items()) / known_w if known_w else 0.0

    # Season is a score, not a filter (#98): only when requested, and only if the clothes has season data.
    season = c.season_probs.get(q.season) if q.season and c.season_probs else None
    parts["season"] = season
    if season is not None:
        base = (base + SEASON_WEIGHT * season) / (1 + SEASON_WEIGHT)

    if c.clothes_id in q.dislikes:
        base *= DISLIKE_FACTOR
    elif c.clothes_id in q.likes:
        base *= LIKE_FACTOR
    return round(min(base, 1.0), 4), parts, round(coverage, 4)


def _weighted_sample(pool: list[dict], n: int, rng) -> list[dict]:
    """Score-weighted sampling without replacement (Efraimidis-Spirakis A-Res):
    per item draw key = u^(1/w) with w = exp(score / TEMPERATURE), keep the n largest keys."""
    keyed = [(rng.random() ** (1.0 / math.exp(r["score"] / TEMPERATURE)), r) for r in pool]
    keyed.sort(key=lambda kr: -kr[0])
    return [r for _, r in keyed[:n]]


def recommend(
    cands: list[Candidate], q: Query, n: int = TOP_N, rng: random.Random | None = None
) -> list[dict]:
    scored = []
    for c in apply_filters(cands, q):
        s, parts, cov = score(c, q)
        scored.append({"clothesId": c.clothes_id, "score": s, "coverage": cov, "breakdown": parts})
    # score desc, then id asc (-21)
    scored.sort(key=lambda r: (-r["score"], r["clothesId"]))
    if len(scored) <= n:
        return scored  # nothing to vary — deterministic, as before (#102)
    # over n candidates: resample from the score top POOL_N so re-requests differ (#102).
    # Feedback stays reflected — likes/dislikes and the taste vector are already in the score.
    picked = _weighted_sample(scored[:POOL_N], n, rng or random)
    picked.sort(key=lambda r: (-r["score"], r["clothesId"]))
    return picked
