import time
from decimal import Decimal
from typing import Literal

from fastapi import APIRouter, Depends
from pydantic import BaseModel, Field, field_validator

from app import db
from app.services.recommend import MODEL_VERSION, STYLE_KEYS, Profile, Query, recommend

router = APIRouter(tags=["recommend"])

Category = Literal["ALL", "TOP", "BOTTOM", "OUTER", "SHOES", "HAT"]


class UserProfile(BaseModel):
    gender: str | None = None
    ageGroup: str | None = None
    personalFit: str | None = None
    styles: dict[str, float] | None = None  # taste vector (#92): exactly the 10 StyleKeys, sum 1. null = unknown
    situations: list[str] = []
    personalColor: str | None = None

    @field_validator("styles")
    @classmethod
    def _check_style_vector(cls, v: dict[str, float] | None) -> dict[str, float] | None:
        if v is None:
            return v
        if set(v) != set(STYLE_KEYS):
            raise ValueError(f"styles must have exactly the 10 keys {list(STYLE_KEYS)}")
        if any(x < 0 or x > 1 for x in v.values()):
            raise ValueError("styles values must be within 0..1")
        if abs(sum(v.values()) - 1.0) > 1e-3:
            raise ValueError("styles values must sum to 1")
        return v


class RecommendRequest(BaseModel):
    user: UserProfile
    category: Category
    selectedItems: list[int] = []
    situation: str | None = None
    season: str | None = None
    budget: Decimal | None = Field(default=None, ge=0)
    likes: list[int] = []
    dislikes: list[int] = []


class RecommendItem(BaseModel):
    clothesId: int
    score: float
    coverage: float
    breakdown: dict[str, float | None]


class RecommendResponse(BaseModel):
    modelVersion: str
    category: Category
    items: list[RecommendItem]
    elapsedMs: int


def get_loader():
    return db.load_candidates


def get_palette_loader():
    return db.load_palette


@router.post("/recommend", response_model=RecommendResponse)
def post_recommend(
    req: RecommendRequest, load=Depends(get_loader), load_palette=Depends(get_palette_loader)
) -> RecommendResponse:
    t0 = time.perf_counter()
    category = None if req.category == "ALL" else req.category
    cands = load(category)
    selected = load(None, req.selectedItems) if req.selectedItems else []
    u = req.user
    palette = load_palette(u.personalColor) if u.personalColor else frozenset()
    q = Query(
        profile=Profile(
            u.gender,
            u.ageGroup,
            u.personalFit,
            u.styles or {},
            set(u.situations),
            u.personalColor,
            palette,
        ),
        selected=selected,
        situation=req.situation,
        season=req.season,
        budget=req.budget,
        likes=set(req.likes),
        dislikes=set(req.dislikes),
    )
    items = recommend(cands, q)
    return RecommendResponse(
        modelVersion=MODEL_VERSION,
        category=req.category,
        items=items,
        elapsedMs=int((time.perf_counter() - t0) * 1000),
    )
