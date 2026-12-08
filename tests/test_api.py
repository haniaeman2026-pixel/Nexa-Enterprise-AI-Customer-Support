import os
import tempfile
from pathlib import Path

# Use an isolated database for tests.
tmp_db = Path(tempfile.gettempdir()) / "nexa_test_database.db"
os.environ["GROQ_API_KEY"] = "your_groq_api_key_here"

import app as nexa_app
from fastapi.testclient import TestClient

nexa_app.DB_PATH = tmp_db
nexa_app.init_db()
client = TestClient(nexa_app.app)


def test_homepage():
    response = client.get("/")
    assert response.status_code == 200
    assert "Nexa" in response.text


def test_health():
    response = client.get("/api/health")
    assert response.status_code == 200
    assert response.json()["status"] == "ok"


def test_conversations_list():
    response = client.get("/api/conversations")
    assert response.status_code == 200
    assert isinstance(response.json(), list)


def test_create_conversation():
    response = client.post("/api/conversations", json={
        "customer_name": "Test Customer",
        "subject": "Test request",
        "priority": "normal"
    })
    assert response.status_code == 200
    assert response.json()["subject"] == "Test request"


def test_empty_chat_rejected():
    response = client.post("/api/chat", json={"message": " "})
    assert response.status_code == 422


def test_missing_groq_key_handled():
    response = client.post("/api/chat", json={"message": "I need help"})
    assert response.status_code == 503


def test_knowledge_article_create_list_delete():
    created = client.post("/api/knowledge", json={
        "title": "Order tracking guidance",
        "category": "Orders",
        "content": "Customers can find tracking information in the order confirmation email."
    })
    assert created.status_code == 200
    article_id = created.json()["id"]
    listed = client.get("/api/knowledge")
    assert any(item["id"] == article_id for item in listed.json())
    deleted = client.delete(f"/api/knowledge/{article_id}")
    assert deleted.status_code == 200
    assert all(item["id"] != article_id for item in client.get("/api/knowledge").json())


def test_failed_ai_request_does_not_store_unanswered_user_turn():
    created = client.post("/api/conversations", json={"customer_name": "Retry Test", "subject": "Provider test"})
    conversation_id = created.json()["id"]
    response = client.post("/api/chat", json={"message": "Please help me", "conversation_id": conversation_id})
    assert response.status_code == 503
    messages = client.get(f"/api/conversations/{conversation_id}/messages").json()
    assert messages == []
