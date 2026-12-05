import unittest
from types import SimpleNamespace
from unittest.mock import patch

import json

from fastapi.testclient import TestClient
import httpx

from app.config import Settings
from app.main import app
from app.services.assistant import SYSTEM_INSTRUCTION
from app.services.ollama_client import ChatResult, OllamaHTTPError


def make_settings(**overrides: object) -> Settings:
    values: dict[str, object] = {"_env_file": None, "ollama_chat_model": "test-model"}
    values.update(overrides)
    return Settings(**values)


def chat_json(answer: str, citations: list[str] | None = None, done_reason: str = "stop") -> ChatResult:
    payload: dict[str, object] = {"answer": answer}
    if citations is not None:
        payload["citations"] = citations
    return ChatResult(content=json.dumps(payload), done_reason=done_reason)


class AgriCareApiTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls) -> None:
        cls.client = TestClient(app)

    def setUp(self) -> None:
        retrieval = patch(
            "app.services.assistant.retrieve_relevant_chunks",
            return_value=[],
        )
        retrieval.start()
        self.addCleanup(retrieval.stop)

    def test_health(self) -> None:
        response = self.client.get("/api/health")
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.json(), {"status": "ok"})

    def test_frontend_crop_contract_returns_top_three_expected_fields(self) -> None:
        response = self.client.get("/api/v1/crops/recommendations?soil=Red")
        self.assertEqual(response.status_code, 200)
        crops = response.json()
        self.assertEqual(len(crops), 3)
        expected = {
            "id", "name", "emoji", "seasons", "score", "waterNeed", "waterMm",
            "durationDays", "yieldQtlAcre", "pricePerQtl", "costPerAcre",
            "soils", "kc", "note",
        }
        self.assertTrue(expected.issubset(crops[0]))
        self.assertTrue(all(0 <= crop["score"] <= 100 for crop in crops))
        self.assertIn("Illustrative demo", crops[0]["note"])

    def test_post_crop_alias_accepts_profile_fields(self) -> None:
        response = self.client.post(
            "/api/crops/recommend",
            json={"soil": "Black", "season": "Rabi", "waterSource": "Scarce"},
        )
        self.assertEqual(response.status_code, 200)
        self.assertEqual(len(response.json()), 3)

    def test_crop_recommendation_rejects_unknown_soil(self) -> None:
        response = self.client.get("/api/v1/crops/recommendations?soil=Volcanic")
        self.assertEqual(response.status_code, 422)

    def test_water_calculation_matches_documented_formula(self) -> None:
        response = self.client.post(
            "/api/water/calculate",
            json={
                "crop_id": "maize",
                "areaAcres": 2,
                "referenceEt0MmDay": 4.5,
                "irrigationMethod": "Drip",
                "rainfallMmWeek": 0,
                "soil": "Red",
            },
        )
        self.assertEqual(response.status_code, 200)
        data = response.json()
        expected = (4.5 * 1.15 * 7 / 0.9) * 2 * 4.04686
        self.assertAlmostEqual(data["water_kl_week"], expected, places=2)
        self.assertEqual(data["sessions_per_week"], 3)

    def test_water_calculation_rejects_invalid_area_and_crop(self) -> None:
        payload = {
            "crop_id": "not-a-crop",
            "areaAcres": -1,
            "referenceEt0MmDay": 4.5,
            "irrigationMethod": "Drip",
        }
        response = self.client.post("/api/water/calculate", json=payload)
        self.assertEqual(response.status_code, 422)

    def test_profit_estimate_uses_supplied_inputs(self) -> None:
        response = self.client.post(
            "/api/profit/estimate",
            json={
                "cropName": "Maize",
                "areaAcres": 2,
                "yieldQtlPerAcre": 10,
                "sellingPriceInrPerQtl": 2000,
                "costsPerAcre": {
                    "seeds": 1000,
                    "fertiliser": 2000,
                    "labour": 3000,
                    "water": 500,
                    "other": 500,
                },
            },
        )
        self.assertEqual(response.status_code, 200)
        data = response.json()
        self.assertEqual(data["total_cost_inr"], 14000)
        self.assertEqual(data["estimated_revenue_inr"], 40000)
        self.assertEqual(data["estimated_profit_inr"], 26000)
        self.assertEqual(data["break_even_price_inr_per_qtl"], 700)

    def test_profit_estimate_rejects_negative_values(self) -> None:
        response = self.client.post(
            "/api/profit/estimate",
            json={
                "cropName": "Maize",
                "areaAcres": 1,
                "yieldQtlPerAcre": 10,
                "sellingPriceInrPerQtl": 2000,
                "costsPerAcre": {
                    "seeds": -1,
                    "fertiliser": 0,
                    "labour": 0,
                    "water": 0,
                    "other": 0,
                },
            },
        )
        self.assertEqual(response.status_code, 422)

    def test_assistant_matches_both_frontend_and_unversioned_routes(self) -> None:
        settings = make_settings(ollama_base_url="http://ollama.test:11434", ollama_timeout_seconds=99)
        with (
            patch("app.services.assistant.get_settings", return_value=settings),
            patch("app.services.assistant.OllamaClient") as client_factory,
        ):
            client_factory.return_value.chat.return_value = chat_json(
                "General crop guidance from the mocked model."
            )
            for path in ("/api/v1/assistant/chat", "/api/assistant/chat"):
                with self.subTest(path=path):
                    response = self.client.post(path, json={"message": "How do I care for maize?"})
                    self.assertEqual(response.status_code, 200)
                    self.assertEqual(
                        response.json(),
                        {
                            "reply": "General crop guidance from the mocked model.",
                            "sources": [],
                        },
                    )

        calls = client_factory.return_value.chat.call_args_list
        self.assertEqual(len(calls), 2)
        for call in calls:
            model, system, prompt = call.args
            self.assertEqual(model, "test-model")
            self.assertEqual(system, SYSTEM_INSTRUCTION)
            self.assertTrue(prompt.startswith("How do I care for maize?"))
            self.assertIn("Do not include citations.", prompt)
            self.assertEqual(call.kwargs["num_predict"], 512)
            self.assertEqual(call.kwargs["num_ctx"], 4096)
            self.assertEqual(call.kwargs["temperature"], 0.2)
            self.assertEqual(call.kwargs["repeat_penalty"], 1.15)
            # No retrieved excerpts: the schema has no citations field at all.
            self.assertEqual(call.kwargs["response_schema"]["required"], ["answer"])
            self.assertNotIn("citations", call.kwargs["response_schema"]["properties"])
        self.assertEqual(client_factory.call_args.args[0], "http://ollama.test:11434")
        self.assertEqual(client_factory.call_args.args[1], 99)
        client_factory.return_value.close.assert_called()

    def test_assistant_retries_length_limit_and_returns_complete_retry(self) -> None:
        complete_text = (
            "Drip irrigation delivers water to the root zone of plants. "
            "This can reduce water loss when the system is properly maintained."
        )
        with (
            patch("app.services.assistant.get_settings", return_value=make_settings()),
            patch("app.services.assistant.OllamaClient") as client_factory,
            self.assertLogs("app.services.assistant", level="INFO") as captured,
        ):
            client_factory.return_value.chat.side_effect = [
                chat_json("Drip irrigation delivers water to the root zone of plants drop by", done_reason="length"),
                chat_json(complete_text),
            ]
            response = self.client.post("/api/v1/assistant/chat", json={"message": "Explain drip irrigation."})

        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.json(), {"reply": complete_text, "sources": []})
        calls = client_factory.return_value.chat.call_args_list
        self.assertEqual(len(calls), 2)
        self.assertEqual(calls[0].kwargs["num_predict"], 512)
        self.assertEqual(calls[1].kwargs["num_predict"], 1024)
        self.assertIn("done_reason=length", "\n".join(captured.output))
        self.assertIn("done_reason=stop", "\n".join(captured.output))

    def test_assistant_retries_sentence_truncated_response_even_if_stop_reason(self) -> None:
        complete_text = "Drip irrigation delivers water directly to plant roots. It can reduce water loss."
        with (
            patch("app.services.assistant.get_settings", return_value=make_settings()),
            patch("app.services.assistant.OllamaClient") as client_factory,
        ):
            client_factory.return_value.chat.side_effect = [
                chat_json("Drip irrigation delivers water directly to plant roots drop by"),
                chat_json(complete_text),
            ]
            response = self.client.post("/api/v1/assistant/chat", json={"message": "Explain drip irrigation."})

        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.json(), {"reply": complete_text, "sources": []})
        calls = client_factory.return_value.chat.call_args_list
        self.assertEqual(len(calls), 2)
        self.assertEqual(calls[1].kwargs["num_predict"], 1024)

    def test_assistant_retries_truncated_json(self) -> None:
        complete_text = "Mulching keeps soil moist for longer."
        with (
            patch("app.services.assistant.get_settings", return_value=make_settings()),
            patch("app.services.assistant.OllamaClient") as client_factory,
        ):
            client_factory.return_value.chat.side_effect = [
                ChatResult(content='{"answer": "Mulching keeps soil', done_reason="length"),
                chat_json(complete_text),
            ]
            response = self.client.post("/api/v1/assistant/chat", json={"message": "Does mulching help?"})

        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.json(), {"reply": complete_text, "sources": []})
        self.assertEqual(client_factory.return_value.chat.call_count, 2)

    def test_assistant_does_not_return_text_still_truncated_at_retry_limit(self) -> None:
        incomplete = chat_json("This response is still incomplete", done_reason="length")
        with (
            patch("app.services.assistant.get_settings", return_value=make_settings()),
            patch("app.services.assistant.OllamaClient") as client_factory,
        ):
            client_factory.return_value.chat.side_effect = [incomplete, incomplete]
            response = self.client.post("/api/v1/assistant/chat", json={"message": "Explain drip irrigation."})

        self.assertEqual(response.status_code, 502)
        self.assertNotIn("This response is still incomplete", response.text)

    def test_assistant_includes_only_supplied_farm_context(self) -> None:
        with (
            patch("app.services.assistant.get_settings", return_value=make_settings()),
            patch("app.services.assistant.OllamaClient") as client_factory,
        ):
            client_factory.return_value.chat.return_value = chat_json("Consider locally suitable practices.")
            response = self.client.post(
                "/api/v1/assistant/chat",
                json={
                    "message": "What should I consider?",
                    "farm_context": {
                        "soil": "Red",
                        "areaAcres": 6.5,
                        "location": "Tumakuru, Karnataka",
                        "crop": "Ragi",
                    },
                },
            )

        self.assertEqual(response.status_code, 200)
        prompt = client_factory.return_value.chat.call_args.args[2]
        self.assertIn("soil: Red", prompt)
        self.assertIn("areaAcres: 6.5", prompt)
        self.assertIn("location: Tumakuru, Karnataka", prompt)
        self.assertIn("crop: Ragi", prompt)
        self.assertIn("What should I consider?", prompt)

    def _retrieved_s1(self):
        from app.schemas import AssistantSource
        from app.services.knowledge import RetrievedChunk

        source = AssistantSource(
            id="S1",
            title="ICAR irrigation guide",
            organization="Indian Council of Agricultural Research",
            url="https://icar.gov.in/example.pdf",
            page=8,
        )
        return [RetrievedChunk(citation_id="S1", text="Page excerpt from the indexed document.", source=source)]

    S1_SOURCE = {
        "id": "S1",
        "title": "ICAR irrigation guide",
        "organization": "Indian Council of Agricultural Research",
        "url": "https://icar.gov.in/example.pdf",
        "page": 8,
    }

    def test_assistant_validates_citations_and_returns_retrieved_metadata(self) -> None:
        generated = chat_json(
            "Use the recommended method. [S1] Unsupported claim. [S9] "
            "Mixed citation. [S1, S9] Unsupported combined citation. [S1, S2]",
            citations=["S1"],
        )
        with (
            patch("app.services.assistant.get_settings", return_value=make_settings()),
            patch("app.services.assistant.retrieve_relevant_chunks", return_value=self._retrieved_s1()),
            patch("app.services.assistant.OllamaClient") as client_factory,
        ):
            client_factory.return_value.chat.return_value = generated
            response = self.client.post("/api/v1/assistant/chat", json={"message": "How can I irrigate efficiently?"})

        self.assertEqual(response.status_code, 200)
        self.assertEqual(
            response.json(),
            {
                "reply": (
                    "Use the recommended method. [S1] Unsupported claim. "
                    "Mixed citation. [S1] Unsupported combined citation. [S1]"
                ),
                "sources": [self.S1_SOURCE],
            },
        )
        call = client_factory.return_value.chat.call_args
        prompt = call.args[2]
        self.assertIn("[S1]", prompt)
        self.assertIn("Page excerpt from the indexed document.", prompt)
        self.assertIn('"citations"', prompt)
        schema = call.kwargs["response_schema"]
        self.assertEqual(schema["required"], ["answer", "citations"])
        self.assertEqual(schema["properties"]["citations"]["items"]["enum"], ["S1"])

    def test_assistant_adds_inline_marker_for_structured_citation(self) -> None:
        with (
            patch("app.services.assistant.get_settings", return_value=make_settings()),
            patch("app.services.assistant.retrieve_relevant_chunks", return_value=self._retrieved_s1()),
            patch("app.services.assistant.OllamaClient") as client_factory,
        ):
            client_factory.return_value.chat.return_value = chat_json(
                "Drip irrigation saves water.", citations=["S1", "S7"]
            )
            response = self.client.post("/api/v1/assistant/chat", json={"message": "How can I save water?"})

        self.assertEqual(response.status_code, 200)
        # S1 is appended inline so the frontend can link it; the unretrieved S7 is removed.
        self.assertEqual(
            response.json(),
            {"reply": "Drip irrigation saves water. [S1]", "sources": [self.S1_SOURCE]},
        )

    def test_assistant_returns_no_sources_when_model_cites_nothing(self) -> None:
        with (
            patch("app.services.assistant.get_settings", return_value=make_settings()),
            patch("app.services.assistant.retrieve_relevant_chunks", return_value=self._retrieved_s1()),
            patch("app.services.assistant.OllamaClient") as client_factory,
        ):
            client_factory.return_value.chat.return_value = chat_json("General guidance only.", citations=[])
            response = self.client.post("/api/v1/assistant/chat", json={"message": "Any tips?"})

        self.assertEqual(response.json(), {"reply": "General guidance only.", "sources": []})

    def test_assistant_retrieval_failure_is_not_treated_as_no_hits(self) -> None:
        with (
            patch("app.services.assistant.get_settings", return_value=make_settings()),
            patch(
                "app.services.assistant.retrieve_relevant_chunks",
                side_effect=RuntimeError("private database detail"),
            ),
            patch("app.services.assistant.OllamaClient") as client_factory,
        ):
            response = self.client.post("/api/v1/assistant/chat", json={"message": "How can I manage irrigation?"})

        self.assertEqual(response.status_code, 502)
        self.assertEqual(
            response.json()["detail"],
            "Assistant service is temporarily unavailable. Please try again later.",
        )
        self.assertNotIn("private database detail", response.text)
        client_factory.return_value.chat.assert_not_called()

    def test_assistant_removes_citations_when_retrieval_has_no_sources(self) -> None:
        with (
            patch("app.services.assistant.get_settings", return_value=make_settings()),
            patch("app.services.assistant.OllamaClient") as client_factory,
        ):
            client_factory.return_value.chat.return_value = chat_json(
                "General guidance with an unsupported citation. [S1]", citations=["S1"]
            )
            response = self.client.post("/api/assistant/chat", json={"message": "How do I choose a laptop for college?"})

        self.assertEqual(response.status_code, 200)
        self.assertEqual(
            response.json(),
            {"reply": "General guidance with an unsupported citation.", "sources": []},
        )

    def test_assistant_rejects_missing_configuration_without_calling_provider(self) -> None:
        for field in ("ollama_base_url", "ollama_chat_model", "ollama_embedding_model"):
            with self.subTest(field=field):
                with (
                    patch("app.services.assistant.get_settings", return_value=make_settings(**{field: "  "})),
                    patch("app.services.assistant.OllamaClient") as client_factory,
                ):
                    response = self.client.post("/api/v1/assistant/chat", json={"message": "How do I care for maize?"})

                self.assertEqual(response.status_code, 503)
                self.assertEqual(response.json()["detail"], "Assistant service is not configured.")
                client_factory.assert_not_called()

    def test_assistant_maps_provider_errors_without_provider_details(self) -> None:
        unavailable = "Assistant service is temporarily unavailable. Please try again later."
        cases = (
            (
                OllamaHTTPError(429, "private provider detail"),
                429,
                (
                    "AI assistant is temporarily unavailable because the AI service has "
                    "reached its usage limit. Please try again later."
                ),
            ),
            (httpx.ReadTimeout("private timeout detail"), 504, "Assistant response timed out. Please try again."),
            (OllamaHTTPError(504, "private deadline detail"), 504, "Assistant response timed out. Please try again."),
            (OllamaHTTPError(503, "private server busy detail"), 502, unavailable),
            (OllamaHTTPError(404, "private model not found detail"), 502, unavailable),
            (httpx.ConnectError("private connection refused detail"), 502, unavailable),
        )
        for provider_error, expected_status, expected_detail in cases:
            with self.subTest(error=type(provider_error).__name__, expected_status=expected_status):
                with (
                    patch("app.services.assistant.get_settings", return_value=make_settings()),
                    patch("app.services.assistant.OllamaClient") as client_factory,
                ):
                    client_factory.return_value.chat.side_effect = provider_error
                    response = self.client.post("/api/v1/assistant/chat", json={"message": "How do I care for maize?"})

                self.assertEqual(response.status_code, expected_status)
                self.assertEqual(response.json(), {"detail": expected_detail})
                self.assertNotIn("private", response.text)
                # Errors are never retried and never replaced by mock/demo replies.
                self.assertEqual(client_factory.return_value.chat.call_count, 1)

    def test_assistant_logs_provider_status_and_redacted_message(self) -> None:
        provider_error = OllamaHTTPError(
            404,
            "model 'missing-model' not found. Authorization: Bearer hidden-token api_key=abc123secret",
        )
        with (
            patch("app.services.assistant.get_settings", return_value=make_settings(ollama_chat_model="missing-model")),
            patch("app.services.assistant.OllamaClient") as client_factory,
            self.assertLogs("app.services.assistant", level="ERROR") as captured,
        ):
            client_factory.return_value.chat.side_effect = provider_error
            response = self.client.post("/api/v1/assistant/chat", json={"message": "What should I grow?"})

        self.assertEqual(response.status_code, 502)
        log_output = "\n".join(captured.output)
        self.assertIn("class=OllamaHTTPError", log_output)
        self.assertIn("status_code=404", log_output)
        self.assertIn("not found", log_output)
        self.assertIn("ollama pull", log_output)
        self.assertNotIn("hidden-token", log_output)
        self.assertNotIn("abc123secret", log_output)

    def test_assistant_context_validation_rejects_invalid_area(self) -> None:
        response = self.client.post(
            "/api/v1/assistant/chat",
            json={
                "message": "What should I grow?",
                "farm_context": {"areaAcres": 0},
            },
        )
        self.assertEqual(response.status_code, 422)

    def test_assistant_rejects_blank_message(self) -> None:
        response = self.client.post("/api/v1/assistant/chat", json={"message": "   "})
        self.assertEqual(response.status_code, 422)

    def test_ollama_defaults_match_migration_plan(self) -> None:
        settings = Settings(_env_file=None)
        self.assertEqual(settings.ollama_chat_model, "qwen2.5:3b")
        self.assertEqual(settings.ollama_embedding_model, "nomic-embed-text")
        self.assertEqual(settings.ollama_base_url, "http://127.0.0.1:11434")
        self.assertEqual(settings.rag_collection_name, "agricare_knowledge_nomic")
        self.assertNotEqual(settings.rag_collection_name, "agricare_knowledge")

    def test_cors_allows_local_nextjs_origin(self) -> None:
        response = self.client.options(
            "/api/health",
            headers={
                "Origin": "http://localhost:3000",
                "Access-Control-Request-Method": "GET",
            },
        )
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.headers.get("access-control-allow-origin"), "http://localhost:3000")


if __name__ == "__main__":
    unittest.main()
