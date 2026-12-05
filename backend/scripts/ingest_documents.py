import logging
import sys

import httpx

from app.config import get_settings
from app.services.knowledge import KnowledgeStoreError, ingest_documents
from app.services.ollama_client import OllamaClient, OllamaError, model_is_available

logger = logging.getLogger("agricare.ingestion")


def main() -> int:
    settings = get_settings()
    client = OllamaClient(
        settings.ollama_base_url,
        settings.ollama_timeout_seconds,
        settings.ollama_keep_alive,
    )
    try:
        try:
            available = client.list_models()
        except httpx.TransportError:
            logger.error(
                "Ollama is not reachable at %s. Start Ollama and retry; no documents were ingested.",
                settings.ollama_base_url,
            )
            return 1
        if not model_is_available(settings.ollama_embedding_model, available):
            logger.error(
                "Embedding model %s is not pulled. Run: ollama pull %s",
                settings.ollama_embedding_model,
                settings.ollama_embedding_model,
            )
            return 1

        logger.info(
            "Embedding documents with %s into collection '%s'.",
            settings.ollama_embedding_model,
            settings.rag_collection_name,
        )
        chunk_count = ingest_documents(client, settings)
    except FileNotFoundError as exc:
        logger.error("%s", exc)
        return 1
    except KnowledgeStoreError as exc:
        logger.error("%s", exc)
        return 1
    except (OllamaError, httpx.HTTPError) as exc:
        logger.error("Ollama embedding request failed (%s): %s", type(exc).__name__, exc)
        return 1
    except Exception as exc:
        logger.error("Document ingestion failed (exception class: %s).", type(exc).__name__)
        return 1
    finally:
        client.close()

    logger.info("Ingested or updated %s page-aware chunks.", chunk_count)
    return 0


if __name__ == "__main__":
    logging.basicConfig(level=logging.INFO, stream=sys.stdout)
    raise SystemExit(main())
