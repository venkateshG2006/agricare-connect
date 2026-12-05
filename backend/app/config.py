from functools import lru_cache
from pathlib import Path

from pydantic import Field
from pydantic_settings import BaseSettings, SettingsConfigDict

BACKEND_ENV_FILE = Path(__file__).resolve().parents[1] / ".env"


class Settings(BaseSettings):
    # Local Ollama server (no API key; keep it bound to localhost).
    ollama_base_url: str = "http://127.0.0.1:11434"
    ollama_chat_model: str = "qwen2.5:3b"
    ollama_embedding_model: str = "nomic-embed-text"
    ollama_timeout_seconds: float = Field(default=180, gt=0, le=900)
    ollama_num_ctx: int = Field(default=4096, ge=1024, le=32768)
    ollama_keep_alive: str = "30m"

    rag_persist_directory: Path = BACKEND_ENV_FILE.parent / "data" / "chroma"
    # Separate from the legacy Gemini collection ("agricare_knowledge"), which is kept for rollback.
    rag_collection_name: str = "agricare_knowledge_nomic"
    rag_top_k: int = Field(default=3, ge=1, le=10)
    # Cosine distance (lower = more similar). Calibrated for nomic-embed-text on the 5 ICAR PDFs:
    # on-topic best matches 0.155-0.282, off-topic 0.356-0.495.
    rag_relevance_threshold: float = Field(default=0.32, ge=0, le=2)

    model_config = SettingsConfigDict(
        env_file=BACKEND_ENV_FILE,
        env_file_encoding="utf-8",
        extra="ignore",
    )


@lru_cache
def get_settings() -> Settings:
    return Settings()
