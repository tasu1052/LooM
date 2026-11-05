from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    app_name: str = "backend_ai"
    debug: bool = False
    host: str = "0.0.0.0"
    port: int = 8000
    # postgresql://user:pass@localhost:5432/loompostgres?sslmode=require (RDS via SSH tunnel, see backend/.env.example)
    database_url: str = ""

    # 퍼스널 컬러 진단 (S15P31A104-44). 가중치는 git 밖 — 경로만 설정으로 받는다.
    # COLOR_CHECKPOINT: ConvNeXt 12톤 체크포인트(.pth). 같은 폴더의 model_info.json 을 함께 읽는다.
    color_checkpoint: str = (
        r"C:\Users\SSAFY\Downloads\PersonalColorStudio_Windows_x64"
        r"\checkpoints\convnext_base_20261028_v1\best_model.pth"
    )
    # FACER_WEIGHTS_DIR: retinaface 검출기 + FaRL LaPa 파서 가중치 폴더
    facer_weights_dir: str = (
        r"C:\Users\SSAFY\Downloads\PersonalColorStudio_Windows_x64"
        r"\SeasonalColourClassification\.model-cache\facer"
    )
    color_device: str = "auto"  # auto | cpu | cuda

    model_config = SettingsConfigDict(env_file=".env", extra="ignore")


settings = Settings()
