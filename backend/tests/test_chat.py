from fastapi.testclient import TestClient

from app.main import app

client = TestClient(app)


def test_health_warms_conversation_chain(monkeypatch):
    from app import main

    warmed = []
    monkeypatch.setattr(main, "get_conversation_chain", lambda: warmed.append(True))

    assert client.get("/health").json() == {"status": "ok"}
    assert warmed == [True]


def test_chat_streams_text(monkeypatch):
    from app import main

    monkeypatch.setattr(main, "stream_reply", lambda *_: iter(["Hello from the test."]))
    res = client.post("/api/chat", json={"message": "hello", "history": []})
    assert res.status_code == 200
    assert res.headers["content-type"].startswith("text/plain")
    assert res.text == "Hello from the test."


def test_chat_rejects_empty_message():
    assert client.post("/api/chat", json={"message": ""}).status_code == 422
