import { NextRequest } from 'next/server'
import { db } from '@/app/lib/db'

const AI_SERVICE_URL = process.env.AI_SERVICE_URL || 'http://localhost:8000'
const AI_SHARED_SECRET = process.env.AI_SHARED_SECRET || 'internal-secret'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

function tokenize(input: string): string[] {
  return input
    .toLowerCase()
    .split(/[^a-z0-9\u4e00-\u9fff]+/i)
    .map((t) => t.trim())
    .filter((t) => t.length >= 2)
}

function rankContexts(query: string, contexts: string[]) {
  const queryTokens = Array.from(new Set(tokenize(query)))
  return contexts
    .map((ctx) => {
      const docTokens = new Set(tokenize(ctx))
      let score = 0
      for (const token of queryTokens) {
        if (docTokens.has(token)) score += 1
      }
      return { ctx, score }
    })
    .sort((a, b) => b.score - a.score)
}

export async function POST(req: NextRequest) {
  const { message, chatId } = await req.json()

  let boardId: string | null = null
  let retrievalContexts: string[] = []
  let citations: Array<{ title: string; source: string }> = []

  if (chatId) {
    const chat = await db.chat.findUnique({
      where: { id: chatId },
      select: { boardId: true },
    })
    boardId = chat?.boardId ?? null
  }

  if (boardId) {
    try {
      const ragRes = await fetch(`${AI_SERVICE_URL}/rag/retrieve`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Internal-Token': AI_SHARED_SECRET,
        },
        body: JSON.stringify({
          boardId,
          query: message,
          topK: 5,
        }),
      })
      if (ragRes.ok) {
        const ragData = await ragRes.json()
        const items = (ragData.items || []) as Array<{
          title: string
          source: string
          content: string
        }>
        retrievalContexts = items.map((item) => item.content)
        citations = items.map((item) => ({
          title: item.title || 'Untitled',
          source: item.source || 'unknown',
        }))
      }
    } catch {}

    // Python RAG 不可用时，fallback 到本地 metadata 检索
    if (retrievalContexts.length === 0) {
      const docs = await db.document.findMany({
        where: { boardId },
        include: { file: true },
        orderBy: { updatedAt: 'desc' },
        take: 30,
      })

      const rawContexts = docs.map((doc) => {
        const title = doc.title || doc.file?.filename || 'Untitled'
        const sourceType = doc.sourceType || 'unknown'
        const sourceFile = doc.file?.filename || 'N/A'
        return `文档: ${title} | 类型: ${sourceType} | 文件: ${sourceFile} | 状态: ${doc.status}`
      })

      const ranked = rankContexts(message, rawContexts)
      retrievalContexts = ranked.slice(0, 5).map((item) => item.ctx)

      citations = docs.slice(0, 5).map((doc) => ({
        title: doc.title || doc.file?.filename || 'Untitled',
        source: doc.file?.filename || doc.sourceType,
      }))
    }
  }

  // 保存用户消息到数据库
  if (chatId) {
    await db.message.create({
      data: { chatId, role: 'user', content: message },
    })
  }

  try {
    const pyResponse = await fetch(`${AI_SERVICE_URL}/chat/stream`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Internal-Token': AI_SHARED_SECRET,
      },
      body: JSON.stringify({
        userId: 'dev-user',
        chatId: chatId || 'dev-chat',
        message,
        mode: 'ask',
        boardId,
        retrievalContexts,
      }),
    })

    if (!pyResponse.body) {
      return new Response(JSON.stringify({ error: 'No response body' }), {
        status: 500,
        headers: { 'Content-Type': 'application/json' },
      })
    }

    // 收集完整回复用于保存
    let fullContent = ''

    const encoder = new TextEncoder()
    const stream = new ReadableStream({
      async start(controller) {
        const reader = pyResponse.body!.getReader()
        const decoder = new TextDecoder()

        try {
          while (true) {
            const { done, value } = await reader.read()
            if (done) break
            const chunk = decoder.decode(value, { stream: true })
            fullContent += chunk
            controller.enqueue(encoder.encode(chunk))
          }
        } catch {
          // stream ended
        } finally {
          controller.close()

          // 流结束后保存 AI 回复到数据库
          if (chatId && fullContent) {
            const tokens: string[] = []
            for (const line of fullContent.split('\n')) {
              if (line.startsWith('data: ')) {
                try {
                  const parsed = JSON.parse(line.slice(6))
                  if (parsed.token) tokens.push(parsed.token)
                } catch {}
              }
            }
            if (tokens.length > 0) {
              await db.message.create({
                data: {
                  chatId,
                  role: 'assistant',
                  content: tokens.join(''),
                  citations,
                },
              })
            }
          }
        }
      },
    })

    return new Response(stream, {
      headers: {
        'Content-Type': 'text/event-stream',
        'Cache-Control': 'no-cache, no-transform',
        'Connection': 'keep-alive',
        'X-Accel-Buffering': 'no',
      },
    })
  } catch {
    return new Response(JSON.stringify({ error: 'Failed to connect to AI service' }), {
      status: 502,
      headers: { 'Content-Type': 'application/json' },
    })
  }
}
