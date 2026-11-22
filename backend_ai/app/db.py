from decimal import Decimal

import psycopg

from app.core.config import settings
from app.services.recommend import Candidate

# V5 (#81): tagging tables dropped, Jev verdicts live on clothes as JSONB.
# fit/season/style -> {choice, confidence, probabilities}; style.probabilities feeds the taste-vector score (-122); situation -> per-situation 0~1 scores.
# Personal color matching uses clothes.signature_color (#RRGGBB) against the user's tone palette.
_SQL = """
SELECT c.clothes_id, c.price,
       c.fit->>'choice', c.season->>'choice', c.style->>'choice', c.style->'probabilities',
       c.situation, c.signature_color, c.gender, c.main_category::text, c.season->'probabilities',
       c.clothes_name, c.visual_attrs
FROM clothes c
WHERE c.deleted_at IS NULL
  AND (%(category)s::text IS NULL OR c.main_category::text = %(category)s)
  AND (%(ids)s::bigint[] IS NULL OR c.clothes_id = ANY(%(ids)s::bigint[]))
"""

_PALETTE_SQL = """
SELECT p.hex_code
FROM personal_color_palette p
JOIN personal_color pc ON pc.personal_color_id = p.personal_color_id
WHERE pc.code = %(code)s
"""

# 12 tones x 8 colors, seeded in V6 and static — cache for the process lifetime.
_palette_cache: dict[str, frozenset[str]] = {}


def _rows_to_candidates(rows) -> list[Candidate]:
    return [
        Candidate(
            r[0],
            Decimal(r[1]),
            r[2],
            r[3],
            {r[4]} if r[4] else set(),
            r[6] or {},
            r[7],
            {k: float(v) for k, v in (r[5] or {}).items()},
            gender=r[8],
            main_category=r[9],
            season_probs={k: float(v) for k, v in (r[10] or {}).items()},
            name=r[11] or "",
            visual_attrs=r[12] or {},
        )
        for r in rows
    ]


def load_candidates(category: str | None, ids: list[int] | None = None) -> list[Candidate]:
    """category None = ALL. ids given = only those rows (used for selectedItems)."""
    # ponytail: one connection per request, full category scan. Pool + cache when >2s (ticket limit).
    with psycopg.connect(settings.database_url, connect_timeout=3) as conn:
        rows = conn.execute(_SQL, {"category": category, "ids": ids}).fetchall()
    return _rows_to_candidates(rows)


def load_palette(code: str) -> frozenset[str]:
    """Hex colors of one personal-color tone. Unknown code = empty (scored as unknown)."""
    if code not in _palette_cache:
        with psycopg.connect(settings.database_url, connect_timeout=3) as conn:
            rows = conn.execute(_PALETTE_SQL, {"code": code}).fetchall()
        _palette_cache[code] = frozenset(r[0] for r in rows)
    return _palette_cache[code]
