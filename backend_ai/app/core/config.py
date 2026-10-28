from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    app_name: str = "backend_ai"
    debug: bool = False
    host: str = "0.0.0.0"
    port: int = 8000
    # postgresql://user:pass@localhost:5432/loompostgres?sslmode=require (RDS via SSH tunnel, see backend/.env.example)
    database_url: str = ""

    model_config = SettingsConfigDict(env_file=".env", extra="ignore")


settings = Settings()
