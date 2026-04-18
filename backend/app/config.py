import warnings

from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", env_file_encoding="utf-8")

    database_url: str = "postgresql://balcony:balcony@localhost:5432/balcony"
    redis_url: str = "redis://localhost:6379/0"
    secret_key: str = "changeme-in-production"
    access_token_expire_minutes: int = 60 * 24 * 7
    minio_endpoint: str = "localhost:9000"
    minio_access_key: str = "minioadmin"
    minio_secret_key: str = "minioadmin"
    minio_bucket: str = "balcony-photos"
    minio_secure: bool = False
    llm_provider: str = "ollama"
    ollama_base_url: str = "http://localhost:11434"
    ollama_model: str = "gemma4:26b"
    anthropic_api_key: str = ""
    openai_api_key: str = ""
    gemini_api_key: str = ""
    gemini_model: str = "gemini-2.0-flash"
    weather_api_key: str = ""
    weather_location: str = "Tel Aviv,IL"
    source_of_truth_path: str = ""

settings = Settings()

if settings.secret_key == "changeme-in-production":
    warnings.warn(
        "secret_key is set to the insecure default 'changeme-in-production'. Set SECRET_KEY in your .env file.",
        stacklevel=2,
    )
