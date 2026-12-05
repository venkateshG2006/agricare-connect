import hashlib
import json
import re
from dataclasses import dataclass, field
from functools import lru_cache
from pathlib import Path
from typing import Any

import chromadb
from chromadb.config import Settings as ChromaSettings
from chromadb.errors import NotFoundError
from pydantic import AnyHttpUrl, BaseModel, ConfigDict, Field
from pypdf import PdfReader

from app.config import Settings
from app.schemas import AssistantSource
from app.services.ollama_client import OllamaClient

BACKEND_ROOT = Path(__file__).resolve().parents[2]
DEFAULT_MANIFEST_PATH = BACKEND_ROOT / "data" / "source_manifest.json"
DEFAULT_DOCUMENTS_DIRECTORY = BACKEND_ROOT / "data" / "documents"
EMBEDDING_BATCH_SIZE = 32
CHUNK_SIZE_CHARACTERS = 2400
CHUNK_OVERLAP_CHARACTERS = 300
# nomic-embed-text expects task prefixes (the equivalent of retrieval task types).
DOCUMENT_PREFIX = "search_document: "
QUERY_PREFIX = "search_query: "
EMBEDDING_MODEL_METADATA_KEY = "embedding_model"


class KnowledgeStoreError(Exception):
    pass


class DocumentSource(BaseModel):
    model_config = ConfigDict(extra="forbid")

    source_id: str = Field(pattern=r"^[a-z0-9_-]+$")
    filename: str = Field(min_length=1, max_length=255)
    title: str = Field(min_length=1, max_length=300)
    organization: str = Field(min_length=1, max_length=200)
    url: AnyHttpUrl


@dataclass
class RetrievedChunk:
    citation_id: str
    text: str
    source: AssistantSource


@dataclass
class _CitationGroup:
    source: AssistantSource
    excerpts: list[str] = field(default_factory=list)


@lru_cache(maxsize=4)
def _collection(persist_directory: str, collection_name: str, embedding_model: str) -> Any:
    Path(persist_directory).mkdir(parents=True, exist_ok=True)
    client = chromadb.PersistentClient(
        path=persist_directory,
        settings=ChromaSettings(anonymized_telemetry=False),
    )
    # Never pass metadata to an existing collection: an existing (e.g. legacy Gemini)
    # collection is opened read-as-is and then checked by _verify_embedding_model.
    try:
        return client.get_collection(name=collection_name)
    except NotFoundError:
        return client.create_collection(
            name=collection_name,
            metadata={"hnsw:space": "cosine", EMBEDDING_MODEL_METADATA_KEY: embedding_model},
        )


def _get_collection(settings: Settings) -> Any:
    return _collection(
        str(settings.rag_persist_directory),
        settings.rag_collection_name,
        settings.ollama_embedding_model,
    )


def _verify_embedding_model(collection: Any, settings: Settings) -> None:
    """Refuse to read or write vectors produced by a different embedding model."""
    metadata = getattr(collection, "metadata", None) or {}
    stored_model = metadata.get(EMBEDDING_MODEL_METADATA_KEY)
    if stored_model != settings.ollama_embedding_model:
        raise KnowledgeStoreError(
            f"Collection '{settings.rag_collection_name}' was built with embedding model "
            f"{stored_model or 'unknown (legacy)'}, not {settings.ollama_embedding_model}. "
            "Use a separate RAG_COLLECTION_NAME and run ingestion."
        )


def _embed_texts(
    client: OllamaClient,
    model: str,
    texts: list[str],
    prefix: str,
) -> list[list[float]]:
    if not texts:
        return []
    vectors = client.embed(model, [f"{prefix}{text}" for text in texts])
    if len(vectors) != len(texts):
        raise KnowledgeStoreError("Embedding model returned an unexpected embedding count")
    return vectors


def chunk_text(
    text: str,
    chunk_size: int = CHUNK_SIZE_CHARACTERS,
    overlap: int = CHUNK_OVERLAP_CHARACTERS,
) -> list[str]:
    if chunk_size <= 0 or overlap < 0 or overlap >= chunk_size:
        raise ValueError("chunk_size must be positive and overlap smaller than chunk_size")

    normalized = re.sub(r"\s+", " ", text).strip()
    if not normalized:
        return []

    chunks: list[str] = []
    start = 0
    while start < len(normalized):
        end = min(start + chunk_size, len(normalized))
        if end < len(normalized):
            boundary = normalized.rfind(" ", start, end)
            if boundary > start + chunk_size // 2:
                end = boundary
        chunk = normalized[start:end].strip()
        if chunk:
            chunks.append(chunk)
        if end >= len(normalized):
            break
        start = max(start + 1, end - overlap)
        while start < len(normalized) and normalized[start].isspace():
            start += 1
    return chunks


def _read_pdf_pages(pdf_path: Path) -> tuple[str, list[tuple[int, int, str]]]:
    file_hash = hashlib.sha256(pdf_path.read_bytes()).hexdigest()
    reader = PdfReader(str(pdf_path))
    page_chunks: list[tuple[int, int, str]] = []
    for page_number, page in enumerate(reader.pages, start=1):
        page_text = page.extract_text() or ""
        for chunk_index, text in enumerate(chunk_text(page_text)):
            page_chunks.append((page_number, chunk_index, text))
    if not page_chunks:
        raise ValueError(f"No extractable text found in {pdf_path.name}")
    return file_hash, page_chunks


