import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/app/lib/db'

export async function GET(
  _req: NextRequest,
  { params }: { params: { taskId: string } }
) {
  const task = await db.task.findUnique({ where: { id: params.taskId } })
  if (!task) {
    return NextResponse.json({ error: 'Task not found' }, { status: 404 })
  }
  return NextResponse.json({ task })
}
