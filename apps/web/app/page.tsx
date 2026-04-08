'use client'

import { useState, useEffect } from 'react'
import Link from 'next/link'

interface Board {
  id: string
  title: string
  description: string | null
  createdAt: string
}

export default function Home() {
  const [boards, setBoards] = useState<Board[]>([])
  const [showForm, setShowForm] = useState(false)
  const [title, setTitle] = useState('')
  const [desc, setDesc] = useState('')

  useEffect(() => {
    fetch('/api/boards').then(r => r.json()).then(data => setBoards(data.boards || []))
  }, [])

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault()
    const t = title.trim()
    if (!t) return
    const res = await fetch('/api/boards', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ title: t, description: desc.trim() }),
    })
    const { board } = await res.json()
    setBoards(prev => [board, ...prev])
    setTitle('')
    setDesc('')
    setShowForm(false)
  }

  return (
    <div className="h-full flex flex-col">
      <header className="border-b px-6 py-4 flex items-center justify-between">
        <h1 className="text-xl font-semibold">My Boards</h1>
        <button
          onClick={() => setShowForm(!showForm)}
          className="px-3 py-1.5 text-sm bg-blue-600 text-white rounded-md hover:bg-blue-700"
        >
          + New Board
        </button>
      </header>

      {showForm && (
        <form onSubmit={handleCreate} className="border-b px-6 py-4 bg-gray-50 flex gap-3 items-end">
          <div className="flex-1">
            <label className="block text-sm text-gray-600 mb-1">Title</label>
            <input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="w-full rounded-md border px-3 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
              placeholder="Board name"
              autoFocus
            />
          </div>
          <div className="flex-1">
            <label className="block text-sm text-gray-600 mb-1">Description</label>
            <input
              value={desc}
              onChange={(e) => setDesc(e.target.value)}
              className="w-full rounded-md border px-3 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
              placeholder="Optional"
            />
          </div>
          <button type="submit" className="px-4 py-1.5 text-sm bg-blue-600 text-white rounded-md hover:bg-blue-700">
            Create
          </button>
        </form>
      )}

      <div className="flex-1 overflow-y-auto p-6">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {boards.map((board) => (
            <Link
              key={board.id}
              href={`/boards/${board.id}`}
              className="block p-5 bg-white rounded-lg border hover:border-blue-300 hover:shadow-sm transition"
            >
              <h2 className="font-medium text-gray-900">{board.title}</h2>
              {board.description && (
                <p className="mt-1 text-sm text-gray-500 line-clamp-2">{board.description}</p>
              )}
            </Link>
          ))}
        </div>
      </div>
    </div>
  )
}
