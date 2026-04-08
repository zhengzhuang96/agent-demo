import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/app/lib/db'

export async function GET(
  _req: NextRequest,
  { params }: { params: { boardId: string } }
) {
  const board = await db.board.findUnique({ where: { id: params.boardId } })
  if (!board) {
    return NextResponse.json({ error: 'Board not found' }, { status: 404 })
  }
  return NextResponse.json({ board })
}

export async function DELETE(
  _req: NextRequest,
  { params }: { params: { boardId: string } }
) {
  await db.board.delete({ where: { id: params.boardId } })
  return NextResponse.json({ ok: true })
}
