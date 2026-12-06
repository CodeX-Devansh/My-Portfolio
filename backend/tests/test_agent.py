from uuid import uuid4

from langchain_core.runnables import RunnableLambda

from app import agent


def _build_fake_chain(llm):
    assert llm is not None
    return RunnableLambda(
        lambda inputs: {"answer": str(len(inputs["chat_history"]))}
    )


def test_stream_reply_keeps_session_history(monkeypatch):
    session_id = str(uuid4())
    monkeypatch.setenv("COHERE_API_KEY", "test-key")
    monkeypatch.setattr(agent, "_conversation_chain", None)
    monkeypatch.setattr(agent, "build_retrieval_chain", _build_fake_chain)

    try:
        first_reply = "".join(agent.stream_reply("First", [], session_id))
        second_reply = "".join(agent.stream_reply("Second", [], session_id))

        assert first_reply == "0"
        assert second_reply == "2"
        assert len(agent.get_session_history(session_id).messages) == 4
    finally:
        agent._history_store.pop(session_id, None)
