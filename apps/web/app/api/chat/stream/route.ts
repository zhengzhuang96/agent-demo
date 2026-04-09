import { NextRequest } from 'next/server'
import { db } from '@/app/lib/db'
import { retrieveChunks } from '@/app/lib/rag-db'
import { AI_SERVICE_URL, AI_SHARED_SECRET } from '@/app/lib/ai-service'
import { rankContexts } from '@/app/lib/text-search'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

export async function POST(req: NextRequest) {
  const { message, chatId } = await req.json()

  let boardId: string | null = null
  let retrievalContexts: string[] = []
  let citations: Array<{ title: string; source: string }> = []
  let history: Array<{ role: string; content: string }> = []

  if (chatId) {
    const chat = await db.chat.findUnique({
      where: { id: chatId },
      select: { boardId: true },
    })
    boardId = chat?.boardId ?? null

    const pastMessages = await db.message.findMany({
      where: { chatId },
      orderBy: { createdAt: 'asc' },
      select: { role: true, content: true },
    })
    history = pastMessages.map((m) => ({ role: m.role, content: m.content }))
  }

  if (boardId) {
    try {
      // Step 1: Call Python for query embedding (pure AI)
      const embedRes = await fetch(`${AI_SERVICE_URL}/rag/embed`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Internal-Token': AI_SHARED_SECRET,
        },
        body: JSON.stringify({ texts: [message] }),
      })

      if (embedRes.ok) {
        const embedData = await embedRes.json()
        const embeddings: number[][] = embedData.embeddings || []

        // Step 2: Next.js does local vector search
        if (embeddings.length > 0) {
          const chunks = await retrieveChunks(boardId, embeddings[0], 5)
          // 只使用相关性分数 > 0.3 的片段，避免不相关内容干扰对话
          const relevant = chunks.filter((c) => c.score > 0.3)
          retrievalContexts = relevant.map((c) => c.content)
          citations = relevant.map((c) => ({
            title: c.title || 'Untitled',
            source: c.source || 'unknown',
          }))
        }
      }
    } catch {}

    // Fallback to local metadata search if RAG unavailable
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
        history,
      }),
    })

    if (!pyResponse.body) {
      return new Response(JSON.stringify({ error: 'No response body' }), {
        status: 500,
        headers: { 'Content-Type': 'application/json' },
      })
    }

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
