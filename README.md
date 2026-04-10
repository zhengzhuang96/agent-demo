# AI 工作台系统架构方案

> Next.js + Python 双栈 AI 应用架构实践

## 目录

- [一、整体方案](#一整体方案)
- [二、系统架构图](#二系统架构图)
- [三、项目目录模板](#三项目目录模板)
- [四、各服务内部拆分](#四各服务内部拆分)
- [五、数据库设计](#五数据库设计)
- [六、Next.js 与 Python 边界](#六nextjs-与-python-边界)
- [七、服务间通信](#七服务间通信)
- [八、流式输出实现](#八流式输出实现)
- [九、API 设计](#九api-设计)
- [十、RAG 链路](#十rag-链路)
- [十一、LangChain & LangGraph](#十一langchain--langgraph)
- [十二、LangGraph 工作流示例](#十二langgraph-工作流示例)
- [十三、代码骨架](#十三代码骨架)
- [十四、Docker Compose](#十四docker-compose)
- [十五、常见坑点](#十五常见坑点)
- [十六、开发顺序](#十六开发顺序)
- [十七、MVP 方案](#十七mvp-方案)
- [十八、团队分工](#十八团队分工)

---

## 一、整体方案

### 1.1 目标场景

适合做这类系统：

- **AI 知识库 / RAG** - 文档检索、知识问答
- **AI 助手 / Agent** - 智能助手、工具调用
- **多步骤工作流** - 复杂任务编排
- **类 YouMind 的内容处理系统**
- **SaaS 应用** - 有用户、权限、计费、异步任务、流式输出

### 1.2 核心分工
| 服务 | 职责 |
|------|------|
| **Next.js** | 前端 UI + API Routes（鉴权、流式转发、业务接口） |
| **Python AI Service** | RAG、Agent、LangGraph、工具调用 |
| **Python Worker** | 长任务、定时任务、批处理 |
| **Postgres** | 业务数据 + 向量存储 (pgvector) |
| **Redis** | 缓存、队列、会话短状态 |
| **S3/OSS** | 文件存储 |

---

## 二、系统架构图

```
                    ┌─────────────────────────┐
                    │       Next.js App        │
                    │                          │
                    │  React UI (前端页面)       │
                    │  API Routes (后端接口)     │
                    │  - Auth / JWT            │
                    │  - Stream proxy          │
                    │  - Board / Chat CRUD     │
                    └──────────┬───────────────┘
                               │
                      sync HTTP / SSE
                               │
                ┌──────────────▼───────────────┐
                │     Python AI Service         │
                │     FastAPI                    │
                │                               │
                │  - LLM routing                │
                │  - RAG / Retrieval             │
                │  - LangChain / LangGraph       │
                │  - Tool calling                │
                │  - Streaming                   │
                └───────────────┬───────────────┘
                                │
                   ┌────────────┼──────────────┐
                   │            │              │
            ┌──────▼─────┐ ┌───▼────────┐ ┌───▼──────┐
            │  Postgres   │ │   Redis    │ │   S3     │
            │  + pgvector │ │ / Queue    │ │ / OSS    │
            └────────────┘ └────────────┘ └──────────┘
        │ - indexing              │
        │ - summarization         │
        │ - media processing      │
        │ - report generation     │
        └────────────┬────────────┘
                     │
      ┌──────────────┼──────────────────────────────────────┐
      │              │                                      │
┌─────▼─────┐  ┌─────▼────────┐                      ┌──────▼──────┐
│ Postgres  │  │ Redis Cache  │                      │  Object      │
│ + pgvector│  │ / Rate limit │                      │ Storage S3   │
│           │  │ / Task state │                      │ / OSS / MinIO│
└─────┬─────┘  └──────────────┘                      └──────┬──────┘
      │                                                      │
      │                                                      │
┌─────▼──────────────────────────────────────────────────────▼─────┐
│                         External Providers                       │
│ OpenAI / Anthropic / Gemini / Embedding / OCR / Whisper / TTS   │
└───────────────────────────────────────────────────────────────────┘
```


## 三、项目目录模板

这是最适合双栈协作的目录结构：

```bash
ai-workspace/
├── apps/
│   ├── web/                    # Next.js 前端 + API Routes
│   │   ├── app/                # App Router 页面 + API
│   │   ├── components/         # React 组件
│   │   ├── store/              # Zustand 状态管理
│   │   ├── styles/             # Tailwind 样式
│   │   ├── prisma/             # 数据库 Schema + 迁移
│   │   ├── Dockerfile
│   │   └── package.json
│   │
│   └── ai-service/             # Python FastAPI AI 服务
│       ├── app/
│       │   ├── api/            # 路由 (chat, rag, health)
│       │   └── main.py         # FastAPI 入口
│       ├── Dockerfile
│       └── pyproject.toml
│
├── docs/                       # 文档
│   └── development.md
│
├── .env.example
├── .dockerignore
├── docker-compose.yml
├── pnpm-workspace.yaml
└── README.md
```

---

## 四、各服务内部拆分

### 4.1 apps/web - Next.js 前端

```bash
apps/web/
├── app/
│   ├── chat/
│   ├── boards/
│   ├── docs/
│   ├── settings/
│   └── billing/
├── components/
│   ├── chat/
│   ├── editor/
│   ├── board/
│   └── common/
├── lib/
│   ├── api-client.ts
│   ├── auth.ts
│   └── stream.ts
└── middleware.ts

```

**职责**：
- 聊天 UI、Board 项目页
- 文档编辑器
- 任务状态展示
- 流式结果显示
- 登录与设置

### 4.2 apps/api - Next.js API 网关

```bash
apps/api/
├── app/
│   ├── api/
│   │   ├── auth/
│   │   │   ├── login/route.ts
│   │   │   └── register/route.ts
│   │   ├── boards/route.ts
│   │   ├── chats/
│   │   │   ├── route.ts
│   │   │   └── [chatId]/stream/route.ts
│   │   ├── files/
│   │   │   ├── presign/route.ts
│   │   │   └── complete/route.ts
│   │   └── tasks/
│   │       ├── route.ts
│   │       └── [taskId]/route.ts
│   └── layout.tsx
├── lib/
│   └── middleware.ts       # JWT 认证
├── package.json
└── next.config.js
```

**职责**：
- 接收前端请求
- 校验用户、组织、权限
- 检查 credits / plan
- 保存 chat metadata
- 调用 Python 服务
- 转发流式响应
- 发异步任务到队列

### 4.3 apps/ai-service - Python AI 服务

```bash
apps/ai-service/
├── app/
│   ├── api/
│   │   ├── routes_chat.py
│   │   ├── routes_rag.py
│   │   ├── routes_agent.py
│   │   └── routes_health.py
│   ├── core/
│   │   ├── config.py
│   │   ├── logging.py
│   │   └── security.py
│   ├── llm/
│   │   ├── router.py
│   │   ├── openai_client.py
│   │   ├── anthropic_client.py
│   │   └── gemini_client.py
│   ├── rag/
│   │   ├── ingest.py
│   │   ├── chunking.py
│   │   ├── embeddings.py
│   │   ├── retriever.py
│   │   └── reranker.py
│   ├── agents/
│   │   ├── chat_agent.py
│   │   ├── research_agent.py
│   │   └── tools/
│   │       ├── web_search.py
│   │       ├── board_search.py
│   │       └── summarize_doc.py
│   ├── workflows/
│   │   ├── board_qa_graph.py
│   │   ├── report_graph.py
│   │   └── content_pipeline_graph.py
│   ├── memory/
│   │   ├── board_memory.py
│   │   └── session_memory.py
│   ├── schemas/
│   └── main.py
├── tests/
└── pyproject.toml

```

**职责**：
- LLM 路由
- Embeddings / retrieval / rerank
- LangChain agent
- LangGraph workflow
- 工具调用
- 同步和流式响应

### 4.4 apps/worker - Python 异步任务

```bash
apps/worker/
├── worker/
│   ├── tasks/
│   │   ├── ingest_document.py
│   │   ├── summarize_board.py
│   │   ├── generate_slides.py
│   │   ├── transcribe_audio.py
│   │   └── reindex_board.py
│   ├── schedulers/
│   ├── celery_app.py
│   └── main.py
└── pyproject.toml

```

**适合做**：
- 文档入库
- 批量 embedding
- 视频转录
- 多文档总结
- 每日/每周报告
- 定时任务执行

---

## 五、数据库设计

### 5.1 核心业务表

```sql
-- 用户与组织
users
organizations
memberships

-- Board 相关
boards
board_members

-- 文档与知识
files
documents
document_chunks

-- 聊天与消息
chats
messages

-- 任务系统
tasks

-- 订阅与计费
subscriptions
credit_usages

-- AI 记忆
memories
tool_runs
```

### 5.2 核心表结构

#### boards (项目/画板)
```sql
CREATE TABLE boards (
  id UUID PRIMARY KEY,
  org_id UUID NOT NULL,
  title VARCHAR(255),
  description TEXT,
  created_by UUID,
  created_at TIMESTAMPTZ,
  updated_at TIMESTAMPTZ
);
```

#### documents (文档)
```sql
CREATE TABLE documents (
  id UUID PRIMARY KEY,
  board_id UUID NOT NULL,
  file_id UUID,
  source_type VARCHAR(50),  -- pdf/web/notion/youtube/text
  title VARCHAR(500),
  content_text TEXT,
  status VARCHAR(50),       -- pending/processed/failed
  created_at TIMESTAMPTZ,
  updated_at TIMESTAMPTZ
);
```

#### document_chunks (文档切片 + 向量)
```sql
CREATE TABLE document_chunks (
  id UUID PRIMARY KEY,
  document_id UUID NOT NULL,
  board_id UUID NOT NULL,
  chunk_index INT,
  content TEXT,
  embedding vector(1536),
  metadata JSONB,
  created_at TIMESTAMPTZ
);
```

#### chats (会话)
```sql
CREATE TABLE chats (
  id UUID PRIMARY KEY,
  board_id UUID NOT NULL,
  user_id UUID NOT NULL,
  title VARCHAR(255),
  mode VARCHAR(50),         -- ask/agent/workflow
  created_at TIMESTAMPTZ,
  updated_at TIMESTAMPTZ
);
```

#### messages (消息)
```sql
CREATE TABLE messages (
  id UUID PRIMARY KEY,
  chat_id UUID NOT NULL,
  role VARCHAR(50),         -- user/assistant/tool/system
  content TEXT,
  citations JSONB,
  created_at TIMESTAMPTZ
);
```

#### tasks (异步任务)
```sql
CREATE TABLE tasks (
  id UUID PRIMARY KEY,
  board_id UUID,
  chat_id UUID,
  type VARCHAR(50),         -- ingest/report/slides/transcription
  status VARCHAR(50),       -- queued/running/success/failed
  payload JSONB,
  result JSONB,
  created_at TIMESTAMPTZ,
  updated_at TIMESTAMPTZ
);
```

---

## 六、Next.js 与 Python 边界

> **这是最重要的，否则项目会很快混乱**

### 6.1 Next.js API 层职责
- ✅ 登录、注册、组织、权限
- ✅ Board CRUD
- ✅ 文件上传签名
- ✅ 账单、积分、限流
- ✅ 发起 AI 请求
- ✅ 存聊天元数据
- ✅ 流式转发给前端

### 6.2 Python 层职责

- ✅ 检索、重排、上下文构建
- ✅ Prompt 组装
- ✅ LLM 调用
- ✅ Agent、工具、workflow
- ✅ 输出结构化结果
- ✅ 长任务执行

### 6.3 不要这样做 ❌

- ❌ 不要在 Next.js 里写核心 RAG 逻辑
- ❌ 不要在 Python 里做完整用户系统
- ❌ 不要两边同时维护业务规则

---

## 七、服务间通信

### 7.1 同步通信: HTTP

**最简单，也最好落地**

#### Next.js 调用 Python
```typescript
// app/api/chats/[chatId]/stream/route.ts
import { NextRequest } from 'next/server'

export async function POST(req: NextRequest) {
  const pyResponse = await fetch(`${AI_SERVICE_URL}/chat/stream`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "X-Internal-Token": process.env.AI_SHARED_SECRET!,
    },
    body: JSON.stringify({ userId, chatId, message, mode: "ask" })
  })

  return new Response(pyResponse.body, {
    headers: { "Content-Type": "text/event-stream" }
  })
}
```

#### Python 提供接口
```python
@app.post(“/chat/stream”)
async def chat_stream(req: ChatRequest):
    return StreamingResponse(
        stream_chat(req),
        media_type=”text/event-stream”
    )
```

### 7.2 异步通信: 消息队列

**长任务必须使用**

#### 流程
```
用户点”生成周报”
    ↓
API 记录 tasks 表
    ↓
发消息到 Redis / RabbitMQ
    ↓
Worker 拉任务
    ↓
调 LangGraph 工作流
    ↓
结果写回数据库 / S3
```

---

## 八、流式输出实现

**推荐链路**: `前端 ← Next.js SSE ← Python SSE`

### 8.1 Python 端输出
```python
async def stream_chat(req):
    async for chunk in agent.astream(req.message):
        yield f"data: {json.dumps({'token': chunk})}\n\n"
```

### 8.2 Next.js 端转发
```typescript
// Next.js API Route - 流式转发
return new Response(pyResponse.body, {
  headers: {
    "Content-Type": "text/event-stream",
    "Cache-Control": "no-cache",
    "Connection": "keep-alive",
  },
})
```

### 8.3 前端接收
```javascript
const eventSource = new EventSource(`/api/chats/${chatId}/stream`);
eventSource.onmessage = (event) => {
  const data = JSON.parse(event.data);
  appendToken(data.token);
};
```

---

## 九、最小 API 设计

### 9.1 Next.js API Routes（暴露给前端）

| 方法 | 路径 | 说明 |
|------|------|------|
| POST | `/api/chats` | 创建 chat |
| POST | `/api/chats/:chatId/stream` | 发送消息并流式返回 |
| POST | `/api/files/presign` | 上传文件 - 获取签名 |
| POST | `/api/files/complete` | 上传文件 - 完成 |
| POST | `/api/tasks` | 创建任务 |
| GET | `/api/tasks/:taskId` | 查任务状态 |

### 9.2 Python 暴露给 Next.js

| 方法 | 路径 | 说明 |
|------|------|------|
| POST | `/chat/stream` | 流式聊天 |
| POST | `/rag/retrieve` | 文档检索 |
| POST | `/agent/run` | 启动 agent 工作流 |
| POST | `/ingest/document` | 处理文档 |
| GET | `/health` | 健康检查 |

---

## 十、RAG 链路

### 10.1 文档入库流程

```
upload file
    ↓
Next.js 写 file 记录
    ↓
Worker 拉文件
    ↓
提取文本 → chunk → embedding
    ↓
写 document_chunks
    ↓
status = processed
```

### 10.2 问答流程

```
user asks
    ↓
Next.js 认证
    ↓
Python 检索 board 相关 chunks
    ↓
rerank → 组装 prompt → LLM 回答
    ↓
带 citations 返回
```

---

## 十一、LangChain & LangGraph

### 11.1 用 LangChain 的地方

- ✅ 简单问答 agent
- ✅ Tool calling
- ✅ Structured output
- ✅ Retriever 封装
- ✅ Prompt / parser 管理

### 11.2 用 LangGraph 的地方

- ✅ 多步骤报告生成
- ✅ 审批流程
- ✅ 研究 agent
- ✅ “检索 → 总结 → 再检索 → 输出多格式”流程
- ✅ 可恢复长任务

---

## 十二、LangGraph 工作流示例

**场景**: 生成项目周报

```
[load board context]
        ↓
[retrieve recent docs]
        ↓
[summarize updates]
        ↓
[extract risks]
        ↓
[generate final report]
        ↓
[save artifact]
```

### 节点设计

```python
nodes = {
    “load_board_context”: load_board_context,
    “retrieve_documents”: retrieve_documents,
    “summarize_chunks”: summarize_chunks,
    “extract_key_points”: extract_key_points,
    “draft_report”: draft_report,
    “human_review_optional”: human_review_optional,
    “save_report”: save_report
}
```

---

## 十三、代码骨架

### 13.1 Python: FastAPI 主入口

```python
from fastapi import FastAPI
from fastapi.responses import StreamingResponse

app = FastAPI()

@app.get(“/health”)
def health():
    return {“ok”: True}

@app.post(“/chat/stream”)
async def chat_stream(payload: dict):
    async def gen():
        for token in [“你好”, “，”, “这是”, “流式”, “输出”]:
            yield f”data: {token}\n\n”
    return StreamingResponse(gen(), media_type=”text/event-stream”)
```

### 13.2 Next.js: API Route 转发流

```typescript
// app/api/chats/[chatId]/stream/route.ts
import { NextRequest } from 'next/server'

export async function POST(req: NextRequest) {
  const { chatId } = req.params
  const { message } = await req.json()

  const pyResponse = await fetch(“http://ai-service:8000/chat/stream”, {
    method: “POST”,
    headers: { “Content-Type”: “application/json” },
    body: JSON.stringify({ message }),
  })

  if (!pyResponse.body) {
    return new Response(null, { status: 500 })
  }

  return new Response(pyResponse.body, {
    headers: {
      “Content-Type”: “text/event-stream”,
      “Cache-Control”: “no-cache”,
    },
  })
}
```

---

## 十四、Docker 部署

### 14.1 快速启动

```bash
# 1. 复制环境变量
cp .env.example .env
# 编辑 .env，填入 OPENAI_API_KEY 等配置

# 2. 构建并启动全部服务
docker compose up -d --build

# 3. 首次运行，执行数据库迁移
docker compose exec web npx prisma migrate deploy
```

启动后访问：
| 服务 | 地址 |
|------|------|
| 前端 | http://localhost:3000 |
| AI 服务 | http://localhost:8000 |
| Postgres | localhost:5432 |
| Redis | localhost:6379 |

### 14.2 服务编排

```yaml
# docker-compose.yml
services:
  db:
    image: pgvector/pgvector:pg16
    environment:
      POSTGRES_USER: postgres
      POSTGRES_PASSWORD: postgres
      POSTGRES_DB: ai-workspace
    volumes:
      - pgdata:/var/lib/postgresql/data
    healthcheck:
      test: [“CMD-SHELL”, “pg_isready -U postgres”]
      interval: 5s
      timeout: 5s
      retries: 5

  redis:
    image: redis:7-alpine
    volumes:
      - redisdata:/data
    healthcheck:
      test: [“CMD”, “redis-cli”, “ping”]
      interval: 5s
      timeout: 5s
      retries: 5

  ai-service:
    build:
      context: ./apps/ai-service
    environment:
      - OPENAI_API_KEY=${OPENAI_API_KEY}
      - OPENAI_BASE_URL=${OPENAI_BASE_URL}
      - LLM_MODEL=${LLM_MODEL}
      - DATABASE_URL=postgresql://postgres:postgres@db:5432/ai-workspace
      - REDIS_URL=redis://redis:6379
    depends_on:
      db:    { condition: service_healthy }
      redis: { condition: service_healthy }

  web:
    build:
      context: .
      dockerfile: apps/web/Dockerfile
    environment:
      - DATABASE_URL=postgresql://postgres:postgres@db:5432/ai-workspace
      - REDIS_URL=redis://redis:6379
      - AI_SERVICE_URL=http://ai-service:8000
      - NEXT_PUBLIC_API_URL=http://localhost:3000
    depends_on:
      db:    { condition: service_healthy }
      redis: { condition: service_healthy }
      ai-service: { condition: service_started }

volumes:
  pgdata:
  redisdata:
```

### 14.3 Dockerfile 说明

**apps/web/Dockerfile** — Next.js 多阶段构建：
- `deps` 阶段：安装依赖（利用 Docker 缓存）
- `builder` 阶段：Prisma generate + Next.js build（standalone 输出）
- `runner` 阶段：仅包含生产所需文件，以非 root 用户运行

**apps/ai-service/Dockerfile** — FastAPI 服务：
- 基于 python:3.12-slim，从 pyproject.toml 安装依赖
- uvicorn 启动，监听 8000 端口

### 14.4 常用命令

```bash
# 查看日志
docker compose logs -f web
docker compose logs -f ai-service

# 重新构建（代码变更后）
docker compose up -d --build

# 停止并清除
docker compose down

# 停止并清除数据卷
docker compose down -v
```

---

## 十五、常见坑点

### ⚠️ 1. 权限边界不清

Python 不要直接相信前端参数，必须由 Node 注入可信的 `user_id / board_id / org_id / permissions`。

### ⚠️ 2. 长任务阻塞 API

AI 重任务不要直接在请求线程跑，丢到 worker。

### ⚠️ 3. 聊天和 artifact 没拆开

聊天消息是聊天消息，生成的报告、页面、幻灯片要单独存对象。

### ⚠️ 4. embeddings 重算成本太高

文档 hash 去重，别每次都重建。

### ⚠️ 5. 没有 trace

至少给每次请求一个 `request_id / trace_id`，Node 和 Python 统一透传。

---

## 十六、开发顺序

### ✅ 第 1 阶段: 已完成 - 基础链路跑通
- Next.js 聊天页（输入框 + 流式显示）
- API Routes 流式转发
- Python chat stream（SSE）
- 全链路：Browser → :3000 → :8000 → SSE 流式返回

### 🎯 第 2 阶段: 已完成 - 接入真实 LLM
- Python 接入智谱 GLM（兼容 OpenAI 接口）
- 流式 token 输出
- SSE 全链路跑通

### ✅ 第 3 阶段: 已完成 - 接数据库 + UI
- Prisma + Postgres
- users, boards, chats, messages, files, tasks 表
- Board CRUD + 聊天消息持久化
- 侧边栏 + Board 详情页 + 文件管理 + 任务页

### ✅ 第 4 阶段: 已完成 - 接 RAG
- 文件上传（拖拽/选择，支持 txt/md/csv 等纯文本）
- 文档解析、chunk + embedding（智谱 embedding-2，1024维真向量）
- pgvector + HNSW 索引向量检索
- board 检索问答（Chat 自动注入 RAG 上下文）

### 🔄 第 5 阶段: 接 Agent & Worker
- Agent 工具调用
- Worker 异步任务
- LangGraph 工作流

### 🚀 第 6 阶段: 生产准备
- 鉴权（JWT）
- credits / rate limit
- Docker Compose ✅
- 监控 & 日志

---

## 十七、当前技术栈

| 组件 | 技术 | 状态 |
|------|------|------|
| 前端 + API | Next.js (App Router) | ✅ 运行中 |
| AI 服务 | FastAPI + LangChain | ✅ 运行中 |
| 数据库 | Postgres + pgvector | ✅ 运行中 |
| 队列 | Redis + Celery | 🔜 待接入 |
| 存储 | S3/MinIO | 🔜 待接入 |
| 认证 | JWT | 🔜 待接入 |
| 部署 | Docker Compose | ✅ 已完成 |

---

**📝 文档版本**: v1.2
**📅 更新日期**: 2026-04-10