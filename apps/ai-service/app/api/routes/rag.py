from __future__ import annotations

import logging
import os
from typing import Any

import httpx
from fastapi import APIRouter
from pydantic import BaseModel, ConfigDict

logger = logging.getLogger(__name__)

router = APIRouter()

EMBEDDING_MODEL = "embedding-2"


def _alias_generator(field_name: str) -> str:
    parts = field_name.split("_")
    return parts[0] + "".join(p.capitalize() for p in parts[1:])


class EmbedRequest(BaseModel):
    texts: list[str]


class ChunkAndEmbedRequest(BaseModel):
    model_config = ConfigDict(populate_by_name=True, alias_generator=_alias_generator)

    content: str
    chunk_size: int = 600
    overlap: int = 120


def chunk_text(text: str, chunk_size: int = 600, overlap: int = 120) -> list[str]:
    normalized = text.strip()
    if not normalized:
        return []

    chunks: list[str] = []
    start = 0
    n = len(normalized)
    while start < n:
        end = min(start + chunk_size, n)
        chunks.append(normalized[start:end])
        if end >= n:
            break
        start = max(end - overlap, start + 1)
    return chunks


async def embed_texts(texts: list[str]) -> list[list[float]]:
    """Call embedding API (OpenAI-compatible) to get embeddings."""
    base_url = os.getenv("OPENAI_BASE_URL", "").rstrip("/")
    api_key = os.getenv("OPENAI_API_KEY", "")
    url = f"{base_url}/embeddings"

    async with httpx.AsyncClient(timeout=60.0) as client:
        resp = await client.post(
            url,
            headers={
                "Authorization": f"Bearer {api_key}",
                "Content-Type": "application/json",
            },
            json={"model": EMBEDDING_MODEL, "input": texts},
        )
        resp.raise_for_status()
        data = resp.json()

    sorted_data = sorted(data["data"], key=lambda x: x["index"])
    return [item["embedding"] for item in sorted_data]


@router.post("/embed")
async def rag_embed(request: EmbedRequest) -> dict[str, Any]:
    if not request.texts:
        return {"embeddings": []}
    try:
        embeddings = await embed_texts(request.texts)
        return {"embeddings": embeddings}
    except Exception:
        logger.exception("Embedding failed")
        return {"error": "Embedding service unavailable"}


@router.post("/chunk-and-embed")
async def rag_chunk_and_embed(request: ChunkAndEmbedRequest) -> dict[str, Any]:
    if not request.content.strip():
        return {"chunks": [], "embeddings": []}

    chunks = chunk_text(request.content, request.chunk_size, request.overlap)
    if not chunks:
        return {"chunks": [], "embeddings": []}

    try:
        embeddings = await embed_texts(chunks)
        return {"chunks": chunks, "embeddings": embeddings}
    except Exception:
        logger.exception("Chunk-and-embed failed")
        return {"error": "Embedding service unavailable"}
