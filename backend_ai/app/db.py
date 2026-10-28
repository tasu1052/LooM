from decimal import Decimal

import psycopg

from app.core.config import settings
from app.services.recommend import Candidate

_SQL = """
SELECT c.clothes_id, c.price, c.fit, c.season,
       COALESCE(ARRAY_AGG(DISTINCT cs.style)     FILTER (WHERE cs.style IS NOT NULL), '{}'),
       COALESCE(ARRAY_AGG(DISTINCT ci.situation) FILTER (WHERE ci.situation IS NOT NULL), '{}'),
       COALESCE(ARRAY_AGG(DISTINCT pc.code)      FILTER (WHERE pc.code IS NOT NULL), '{}')
FROM clothes c
LEFT JOIN clothes_styles cs ON cs.clothes_id = c.clothes_id
LEFT JOIN clothes_situations ci ON ci.clothes_id = c.clothes_id
LEFT JOIN clothes_personal_colors cpc ON cpc.clothes_id = c.clothes_id
LEFT JOIN personal_color pc ON pc.personal_color_id = cpc.personal_color_id
WHERE c.deleted_at IS NULL
  AND (%(category)s::text IS NULL OR c.main_category::text = %(category)s)
  AND (%(ids)s::bigint[] IS NULL OR c.clothes_id = ANY(%(ids)s::bigint[]))
GROUP BY c.clothes_id
"""


def _rows_to_candidates(rows) -> list[Candidate]:
    return [
        Candidate(r[0], Decimal(r[1]), r[2], r[3], set(r[4]), set(r[5]), set(r[6])) for r in rows
    ]


def load_candidates(category: str | None, ids: list[int] | None = None) -> list[Candidate]:
    """category None = ALL. ids given = only those rows (used for selectedItems)."""
    # ponytail: one connection per request, full category scan. Pool + cache when >2s (ticket limit).
    with psycopg.connect(settings.database_url, connect_timeout=3) as conn:
        rows = conn.execute(_SQL, {"category": category, "ids": ids}).fetchall()
    return _rows_to_candidates(rows)
