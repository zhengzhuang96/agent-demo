from fastapi import APIRouter
from fastapi.responses import StreamingResponse
from pydantic import BaseModel
from typing import Optional
import json
import os

from langchain_openai import ChatOpenAI

router = APIRouter()


class ChatRequest(BaseModel):
    userId: str
    chatId: str
    message: str
    mode: str = "ask"
    boardId: Optional[str] = None


def get_llm() -> ChatOpenAI:
    api_key = os.getenv("OPENAI_API_KEY")
    base_url = os.getenv("OPENAI_BASE_URL")

    kwargs: dict = {
        "model": os.getenv("LLM_MODEL", "gpt-4o-mini"),
        "streaming": True,
    }
    if api_key:
        kwargs["api_key"] = api_key
    if base_url:
        kwargs["base_url"] = base_url

        return ChatOpenAI(**kwargs)


SYSTEM_PROMPT = """你是一个有用的 AI 助手。请用中文回答用户的问题。
回答要简洁、准确、友好。"""


async def stream_chat_response(request: ChatRequest):
    llm = get_llm()
    messages = [
        {"role": "system", "content": SYSTEM_PROMPT},
        {"role": "user", "content": request.message},
    ]

    try:
        async for chunk in llm.astream(messages):
            content = chunk.content
            if content:
                yield f"data: {json.dumps({'token': content})}\n\n"
    except Exception as e:
        yield f"data: {json.dumps({'error': str(e)})}\n\n"

    yield f"data: {json.dumps({'done': True})}\n\n"


@router.post("/stream")
async def chat_stream(request: ChatRequest):
    return StreamingResponse(
        stream_chat_response(request),
        media_type="text/event-stream",
    )
