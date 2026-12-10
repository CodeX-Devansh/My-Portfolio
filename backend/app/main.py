"""HTTP layer only. Put your agent logic in app/agent.py, not here."""
import os

from dotenv import load_dotenv
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import StreamingResponse

from .agent import get_conversation_chain, stream_reply
from .schemas import ChatRequest

load_dotenv()

app = FastAPI(title="Portfolio chatbot API")

origins = [o.strip() for o in os.getenv("ALLOWED_ORIGINS", "http://localhost:8000").split(",") if o.strip()]
app.add_middleware(
    CORSMiddleware,
    allow_origins=origins,
    allow_methods=["GET", "POST"],
    allow_headers=["Content-Type"],
)


@app.get("/health")
def health() -> dict:
    get_conversation_chain()
    return {"status": "ok"}


@app.post("/api/chat")
async def chat(req: ChatRequest) -> StreamingResponse:
    # Streams plain text chunks. js/chat.js appends them as they arrive.
    return StreamingResponse(
        stream_reply(req.message, req.history, req.session_id),
        media_type="text/plain; charset=utf-8",
        headers={"Cache-Control": "no-cache", "X-Accel-Buffering": "no"},
    )

# TODO (before going public): rate limiting per IP/session, request logging, and a hard cap on LLM spend.
