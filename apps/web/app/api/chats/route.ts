import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/app/lib/db'

export async function GET(req: NextRequest) {
  const boardId = req.nextUrl.searchParams.get('boardId')
  if (!boardId) {
    return NextResponse.json({ error: 'boardId is required' }, { status: 400 })
  }

  const chats = await db.chat.findMany({
    where: { boardId },
    orderBy: { createdAt: 'desc' },
  })
  return NextResponse.json({ chats })
}

export async function POST(req: NextRequest) {
  const { boardId, title } = await req.json()

  if (!boardId) {
    return NextResponse.json({ error: 'boardId is required' }, { status: 400 })
  }

  const devUserId = 'dev-user'

  await db.user.upsert({
    where: { id: devUserId },
    update: {},
    create: {
      id: devUserId,
      email: 'dev-user@example.com',
      name: 'Dev User',
    },
  })

  const chat = await db.chat.create({
    data: {
      boardId,
      userId: devUserId,
      title: title || null,
    },
  })
  return NextResponse.json({ chat }, { status: 201 })
}
