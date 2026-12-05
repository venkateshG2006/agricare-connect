import json
import tempfile
import unittest
from pathlib import Path
from types import SimpleNamespace
from unittest.mock import Mock, patch

from app.config import Settings
from app.services.knowledge import (
    KnowledgeStoreError,
    _collection,
    chunk_text,
    ingest_documents,
    retrieve_relevant_chunks,
)


class FakeCollection:
    def __init__(self, embedding_model: str | None = "nomic-embed-text") -> None:
        self.metadata = {"hnsw:space": "cosine"}
        if embedding_model is not None:
            self.metadata["embedding_model"] = embedding_model
        self.records: dict[str, dict[str, object]] = {}
        self.query_result: dict[str, list[list[object]]] | None = None

    def count(self) -> int:
        return len(self.records)

    def get(self, where: dict[str, str], include: list[str]) -> dict[str, list]:
        ids = [
            record_id
            for record_id, record in self.records.items()
            if record["metadata"]["source_id"] == where["source_id"]
        ]
        return {"ids": ids}

    def upsert(
        self,
        ids: list[str],
        documents: list[str],
        metadatas: list[dict[str, object]],
        embeddings: list[list[float]],
    ) -> None:
        for record_id, document, metadata, embedding in zip(
            ids,
            documents,
            metadatas,
            embeddings,
            strict=True,
        ):
            self.records[record_id] = {
                "document": document,
                "metadata": metadata,
                "embedding": embedding,
            }

    def delete(self, ids: list[str]) -> None:
        for record_id in ids:
            self.records.pop(record_id, None)

    def query(self, **kwargs: object) -> dict[str, list[list[object]]]:
        if self.query_result is None:
            raise AssertionError("query_result was not configured for this test")
        return self.query_result


def fake_embedding_client() -> SimpleNamespace:
    def embed(model: str, texts: list[str]) -> list[list[float]]:
        return [[float(len(text)), 1.0] for text in texts]

    return SimpleNamespace(embed=Mock(side_effect=embed))


