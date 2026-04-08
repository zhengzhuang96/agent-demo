'use client'

import { useEffect } from 'react'
import { useRouter } from 'next/navigation'

export default function BoardPage({ params }: { params: { boardId: string } }) {
  const router = useRouter()
  useEffect(() => {
    router.replace(`/boards/${params.boardId}/chat`)
  }, [router, params.boardId])
  return null
}
