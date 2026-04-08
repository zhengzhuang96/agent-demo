# Development Guide

## Prerequisites

- Node.js 20+
- pnpm (`corepack enable`)
- Python 3.10+

```bash
node --version     # >= 20
pnpm --version     # 如没有: corepack enable
python3 --version  # >= 3.10
```

## Quick Start

需要 2 个终端。

```bash
# 0. 安装依赖（只需一次）
pnpm install
python3 -m venv .venv
source .venv/bin/activate
cd apps/ai-service && pip install -e .
cd ../..

# 1. 启动 Python AI 服务（终端 1）
source .venv/bin/activate
cd apps/ai-service && uvicorn app.main:app --reload --port 8000

# 2. 启动 Next.js（终端 2）
cd apps/web && pnpm dev
# http://localhost:3000
```

浏览器打开 http://localhost:3000 即可开始聊天。

## 项目结构

```
apps/web/          → Next.js（前端 + API Routes）  :3000
apps/ai-service/   → Python FastAPI                :8000
```

Next.js 的 `app/api/` 目录直接处理 API 请求，转发到 Python 服务。

## 环境变量

`.env` 文件（根目录）：

```
OPENAI_API_KEY=          # LLM API Key
OPENAI_BASE_URL=         # 兼容 API 地址（可选）
LLM_MODEL=               # 模型名（默认 gpt-4o-mini）
AI_SERVICE_URL=http://localhost:8000
AI_SHARED_SECRET=internal-secret
```

## Troubleshooting

```bash
# 端口被占用
lsof -ti:3000 -ti:8000 | xargs kill -9

# Python 依赖问题
rm -rf .venv && python3 -m venv .venv && source .venv/bin/activate
cd apps/ai-service && pip install -e .

# Node 依赖问题
rm -rf node_modules apps/*/node_modules && pnpm install
```