class KnowledgeServiceTests(unittest.TestCase):
    def test_chunk_text_overlaps_and_normalizes_whitespace(self) -> None:
        text = "one two three four five six seven eight nine ten"
        chunks = chunk_text(text, chunk_size=20, overlap=5)

        self.assertGreater(len(chunks), 1)
        self.assertTrue(all("\n" not in chunk for chunk in chunks))
        self.assertIn(chunks[0].split()[-1], chunks[1].split()[:2])

    def test_ingestion_is_repeatable_and_keeps_page_metadata(self) -> None:
        with tempfile.TemporaryDirectory() as temp_dir:
            root = Path(temp_dir)
            documents_dir = root / "documents"
            documents_dir.mkdir()
            (documents_dir / "icar.pdf").write_bytes(b"%PDF-test")
            manifest_path = root / "manifest.json"
            manifest_path.write_text(
                json.dumps(
                    [
                        {
                            "source_id": "icar_irrigation",
                            "filename": "icar.pdf",
                            "title": "ICAR irrigation document",
                            "organization": "ICAR",
                            "url": "https://icar.gov.in/irrigation.pdf",
                        }
                    ]
                ),
                encoding="utf-8",
            )
            settings = Settings(
                _env_file=None,
                rag_persist_directory=root / "chroma",
            )
            collection = FakeCollection()
            client = fake_embedding_client()
            reader = SimpleNamespace(
                pages=[
                    SimpleNamespace(extract_text=lambda: "First page irrigation text."),
                    SimpleNamespace(extract_text=lambda: "Second page soil text."),
                ]
            )
            with (
                patch("app.services.knowledge._get_collection", return_value=collection),
                patch("app.services.knowledge.PdfReader", return_value=reader),
            ):
                first_count = ingest_documents(
                    client,
                    settings,
                    manifest_path=manifest_path,
                    documents_directory=documents_dir,
                )
                second_count = ingest_documents(
                    client,
                    settings,
                    manifest_path=manifest_path,
                    documents_directory=documents_dir,
                )

        self.assertEqual(first_count, 2)
        self.assertEqual(second_count, 2)
        self.assertEqual(len(collection.records), 2)
        self.assertEqual(collection.records["icar_irrigation-p1-c0"]["metadata"]["page"], 1)
        self.assertEqual(collection.records["icar_irrigation-p2-c0"]["metadata"]["page"], 2)
        self.assertEqual(client.embed.call_count, 2)
        model, texts = client.embed.call_args.args
        self.assertEqual(model, "nomic-embed-text")
        self.assertTrue(all(text.startswith("search_document: ") for text in texts))
        # Stored documents keep the original text without the task prefix.
        self.assertEqual(
            collection.records["icar_irrigation-p1-c0"]["document"],
            "First page irrigation text.",
        )
        self.assertEqual(
            collection.records["icar_irrigation-p1-c0"]["metadata"]["source_id"],
            "icar_irrigation",
        )

    def test_empty_collection_returns_no_chunks_without_embedding(self) -> None:
        collection = FakeCollection()
        client = fake_embedding_client()
        settings = Settings(_env_file=None)
        with patch("app.services.knowledge._get_collection", return_value=collection):
            chunks = retrieve_relevant_chunks(client, settings, "soil health")

        self.assertEqual(chunks, [])
        client.embed.assert_not_called()

    def test_retrieval_applies_threshold_and_preserves_source_fields(self) -> None:
        collection = FakeCollection()
        collection.records = {
            "good": {"document": "relevant", "metadata": {}, "embedding": [1.0]},
            "bad": {"document": "irrelevant", "metadata": {}, "embedding": [2.0]},
        }
        collection.query_result = {
            "ids": [["good", "bad"]],
            "documents": [["Relevant irrigation excerpt.", "Unrelated excerpt."]],
            "metadatas": [
                [
                    {
                        "source_id": "icar_irrigation",
                        "title": "ICAR irrigation document",
                        "organization": "ICAR",
                        "url": "https://icar.gov.in/irrigation.pdf",
                        "page": 12,
                    },
                    {
                        "source_id": "icar_soil",
                        "title": "ICAR soil document",
                        "organization": "ICAR",
                        "url": "https://icar.gov.in/soil.pdf",
                        "page": 2,
                    },
                ]
            ],
            "distances": [[0.2, 0.8]],
        }
        settings = Settings(_env_file=None, rag_relevance_threshold=0.5)
        client = fake_embedding_client()
        with patch("app.services.knowledge._get_collection", return_value=collection):
            chunks = retrieve_relevant_chunks(client, settings, "drip irrigation")

        self.assertEqual(len(chunks), 1)
        self.assertEqual(chunks[0].citation_id, "S1")
        self.assertEqual(chunks[0].text, "Relevant irrigation excerpt.")
        self.assertEqual(chunks[0].source.title, "ICAR irrigation document")
        self.assertEqual(chunks[0].source.page, 12)
        self.assertEqual(client.embed.call_args.args[1], ["search_query: drip irrigation"])

    def test_embedding_failure_is_not_treated_as_empty_retrieval(self) -> None:
        collection = FakeCollection()
        collection.records["stored"] = {
            "document": "existing",
            "metadata": {},
            "embedding": [1.0],
        }
        client = SimpleNamespace(embed=Mock(side_effect=RuntimeError("embedding unavailable")))
        settings = Settings(_env_file=None)
        with (
            patch("app.services.knowledge._get_collection", return_value=collection),
            self.assertRaisesRegex(RuntimeError, "embedding unavailable"),
        ):
            retrieve_relevant_chunks(client, settings, "water management")


    def test_retrieval_refuses_collection_from_another_embedding_model(self) -> None:
        for stored_model in (None, "gemini-embedding-001"):
            with self.subTest(stored_model=stored_model):
                collection = FakeCollection(embedding_model=stored_model)
                collection.records["legacy"] = {"document": "x", "metadata": {}, "embedding": [1.0]}
                client = fake_embedding_client()
                with (
                    patch("app.services.knowledge._get_collection", return_value=collection),
                    self.assertRaisesRegex(KnowledgeStoreError, "embedding model"),
                ):
                    retrieve_relevant_chunks(client, Settings(_env_file=None), "soil")
                client.embed.assert_not_called()

    def test_ingestion_refuses_legacy_collection_without_writing(self) -> None:
        collection = FakeCollection(embedding_model=None)
        collection.upsert = Mock()
        collection.delete = Mock()
        client = fake_embedding_client()
        with (
            patch("app.services.knowledge._get_collection", return_value=collection),
            self.assertRaises(KnowledgeStoreError),
        ):
            ingest_documents(client, Settings(_env_file=None))
        client.embed.assert_not_called()
        collection.upsert.assert_not_called()
        collection.delete.assert_not_called()

    def test_real_chroma_legacy_collection_is_left_unchanged(self) -> None:
        import chromadb
        from chromadb.config import Settings as ChromaSettings

        with tempfile.TemporaryDirectory(ignore_cleanup_errors=True) as temp_dir:
            client = chromadb.PersistentClient(
                path=temp_dir, settings=ChromaSettings(anonymized_telemetry=False)
            )
            legacy = client.create_collection("legacy_gemini", metadata={"hnsw:space": "cosine"})
            legacy.add(ids=["old-1"], documents=["old"], embeddings=[[0.1, 0.2, 0.3]])

            _collection.cache_clear()
            pointed_at_legacy = Settings(
                _env_file=None,
                rag_persist_directory=Path(temp_dir),
                rag_collection_name="legacy_gemini",
            )
            with self.assertRaises(KnowledgeStoreError):
                retrieve_relevant_chunks(fake_embedding_client(), pointed_at_legacy, "soil")

            fresh = Settings(
                _env_file=None,
                rag_persist_directory=Path(temp_dir),
                rag_collection_name="fresh_nomic",
            )
            self.assertEqual(retrieve_relevant_chunks(fake_embedding_client(), fresh, "soil"), [])
            _collection.cache_clear()

            reopened = client.get_collection("legacy_gemini")
            self.assertEqual(reopened.count(), 1)
            self.assertEqual(reopened.metadata, {"hnsw:space": "cosine"})
            self.assertEqual(
                client.get_collection("fresh_nomic").metadata["embedding_model"],
                "nomic-embed-text",
            )


if __name__ == "__main__":
    unittest.main()
