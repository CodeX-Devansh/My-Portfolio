from langchain_core.documents import Document
from langchain_core.runnables import RunnableLambda

from app.rag import retriever


def test_build_retrieval_chain_passes_retrieved_context(tmp_path, monkeypatch):
    (tmp_path / "index.faiss").touch()
    (tmp_path / "index.pkl").touch()
    monkeypatch.setattr(retriever, "VECTOR_STORE_DIR", tmp_path)
    monkeypatch.setenv("COHERE_API_KEY", "test-key")

    def fake_embeddings(**kwargs):
        assert kwargs["model"] == "embed-english-v3.0"
        assert kwargs["cohere_api_key"] == "test-key"
        return object()

    monkeypatch.setattr(
        retriever,
        "CohereEmbeddings",
        fake_embeddings,
    )

    class FakeVectorStore:
        def as_retriever(self, search_kwargs):
            assert search_kwargs == {"k": 4}
            return RunnableLambda(
                lambda question: [Document(page_content="portfolio fact")]
                if question
                else []
            )

    def fake_load_local(folder_path, embeddings, **kwargs):
        assert folder_path == str(tmp_path)
        assert embeddings is not None
        assert kwargs["allow_dangerous_deserialization"] is True
        return FakeVectorStore()

    monkeypatch.setattr(retriever.FAISS, "load_local", fake_load_local)
    prompts = []

    def answer_prompt(prompt_value):
        prompts.append(prompt_value.to_string())
        return "response"

    chain = retriever.build_retrieval_chain(RunnableLambda(answer_prompt))
    result = chain.invoke(
        {
            "input": "What is the portfolio fact?",
            "question": "What is the portfolio fact?",
            "chat_history": [],
        }
    )

    assert result["answer"] == "response"
    assert "portfolio fact" in prompts[0]
