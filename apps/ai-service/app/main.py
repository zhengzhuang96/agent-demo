from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import StreamingResponse
import os
from pathlib import Path
from dotenv import load_dotenv

from app.api.routes import chat, health, rag

load_dotenv()
load_dotenv(dotenv_path=Path(__file__).resolve().parents[3] / ".env")

app = FastAPI(
    title="AI Workspace Service",
    description="Python AI Service for RAG, Agents, and LangGraph workflows",
    version="0.1.0"
)

# CORS
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Routes
app.include_router(health.router, tags=["Health"])
app.include_router(chat.router, prefix="/chat", tags=["Chat"])
app.include_router(rag.router, prefix="/rag", tags=["RAG"])


@app.on_event("shutdown")
async def shutdown_event():
    await rag.close_pool()

@app.get("/")
async def root():
    return {
        "service": "ai-workspace-service",
        "status": "running",
        "version": "0.1.0"
    }

if __name__ == "__main__":
    import uvicorn
    uvicorn.run(
        "app.main:app",
        host="0.0.0.0",
        port=8000,
        reload=True
    )
