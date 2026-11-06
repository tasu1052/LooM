import time
from decimal import Decimal
from typing import Literal

from fastapi import APIRouter, Depends
from pydantic import BaseModel, Field

from app import db
from app.services.recommend import MODEL_VERSION, Profile, Query, normalize_styles, recommend

router = APIRouter(tags=["recommend"])

Category = Literal["ALL", "TOP", "BOTTOM", "OUTER", "SHOES", "HAT"]


class UserProfile(BaseModel):
    gender: str | None = None
    ageGroup: str | None = None
    personalFit: str | None = None
    styles: list[str] = []
    situations: list[str] = []
    personalColor: str | None = None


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
            normalize_styles(u.styles),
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
