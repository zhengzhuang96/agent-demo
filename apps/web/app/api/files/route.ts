import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/app/lib/db'
import { indexChunks } from '@/app/lib/rag-db'
import { AI_SERVICE_URL, AI_SHARED_SECRET } from '@/app/lib/ai-service'

export async function GET(req: NextRequest) {
  const boardId = req.nextUrl.searchParams.get('boardId')
  if (!boardId) {
    return NextResponse.json({ error: 'boardId is required' }, { status: 400 })
  }

  const files = await db.file.findMany({
    where: { boardId },
    orderBy: { createdAt: 'desc' },
  })
  return NextResponse.json({ files })
}

export async function POST(req: NextRequest) {
  const { boardId, filename, size, mimeType, content } = await req.json()

  if (!boardId || !filename) {
    return NextResponse.json({ error: 'boardId and filename are required' }, { status: 400 })
  }

  const file = await db.file.create({
    data: {
      boardId,
      filename,
      size: size || 0,
      mimeType: mimeType || 'application/octet-stream',
      status: 'processing',
    },
  })

  const document = await db.document.create({
    data: {
      boardId,
      fileId: file.id,
      title: filename,
      sourceType: filename.split('.').pop() || 'unknown',
      status: 'processing',
    },
  })

  let chunkCount = 0
  let indexOk = false

  if (typeof content === 'string' && content.trim()) {
    try {
      // Step 1: Call Python for chunking + embedding (pure AI)
      const ragRes = await fetch(`${AI_SERVICE_URL}/rag/chunk-and-embed`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Internal-Token': AI_SHARED_SECRET,
        },
        body: JSON.stringify({ content }),
      })

      if (ragRes.ok) {
        const data = await ragRes.json()
        const chunks: string[] = data.chunks || []
        const embeddings: number[][] = data.embeddings || []

        // Step 2: Next.js handles DB storage locally
        if (chunks.length > 0 && embeddings.length === chunks.length) {
          await indexChunks(boardId, document.id, filename, filename, chunks, embeddings)
          chunkCount = chunks.length
          indexOk = true
        }
      }
    } catch {
      indexOk = false
    }
  }

  await db.file.update({
    where: { id: file.id },
    data: {
      status: indexOk || !content ? 'ready' : 'failed',
    },
  })

  await db.document.update({
    where: { id: document.id },
    data: {
      status: indexOk || !content ? 'ready' : 'failed',
    },
  })

  const updatedFile = await db.file.findUnique({ where: { id: file.id } })
  return NextResponse.json({ file: updatedFile, chunkCount }, { status: 201 })
}
