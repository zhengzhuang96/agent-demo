import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/app/lib/db'

export async function GET() {
  const tasks = await db.task.findMany({
    orderBy: { createdAt: 'desc' },
  })
  return NextResponse.json({ tasks })
}

export async function POST(req: NextRequest) {
  const { boardId, type, payload } = await req.json()

  if (!boardId || !type) {
    return NextResponse.json({ error: 'boardId and type are required' }, { status: 400 })
  }

  const task = await db.task.create({
    data: { boardId, type, payload: payload || null, status: 'queued' },
  })
  return NextResponse.json({ task }, { status: 201 })
}
