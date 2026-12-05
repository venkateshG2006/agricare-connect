import json
import unittest

import httpx

from app.services.ollama_client import (
    OllamaClient,
    OllamaHTTPError,
    OllamaResponseError,
    model_is_available,
)


def client_with(handler) -> tuple[OllamaClient, list[httpx.Request]]:
    requests: list[httpx.Request] = []

    def record(request: httpx.Request) -> httpx.Response:
        requests.append(request)
        return handler(request)

    client = OllamaClient("http://ollama.test:11434/", 30, "10m", transport=httpx.MockTransport(record))
    return client, requests


class OllamaClientTests(unittest.TestCase):
    def test_embed_sends_batch_and_parses_vectors(self) -> None:
        client, requests = client_with(
            lambda request: httpx.Response(200, json={"embeddings": [[0.1, 0.2], [0.3, 0.4]]})
        )
        with client:
            vectors = client.embed("nomic-embed-text", ["a", "b"])

        self.assertEqual(vectors, [[0.1, 0.2], [0.3, 0.4]])
        self.assertEqual(str(requests[0].url), "http://ollama.test:11434/api/embed")
        body = json.loads(requests[0].content)
        self.assertEqual(body, {"model": "nomic-embed-text", "input": ["a", "b"], "keep_alive": "10m"})

    def test_embed_rejects_wrong_count_and_empty_vectors(self) -> None:
        for payload in ({"embeddings": [[0.1]]}, {"embeddings": [[], [0.2]]}, {}):
            with self.subTest(payload=payload):
                client, _ = client_with(lambda request, p=payload: httpx.Response(200, json=p))
                with client, self.assertRaises(OllamaResponseError):
                    client.embed("nomic-embed-text", ["a", "b"])

    def test_embed_skips_request_for_empty_input(self) -> None:
        client, requests = client_with(lambda request: httpx.Response(500))
        with client:
            self.assertEqual(client.embed("nomic-embed-text", []), [])
        self.assertEqual(requests, [])

    def test_chat_sends_schema_and_options_without_streaming(self) -> None:
        client, requests = client_with(
            lambda request: httpx.Response(
                200,
                json={"message": {"role": "assistant", "content": '{"answer": "Hi."}'}, "done_reason": "stop"},
            )
        )
        schema = {"type": "object", "properties": {"answer": {"type": "string"}}, "required": ["answer"]}
        with client:
            result = client.chat(
                "qwen2.5:3b", "system text", "user text",
                num_predict=512, num_ctx=4096, temperature=0.2, repeat_penalty=1.15,
                response_schema=schema,
            )

        self.assertEqual(result.content, '{"answer": "Hi."}')
        self.assertEqual(result.done_reason, "stop")
        body = json.loads(requests[0].content)
        self.assertEqual(str(requests[0].url), "http://ollama.test:11434/api/chat")
        self.assertFalse(body["stream"])
        self.assertEqual(body["format"], schema)
        self.assertEqual(body["messages"][0], {"role": "system", "content": "system text"})
        self.assertEqual(body["messages"][1], {"role": "user", "content": "user text"})
        self.assertEqual(
            body["options"],
            {"temperature": 0.2, "num_predict": 512, "num_ctx": 4096, "repeat_penalty": 1.15},
        )

    def test_http_error_carries_status_and_ollama_message(self) -> None:
        client, _ = client_with(lambda request: httpx.Response(404, json={"error": "model 'x' not found"}))
        with client, self.assertRaises(OllamaHTTPError) as raised:
            client.chat("x", "s", "p", num_predict=1, num_ctx=1024, temperature=0)
        self.assertEqual(raised.exception.status_code, 404)
        self.assertEqual(raised.exception.message, "model 'x' not found")

    def test_chat_without_message_content_is_rejected(self) -> None:
        client, _ = client_with(lambda request: httpx.Response(200, json={"done": True}))
        with client, self.assertRaises(OllamaResponseError):
            client.chat("x", "s", "p", num_predict=1, num_ctx=1024, temperature=0)

    def test_connection_failure_propagates_as_httpx_transport_error(self) -> None:
        def refuse(request: httpx.Request) -> httpx.Response:
            raise httpx.ConnectError("connection refused", request=request)

        client, _ = client_with(refuse)
        with client, self.assertRaises(httpx.TransportError):
            client.list_models()

    def test_list_models_and_latest_tag_matching(self) -> None:
        client, _ = client_with(
            lambda request: httpx.Response(
                200, json={"models": [{"name": "nomic-embed-text:latest"}, {"name": "qwen2.5:3b"}]}
            )
        )
        with client:
            available = client.list_models()
        self.assertTrue(model_is_available("nomic-embed-text", available))
        self.assertTrue(model_is_available("qwen2.5:3b", available))
        self.assertFalse(model_is_available("qwen2.5:7b", available))


if __name__ == "__main__":
    unittest.main()
