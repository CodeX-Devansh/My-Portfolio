import os
from pathlib import Path

from dotenv import load_dotenv
from langchain.chains import create_retrieval_chain
from langchain.chains.combine_documents import create_stuff_documents_chain
from langchain_community.vectorstores import FAISS
from langchain_core.runnables import Runnable
from langchain_cohere import CohereEmbeddings

from ..prompts import prompt

load_dotenv()

BACKEND_DIR = Path(__file__).resolve().parents[2]
VECTOR_STORE_DIR = Path(os.getenv("VECTOR_STORE_DIR", "data/faiss"))
if not VECTOR_STORE_DIR.is_absolute():
    VECTOR_STORE_DIR = BACKEND_DIR / VECTOR_STORE_DIR


def build_retrieval_chain(llm: Runnable) -> Runnable:
    index_path = VECTOR_STORE_DIR / "index.faiss"
    metadata_path = VECTOR_STORE_DIR / "index.pkl"
    if not index_path.is_file() or not metadata_path.is_file():
        raise FileNotFoundError(
            f"FAISS index not found in {VECTOR_STORE_DIR}. "
            "Run `python -m app.rag.ingest` from the backend directory first."
        )

    api_key = os.getenv("COHERE_API_KEY")
    if not api_key:
        raise RuntimeError("Set COHERE_API_KEY before loading the FAISS index.")

    embeddings = CohereEmbeddings(
        model="embed-english-v3.0",
        cohere_api_key=api_key,
    )
    vector_store = FAISS.load_local(
        str(VECTOR_STORE_DIR),
        embeddings,
        allow_dangerous_deserialization=True,
    )
    retriever = vector_store.as_retriever(search_kwargs={"k": 4})
    doc_chain = create_stuff_documents_chain(llm, prompt)
    retriever_chain = create_retrieval_chain(retriever, doc_chain)
    return retriever_chain
