import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/app/lib/db'

export async function GET() {
  const boards = await db.board.findMany({
    orderBy: { updatedAt: 'desc' },
  })
  return NextResponse.json({ boards })
}

export async function POST(req: NextRequest) {
  const { title, description } = await req.json()

  if (!title?.trim()) {
    return NextResponse.json({ error: 'Title is required' }, { status: 400 })
  }

  const board = await db.board.create({
    data: { title: title.trim(), description: description?.trim() || null },
  })
  return NextResponse.json({ board }, { status: 201 })
}
