from fastapi import FastAPI

from app.api.routes import color, health, recommend
from app.core.config import settings

app = FastAPI(title=settings.app_name, debug=settings.debug)

app.include_router(health.router)
app.include_router(recommend.router)
app.include_router(color.router)
