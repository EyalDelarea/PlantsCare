from pydantic_settings import BaseSettings

class Settings(BaseSettings):
    database_url: str = "postgresql://balcony:balcony@localhost:5432/balcony"
    redis_url: str = "redis://localhost:6379/0"
    secret_key: str = "changeme"
    access_token_expire_minutes: int = 60 * 24 * 7  # 7 days
    minio_endpoint: str = "localhost:9000"
    minio_access_key: str = "minioadmin"
    minio_secret_key: str = "minioadmin"
    minio_bucket: str = "balcony-photos"
    minio_secure: bool = False
    llm_provider: str = "claude"
    anthropic_api_key: str = ""
    openai_api_key: str = ""
    gemini_api_key: str = ""

    class Config:
        env_file = ".env"

settings = Settings()
