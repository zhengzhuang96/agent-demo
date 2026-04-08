import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/app/lib/db'

export async function GET(
  _req: NextRequest,
  { params }: { params: { chatId: string } }
) {
  const messages = await db.message.findMany({
    where: { chatId: params.chatId },
    orderBy: { createdAt: 'asc' },
  })
  return NextResponse.json({ messages })
}
