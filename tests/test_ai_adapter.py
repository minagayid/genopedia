"""Adapter contract tests; the upstream HTTP service is mocked, not live inference."""
import unittest
from types import SimpleNamespace
from unittest.mock import MagicMock, patch

from fastapi import HTTPException
from genopedia.api import ai
from genopedia.api.app import app
from fastapi.testclient import TestClient


class AIAdapterTests(unittest.TestCase):
    def setUp(self):
        self.user = SimpleNamespace(id=1)
        self.db = SimpleNamespace(get=lambda _model, _id: None)
        self.settings = patch.multiple(
            ai, AI_MODEL_BASE_URL="https://router.example/v1", AI_MODEL_NAME="tested-model",
            AI_MODEL_API_KEY="test-key", AI_MODEL_STATE="available"
        )
        self.settings.start()
        self.addCleanup(self.settings.stop)

    def test_training_state_remains_off(self):
        with patch.object(ai, "AI_MODEL_STATE", "training"), patch.object(ai.httpx, "post") as post:
            with self.assertRaises(HTTPException) as error:
                ai.ai_query(ai.AIQuery(question="hello", consent_to_model_processing=True), self.db, self.user)
            self.assertEqual(error.exception.status_code, 503)
            post.assert_not_called()

    def test_consent_required_before_request(self):
        with patch.object(ai.httpx, "post") as post:
            with self.assertRaises(HTTPException) as error:
                ai.ai_query(ai.AIQuery(question="hello"), self.db, self.user)
            self.assertEqual(error.exception.status_code, 400)
            post.assert_not_called()

    def test_sends_consented_question_to_openai_compatible_endpoint(self):
        fake = SimpleNamespace(raise_for_status=lambda: None, json=lambda: {"choices": [{"message": {"content": "Mock answer"}}]})
        with patch.object(ai.httpx, "post", return_value=fake) as post:
            result = ai.ai_query(ai.AIQuery(question="hello", consent_to_model_processing=True), self.db, self.user)
            self.assertEqual(result["answer"], "Mock answer")
            args, kwargs = post.call_args
            self.assertEqual(args[0], "https://router.example/v1/chat/completions")
            self.assertEqual(kwargs["headers"]["Authorization"], "Bearer test-key")
            self.assertEqual(kwargs["json"]["model"], "tested-model")
            self.assertEqual(kwargs["json"]["messages"][1]["content"], "hello")

    def test_other_users_analysis_is_not_forwarded(self):
        db = SimpleNamespace(get=lambda _model, _id: SimpleNamespace(user_id=2))
        with patch.object(ai.httpx, "post") as post:
            with self.assertRaises(HTTPException) as error:
                ai.ai_query(ai.AIQuery(question="hello", analysis_id=1, consent_to_model_processing=True), db, self.user)
            self.assertEqual(error.exception.status_code, 404)
            post.assert_not_called()

    def test_synthetic_check_requires_login(self):
        with TestClient(app) as client, patch.object(ai.httpx, "post") as post:
            self.assertEqual(client.post("/ai/synthetic-smoke").status_code, 401)
            post.assert_not_called()

    def test_synthetic_check_only_sends_constant_payload(self):
        db = MagicMock()
        db.get_bind.return_value.dialect.name = "postgresql"
        db.scalar.side_effect = [0, 0]
        fake = SimpleNamespace(raise_for_status=lambda: None, json=lambda: {
            "model": ai._SMOKE_MODEL, "provider": "Baidu", "choices": [{"message": {"content": "4"}}]
        })
        with patch.object(ai.httpx, "post", return_value=fake) as post:
            result = ai.synthetic_smoke(db, self.user)
        self.assertEqual(result["status"], "ok")
        self.assertEqual(set(result), {"status", "provider", "latency_ms"})
        self.assertEqual(post.call_args.args[0], ai._SMOKE_URL)
        payload = post.call_args.kwargs["json"]
        self.assertEqual(payload["model"], ai._SMOKE_MODEL)
        self.assertEqual(payload["messages"], [{"role": "user", "content": "What is 2 plus 2? Answer with one number."}])
        self.assertNotIn("Authorization", post.call_args.kwargs["headers"])
        db.commit.assert_called_once()

    def test_synthetic_quota_fails_closed(self):
        db = MagicMock()
        db.get_bind.return_value.dialect.name = "postgresql"
        db.scalar.return_value = 3
        with patch.object(ai.httpx, "post") as post, self.assertRaises(HTTPException) as error:
            ai.synthetic_smoke(db, self.user)
        self.assertEqual(error.exception.status_code, 429)
        post.assert_not_called()
        db.commit.assert_not_called()

    def test_synthetic_check_requires_shared_database(self):
        db = MagicMock()
        db.get_bind.return_value.dialect.name = "sqlite"
        with patch.object(ai.httpx, "post") as post, self.assertRaises(HTTPException) as error:
            ai.synthetic_smoke(db, self.user)
        self.assertEqual(error.exception.status_code, 503)
        post.assert_not_called()

    def test_global_quota_prevents_provider_call(self):
        db = MagicMock()
        db.get_bind.return_value.dialect.name = "postgresql"
        db.scalar.side_effect = [0, 100]
        with patch.object(ai.httpx, "post") as post, self.assertRaises(HTTPException) as error:
            ai.synthetic_smoke(db, self.user)
        self.assertEqual(error.exception.status_code, 429)
        post.assert_not_called()

    def test_unexpected_synthetic_answer_is_not_a_success(self):
        db = MagicMock()
        db.get_bind.return_value.dialect.name = "postgresql"
        db.scalar.side_effect = [0, 0]
        fake = SimpleNamespace(raise_for_status=lambda: None, json=lambda: {
            "model": ai._SMOKE_MODEL, "provider": "Baidu", "choices": [{"message": {"content": "5"}}]
        })
        with patch.object(ai.httpx, "post", return_value=fake), self.assertRaises(HTTPException) as error:
            ai.synthetic_smoke(db, self.user)
        self.assertEqual(error.exception.status_code, 502)
        db.commit.assert_called_once()


if __name__ == "__main__":
    unittest.main()
