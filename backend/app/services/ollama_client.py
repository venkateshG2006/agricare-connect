"""Minimal client for a local Ollama server, built on httpx (no extra SDK dependency).

Transport failures and timeouts propagate as the original ``httpx`` exceptions so callers
can distinguish "server unreachable / too slow" from HTTP errors and malformed responses.
"""

from dataclasses import dataclass
from typing import Any

import httpx

CONNECT_TIMEOUT_SECONDS = 5.0


class OllamaError(Exception):
    pass


class OllamaHTTPError(OllamaError):
    def __init__(self, status_code: int, message: str) -> None:
        super().__init__(f"Ollama HTTP {status_code}: {message}")
        self.status_code = status_code
        self.message = message


class OllamaResponseError(OllamaError):
    pass


@dataclass
class ChatResult:
    content: str
    done_reason: str


class OllamaClient:
    def __init__(
        self,
        base_url: str,
        timeout_seconds: float,
        keep_alive: str = "30m",
        transport: httpx.BaseTransport | None = None,
    ) -> None:
        self._keep_alive = keep_alive
        self._client = httpx.Client(
            base_url=base_url.rstrip("/"),
            timeout=httpx.Timeout(timeout_seconds, connect=CONNECT_TIMEOUT_SECONDS),
            transport=transport,
        )

    def close(self) -> None:
        self._client.close()

    def __enter__(self) -> "OllamaClient":
        return self

    def __exit__(self, *_: object) -> None:
        self.close()

    def _post(self, path: str, payload: dict[str, Any]) -> dict[str, Any]:
        response = self._client.post(path, json=payload)
        return self._json(response)

    @staticmethod
    def _json(response: httpx.Response) -> dict[str, Any]:
        if response.is_error:
            try:
                body = response.json()
                message = body.get("error") if isinstance(body, dict) else None
            except ValueError:
                message = None
            raise OllamaHTTPError(response.status_code, str(message or response.text or "no error body"))
        try:
            data = response.json()
        except ValueError as exc:
            raise OllamaResponseError("Ollama returned a non-JSON response") from exc
        if not isinstance(data, dict):
            raise OllamaResponseError("Ollama returned an unexpected response shape")
        return data

    def list_models(self) -> set[str]:
        data = self._json(self._client.get("/api/tags"))
        models = data.get("models")
        if not isinstance(models, list):
            raise OllamaResponseError("Ollama returned an unexpected model list")
        return {str(item.get("name")) for item in models if isinstance(item, dict) and item.get("name")}

    def embed(self, model: str, texts: list[str]) -> list[list[float]]:
        if not texts:
            return []
        data = self._post(
            "/api/embed",
            {"model": model, "input": texts, "keep_alive": self._keep_alive},
        )
        embeddings = data.get("embeddings")
        if not isinstance(embeddings, list) or len(embeddings) != len(texts):
            raise OllamaResponseError("Ollama returned an unexpected embedding count")
        vectors: list[list[float]] = []
        for embedding in embeddings:
            if not isinstance(embedding, list) or not embedding:
                raise OllamaResponseError("Ollama returned an empty embedding")
            vectors.append([float(value) for value in embedding])
        return vectors

    def chat(
        self,
        model: str,
        system: str,
        prompt: str,
        *,
        num_predict: int,
        num_ctx: int,
        temperature: float,
        repeat_penalty: float | None = None,
        response_schema: dict[str, Any] | None = None,
    ) -> ChatResult:
        payload: dict[str, Any] = {
            "model": model,
            "stream": False,
            "keep_alive": self._keep_alive,
            "messages": [
                {"role": "system", "content": system},
                {"role": "user", "content": prompt},
            ],
            "options": {
                "temperature": temperature,
                "num_predict": num_predict,
                "num_ctx": num_ctx,
            },
        }
        if repeat_penalty is not None:
            payload["options"]["repeat_penalty"] = repeat_penalty
        if response_schema is not None:
            payload["format"] = response_schema
        data = self._post("/api/chat", payload)
        message = data.get("message")
        content = message.get("content") if isinstance(message, dict) else None
        if not isinstance(content, str):
            raise OllamaResponseError("Ollama returned a chat response without message content")
        return ChatResult(content=content, done_reason=str(data.get("done_reason") or "unknown"))


def model_is_available(model: str, available: set[str]) -> bool:
    """Ollama lists untagged pulls as ``name:latest``."""
    return model in available or (":" not in model and f"{model}:latest" in available)
