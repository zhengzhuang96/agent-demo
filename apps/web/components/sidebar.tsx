'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useState, useEffect } from 'react'

interface Board {
  id: string
  title: string
}

export default function Sidebar() {
  const [boards, setBoards] = useState<Board[]>([])
  const pathname = usePathname()

  useEffect(() => {
    fetch('/api/boards').then(r => r.json()).then(data => setBoards(data.boards || []))
  }, [])

  return (
    <aside className="w-60 border-r bg-white flex flex-col h-full">
      <div className="p-4 border-b">
        <Link href="/" className="text-lg font-semibold hover:text-blue-600">
          AI Workspace
        </Link>
      </div>

      <nav className="flex-1 overflow-y-auto p-2">
        <div className="mb-2">
          <Link
            href="/"
            className={`block px-3 py-2 rounded-md text-sm ${
              pathname === '/' ? 'bg-blue-50 text-blue-700' : 'text-gray-700 hover:bg-gray-100'
            }`}
          >
            Home
          </Link>
        </div>

        <div className="mt-4 mb-1 px-3 text-xs font-medium text-gray-400 uppercase tracking-wider">
          Boards
        </div>
        {boards.map((board) => (
          <Link
            key={board.id}
            href={`/boards/${board.id}`}
            className={`block px-3 py-2 rounded-md text-sm truncate ${
              pathname.startsWith(`/boards/${board.id}`)
                ? 'bg-blue-50 text-blue-700'
                : 'text-gray-700 hover:bg-gray-100'
            }`}
          >
            {board.title}
          </Link>
        ))}

        <div className="mt-4 mb-1 px-3 text-xs font-medium text-gray-400 uppercase tracking-wider">
          Tasks
        </div>
        <Link
          href="/tasks"
          className={`block px-3 py-2 rounded-md text-sm ${
            pathname === '/tasks' ? 'bg-blue-50 text-blue-700' : 'text-gray-700 hover:bg-gray-100'
          }`}
        >
          All Tasks
        </Link>
      </nav>
    </aside>
  )
}
