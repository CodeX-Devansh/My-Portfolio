import os
from collections.abc import Iterator, Sequence
from uuid import uuid4

from dotenv import load_dotenv
from langchain_core.chat_history import InMemoryChatMessageHistory
from langchain_core.messages import AIMessage, HumanMessage
from langchain_core.runnables.history import RunnableWithMessageHistory
from langchain_cohere import ChatCohere

from .rag.retriever import build_retrieval_chain
from .schemas import ChatMessage

load_dotenv()

_history_store: dict[str, InMemoryChatMessageHistory] = {}
_conversation_chain: RunnableWithMessageHistory | None = None


def get_session_history(session_id: str) -> InMemoryChatMessageHistory:
    return _history_store.setdefault(session_id, InMemoryChatMessageHistory())


def _create_conversation_chain() -> RunnableWithMessageHistory:
    provider = os.getenv("LLM_PROVIDER", "cohere").strip().lower()
    if provider != "cohere":
        raise ValueError(f"Unsupported LLM_PROVIDER {provider!r}; use 'cohere'.")

    api_key = os.getenv("COHERE_API_KEY")
    if not api_key:
        raise RuntimeError("Set COHERE_API_KEY before starting a chat.")

    llm = ChatCohere(
        model=os.getenv("LLM_MODEL", "command-a-03-2025"),
        cohere_api_key=api_key,
        streaming=True,
    )
    rag_chain = build_retrieval_chain(llm)
    return RunnableWithMessageHistory(
        rag_chain,
        get_session_history,
        input_messages_key="question",
        history_messages_key="chat_history",
        output_messages_key="answer",
    )


def get_conversation_chain() -> RunnableWithMessageHistory:
    global _conversation_chain
    if _conversation_chain is None:
        _conversation_chain = _create_conversation_chain()
    return _conversation_chain


def _hydrate_history(session_id: str, history: Sequence[ChatMessage]) -> None:
    session_history = get_session_history(session_id)
    if session_history.messages:
        return

    for message in history:
        if message.role == "user":
            session_history.add_message(HumanMessage(content=message.content))
        else:
            session_history.add_message(AIMessage(content=message.content))


def stream_reply(
    message: str,
    history: Sequence[ChatMessage],
    session_id: str | None,
) -> Iterator[str]:
    conversation_chain = get_conversation_chain()

    active_session_id = session_id or str(uuid4())
    _hydrate_history(active_session_id, history)

    chunks = conversation_chain.stream(
        {"input": message, "question": message},
        config={"configurable": {"session_id": active_session_id}},
    )

    def generate() -> Iterator[str]:
        for chunk in chunks:
            answer = chunk.get("answer")
            if isinstance(answer, str) and answer:
                yield answer

    return generate()
