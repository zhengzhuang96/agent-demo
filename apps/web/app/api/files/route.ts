import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/app/lib/db'

const AI_SERVICE_URL = process.env.AI_SERVICE_URL || 'http://localhost:8000'
const AI_SHARED_SECRET = process.env.AI_SHARED_SECRET || 'internal-secret'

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

  // 同时创建 document 记录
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
      const ragRes = await fetch(`${AI_SERVICE_URL}/rag/index`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Internal-Token': AI_SHARED_SECRET,
        },
        body: JSON.stringify({
          boardId,
          documentId: document.id,
          title: filename,
          source: filename,
          content,
        }),
      })
      if (ragRes.ok) {
        const data = await ragRes.json()
        chunkCount = data.chunkCount || 0
        indexOk = true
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
