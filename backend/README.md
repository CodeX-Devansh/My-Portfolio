# Chatbot backend

A FastAPI service the portfolio's chat widget (`js/chat.js`) calls. It works out of the box with a stub reply,
so you can test the widget end to end, then replace the stub with your own LangChain / LangGraph / RAG code.

## Where your code goes

| File | What to put there |
| --- | --- |
| `app/agent.py` | **Main spot.** Your chain or graph. Implement `stream_reply(message, history, session_id)` and yield text chunks. |
| `app/prompts.py` | System prompt and prompt templates. |
| `app/rag/ingest.py` | Load `knowledge/*.pdf`, chunk, embed, and save a FAISS index. |
| `app/rag/retriever.py` | Load the FAISS index and build the document and retrieval chains. |
| `knowledge/` | Add PDF source documents for RAG. The existing `profile.md` is not ingested. |
| `.env` | Copy from `.env.example`. Keys and model names live here, never in code. |

`app/main.py` (HTTP, CORS, streaming) and `app/schemas.py` (request validation) shouldn't need changes.

## Run

```bash
cd backend
python -m venv .venv && source .venv/bin/activate
pip install -r requirements-dev.txt
cp .env.example .env
# Add PDF documents under knowledge/ before running ingestion.
python -m app.rag.ingest
uvicorn app.main:app --reload --port 8001
pytest
```

Set `COHERE_API_KEY` in `.env` before ingesting or chatting. Use a currently
available Cohere chat model for `LLM_MODEL` (the default is
`command-a-03-2025`). The same key is used for Cohere chat and embeddings. Ingestion reads PDFs
directly under `knowledge/` and writes the FAISS index to `VECTOR_STORE_DIR`.

Then point the widget at it. In `js/config.js`:

```js
const CHAT_CONFIG = { apiUrl: "http://localhost:8001/api/chat" };
```

Serve the frontend from `http://localhost:8000` (`python3 -m http.server 8000` in the project root).

## API contract

`POST /api/chat`

```json
{ "message": "What has Devansh built with LangGraph?",
  "history": [{ "role": "user", "content": "..." }, { "role": "assistant", "content": "..." }],
  "session_id": "uuid-per-browser-tab" }
```

Response, either:

- **Streamed text** (`text/plain`), the default here. The widget appends chunks as they arrive.
- **One JSON object** (`application/json`): `{ "reply": "...", "sources": [{ "title": "...", "url": "https://..." }] }`.
  Use this if you want to show source links. Only `http(s)` URLs are rendered.

`history` is the last 10 messages, sent so a stateless chain can follow the conversation. With LangGraph you can
ignore it and use `session_id` as the thread id instead.

`GET /health` initializes the conversation chain and loads the FAISS index on its first request. The portfolio
requests this endpoint when the chat widget loads, and an external health monitor can also keep the service warm.
It does not make the first Cohere embedding or chat-generation request; those can still add latency to the first chat.

## Before you make it public

- Rate-limit by IP or session, and cap tokens per request and spend per day.
- Keep `ALLOWED_ORIGINS` to your real site URL.
- Treat visitor text as untrusted: keep the system prompt strict and answer only from retrieved context.
- Deploy somewhere that supports streaming (Render, Fly.io, Railway, Cloud Run). Serverless platforms that buffer responses will break streaming.
