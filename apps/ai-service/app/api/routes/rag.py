from __future__ import annotations

import math
import os
import re
from typing import Any

import asyncpg
from fastapi import APIRouter
from pydantic import BaseModel

router = APIRouter()

EMBEDDING_DIMS = 256
MAX_CANDIDATES = 5000
_pool: asyncpg.Pool | None = None


class RagIndexRequest(BaseModel):
    boardId: str
    documentId: str
    title: str
    source: str
    content: str


class RagRetrieveRequest(BaseModel):
    boardId: str
    query: str
    topK: int = 5


def tokenize(text: str) -> list[str]:
    return [t for t in re.split(r"[^a-zA-Z0-9\u4e00-\u9fff]+", text.lower()) if len(t) >= 2]


def embed_text(text: str) -> list[float]:
    vec = [0.0] * EMBEDDING_DIMS
    tokens = tokenize(text)
    if not tokens:
        return vec
    for token in tokens:
        vec[hash(token) % EMBEDDING_DIMS] += 1.0
    norm = math.sqrt(sum(x * x for x in vec)) or 1.0
    return [x / norm for x in vec]


def cosine_similarity(a: list[float], b: list[float]) -> float:
    return sum(x * y for x, y in zip(a, b))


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


async def _ensure_schema(pool: asyncpg.Pool) -> None:
    async with pool.acquire() as conn:
        await conn.execute(
            """
            CREATE TABLE IF NOT EXISTS rag_chunks (
              id BIGSERIAL PRIMARY KEY,
              board_id TEXT NOT NULL,
              document_id TEXT NOT NULL,
              chunk_index INTEGER NOT NULL,
              title TEXT NOT NULL,
              source TEXT NOT NULL,
              content TEXT NOT NULL,
              embedding DOUBLE PRECISION[] NOT NULL,
              created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
              UNIQUE (board_id, document_id, chunk_index)
            );
            """
        )
        await conn.execute(
            "CREATE INDEX IF NOT EXISTS idx_rag_chunks_board_id ON rag_chunks(board_id);"
        )
        await conn.execute(
            "CREATE INDEX IF NOT EXISTS idx_rag_chunks_document_id ON rag_chunks(document_id);"
        )


async def _get_pool() -> asyncpg.Pool:
    global _pool
    if _pool is not None:
        return _pool

    database_url = os.getenv("DATABASE_URL")
    if not database_url:
        raise RuntimeError("DATABASE_URL is not set")

    _pool = await asyncpg.create_pool(database_url, min_size=1, max_size=5)
    await _ensure_schema(_pool)
    return _pool


async def close_pool() -> None:
    global _pool
    if _pool is not None:
        await _pool.close()
        _pool = None


@router.post("/index")
async def rag_index(request: RagIndexRequest):
    pool = await _get_pool()
    if not request.content.strip():
        return {"chunkCount": 0}

    chunks = chunk_text(request.content)
    rows: list[tuple[Any, ...]] = []
    for idx, chunk in enumerate(chunks):
        rows.append(
            (
                request.boardId,
                request.documentId,
                idx,
                request.title,
                request.source,
                chunk,
                embed_text(chunk),
            )
        )

    async with pool.acquire() as conn:
        async with conn.transaction():
            await conn.execute(
                "DELETE FROM rag_chunks WHERE board_id = $1 AND document_id = $2",
                request.boardId,
                request.documentId,
            )
            if rows:
                await conn.executemany(
                    """
                    INSERT INTO rag_chunks
                    (board_id, document_id, chunk_index, title, source, content, embedding)
                    VALUES ($1, $2, $3, $4, $5, $6, $7)
                    """,
                    rows,
                )

    return {"chunkCount": len(rows)}


@router.post("/retrieve")
async def rag_retrieve(request: RagRetrieveRequest):
    pool = await _get_pool()
    top_k = max(1, min(request.topK, 10))
    query_embedding = embed_text(request.query)

    async with pool.acquire() as conn:
        rows = await conn.fetch(
            """
            SELECT document_id, title, source, content, embedding
            FROM rag_chunks
            WHERE board_id = $1
            ORDER BY created_at DESC
            LIMIT $2
            """,
            request.boardId,
            MAX_CANDIDATES,
        )

    ranked = sorted(
        (
            {
                "documentId": row["document_id"],
                "title": row["title"],
                "source": row["source"],
                "content": row["content"],
                "score": cosine_similarity(query_embedding, list(row["embedding"])),
            }
            for row in rows
        ),
        key=lambda x: x["score"],
        reverse=True,
    )
    return {"items": ranked[:top_k]}