def _load_manifest(manifest_path: Path) -> list[DocumentSource]:
    raw_entries = json.loads(manifest_path.read_text(encoding="utf-8"))
    if not isinstance(raw_entries, list) or not raw_entries:
        raise ValueError("The source manifest must contain a non-empty JSON array")
    entries = [DocumentSource.model_validate(item) for item in raw_entries]
    filenames = [entry.filename for entry in entries]
    source_ids = [entry.source_id for entry in entries]
    if len(set(filenames)) != len(filenames) or len(set(source_ids)) != len(source_ids):
        raise ValueError("The source manifest contains duplicate filenames or source IDs")
    for entry in entries:
        if Path(entry.filename).name != entry.filename or Path(entry.filename).suffix.lower() != ".pdf":
            raise ValueError(f"Manifest filename must be a local PDF filename: {entry.filename}")
    return entries


def ingest_documents(
    client: OllamaClient,
    settings: Settings,
    manifest_path: Path = DEFAULT_MANIFEST_PATH,
    documents_directory: Path = DEFAULT_DOCUMENTS_DIRECTORY,
) -> int:
    entries = _load_manifest(manifest_path)
    collection = _get_collection(settings)
    _verify_embedding_model(collection, settings)
    total_chunks = 0

    for entry in entries:
        pdf_path = documents_directory / entry.filename
        if not pdf_path.is_file():
            raise FileNotFoundError(
                f"Missing PDF for source {entry.source_id}: {pdf_path}"
            )
        file_hash, page_chunks = _read_pdf_pages(pdf_path)
        chunk_ids = [
            f"{entry.source_id}-p{page_number}-c{chunk_index}"
            for page_number, chunk_index, _ in page_chunks
        ]
        texts = [text for _, _, text in page_chunks]
        vectors: list[list[float]] = []
        for offset in range(0, len(texts), EMBEDDING_BATCH_SIZE):
            vectors.extend(
                _embed_texts(
                    client,
                    settings.ollama_embedding_model,
                    texts[offset : offset + EMBEDDING_BATCH_SIZE],
                    DOCUMENT_PREFIX,
                )
            )

        metadatas = [
            {
                "source_id": entry.source_id,
                "title": entry.title,
                "organization": entry.organization,
                "url": str(entry.url),
                "page": page_number,
                "chunk_index": chunk_index,
                "document_sha256": file_hash,
            }
            for page_number, chunk_index, _ in page_chunks
        ]
        existing = collection.get(
            where={"source_id": entry.source_id},
            include=["metadatas"],
        )
        current_ids = set(chunk_ids)
        stale_ids = [
            chunk_id for chunk_id in existing["ids"] if chunk_id not in current_ids
        ]
        collection.upsert(
            ids=chunk_ids,
            documents=texts,
            metadatas=metadatas,
            embeddings=vectors,
        )
        if stale_ids:
            collection.delete(ids=stale_ids)
        total_chunks += len(chunk_ids)

    return total_chunks


def retrieve_relevant_chunks(
    client: OllamaClient,
    settings: Settings,
    query: str,
) -> list[RetrievedChunk]:
    collection = _get_collection(settings)
    _verify_embedding_model(collection, settings)
    document_count = collection.count()
    if document_count == 0:
        return []

    query_vector = _embed_texts(
        client,
        settings.ollama_embedding_model,
        [query],
        QUERY_PREFIX,
    )[0]
    results = collection.query(
        query_embeddings=[query_vector],
        n_results=min(settings.rag_top_k, document_count),
        include=["documents", "metadatas", "distances"],
    )
    ids = results.get("ids", [[]])[0]
    documents = results.get("documents", [[]])[0]
    metadatas = results.get("metadatas", [[]])[0]
    distances = results.get("distances", [[]])[0]

    groups: dict[tuple[str, int | None], _CitationGroup] = {}
    for document_id, text, metadata, distance in zip(
        ids,
        documents,
        metadatas,
        distances,
        strict=True,
    ):
        if distance is None or float(distance) > settings.rag_relevance_threshold:
            continue
        if not isinstance(text, str) or not text.strip() or not isinstance(metadata, dict):
            raise KnowledgeStoreError(f"Invalid stored document chunk: {document_id}")

        source_id = metadata.get("source_id")
        title = metadata.get("title")
        organization = metadata.get("organization")
        url = metadata.get("url")
        page_value = metadata.get("page")
        if not all(isinstance(value, str) and value for value in (source_id, title, organization, url)):
            raise KnowledgeStoreError(f"Missing source metadata for chunk: {document_id}")
        if page_value is not None and not isinstance(page_value, int):
            raise KnowledgeStoreError(f"Invalid page metadata for chunk: {document_id}")

        key = (source_id, page_value)
        if key not in groups:
            citation_id = f"S{len(groups) + 1}"
            groups[key] = _CitationGroup(
                source=AssistantSource(
                    id=citation_id,
                    title=title,
                    organization=organization,
                    url=url,
                    page=page_value,
                )
            )
        groups[key].excerpts.append(text.strip())

    return [
        RetrievedChunk(
            citation_id=group.source.id,
            text="\n".join(group.excerpts),
            source=group.source,
        )
        for group in groups.values()
    ]
