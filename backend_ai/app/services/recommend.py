"""Step-wise clothes recommendation: filter (Jira -20) then score (Jira -21).

Pure functions, no I/O. Candidate rows come from app.db.load_candidates.
"""

from dataclasses import dataclass, field
from decimal import Decimal

MODEL_VERSION = "rec-v0.1"
TOP_N = 8  # DECISIONS #44

# Initial weights (-21), not tuned. COMBO applies only when selectedItems given (#46).
WEIGHTS = {"style": 0.35, "fit": 0.25, "situation": 0.25, "personalColor": 0.15}
COMBO_WEIGHT = 0.10
LIKE_FACTOR = 1.1
DISLIKE_FACTOR = 0.5  # DECISIONS #30: lower weight, do not exclude


@dataclass
class Candidate:
    clothes_id: int
    price: Decimal
    fit: str | None
    season: str | None
    styles: set[str] = field(default_factory=set)
    situations: set[str] = field(default_factory=set)
    personal_colors: set[str] = field(default_factory=set)


@dataclass
class Profile:
    gender: str | None = None
    age_group: str | None = None
    personal_fit: str | None = None
    styles: set[str] = field(default_factory=set)
    situations: set[str] = field(default_factory=set)
    personal_color: str | None = None


@dataclass
class Query:
    profile: Profile
    selected: list[Candidate] = field(default_factory=list)
    situation: str | None = None
    season: str | None = None
    budget: Decimal | None = None
    likes: set[int] = field(default_factory=set)
    dislikes: set[int] = field(default_factory=set)


def apply_filters(cands: list[Candidate], q: Query) -> list[Candidate]:
    """Hard constraints. Never relaxed silently (-20): fewer than 8 is a valid answer."""
    selected_ids = {c.clothes_id for c in q.selected}
    out = []
    for c in cands:
        if c.clothes_id in selected_ids:
            continue
        if q.budget is not None and c.price > q.budget:
            continue
        if q.season and c.season and c.season != q.season:
            continue
        out.append(c)
    return out


def _match(a: set[str] | str | None, b: set[str] | str | None) -> float | None:
    """1.0 match, 0.0 mismatch, None = unknown (missing data on either side)."""
    if not a or not b:
        return None
    a = {a} if isinstance(a, str) else a
    b = {b} if isinstance(b, str) else b
    return 1.0 if a & b else 0.0


def score(c: Candidate, q: Query) -> tuple[float, dict[str, float | None], float]:
    """Returns (score 0..1, per-component breakdown, coverage = share of known weight)."""
    p = q.profile
    target_situations = {q.situation} if q.situation else p.situations
    parts: dict[str, float | None] = {
        "style": _match(c.styles, p.styles),
        "fit": _match(c.fit, p.personal_fit),
        "situation": _match(c.situations, target_situations),
        "personalColor": _match(c.personal_colors, p.personal_color),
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
    if c.clothes_id in q.dislikes:
        base *= DISLIKE_FACTOR
    elif c.clothes_id in q.likes:
        base *= LIKE_FACTOR
    return round(min(base, 1.0), 4), parts, round(coverage, 4)


def recommend(cands: list[Candidate], q: Query, n: int = TOP_N) -> list[dict]:
    scored = []
    for c in apply_filters(cands, q):
        s, parts, cov = score(c, q)
        scored.append({"clothesId": c.clothes_id, "score": s, "coverage": cov, "breakdown": parts})
    # deterministic: score desc, then id asc (-21). Reshuffle on re-request (#29) is allowed, not required.
    scored.sort(key=lambda r: (-r["score"], r["clothesId"]))
    return scored[:n]
