import os
from pathlib import Path

from dotenv import load_dotenv
from langchain_community.document_loaders import DirectoryLoader, PyPDFLoader
from langchain_community.vectorstores import FAISS
from langchain_cohere import CohereEmbeddings
from langchain_text_splitters import RecursiveCharacterTextSplitter

load_dotenv()

BACKEND_DIR = Path(__file__).resolve().parents[2]
KNOWLEDGE_DIR = BACKEND_DIR / "knowledge"
VECTOR_STORE_DIR = Path(os.getenv("VECTOR_STORE_DIR", "data/faiss"))
if not VECTOR_STORE_DIR.is_absolute():
    VECTOR_STORE_DIR = BACKEND_DIR / VECTOR_STORE_DIR


def ingest_documents() -> FAISS:
    pdf_files = list(KNOWLEDGE_DIR.glob("*.pdf"))
    if not pdf_files:
        raise FileNotFoundError(f"No PDF documents found in {KNOWLEDGE_DIR}")

    documents = DirectoryLoader(
        str(KNOWLEDGE_DIR),
        glob="*.pdf",
        loader_cls=PyPDFLoader,
    ).load()
    chunks = RecursiveCharacterTextSplitter(
        chunk_size=1000,
        chunk_overlap=200,
    ).split_documents(documents)
    if not chunks:
        raise ValueError(f"No readable text found in PDFs under {KNOWLEDGE_DIR}")

    api_key = os.getenv("COHERE_API_KEY")
    if not api_key:
        raise RuntimeError("Set COHERE_API_KEY before ingesting documents.")

    embeddings = CohereEmbeddings(
        model="embed-english-v3.0",
        cohere_api_key=api_key,
    )
    vector_store = FAISS.from_documents(chunks, embeddings)
    vector_store.save_local(str(VECTOR_STORE_DIR))
    return vector_store


if __name__ == "__main__":
    store = ingest_documents()
    print(f"Indexed {store.index.ntotal} chunks from {KNOWLEDGE_DIR}")
