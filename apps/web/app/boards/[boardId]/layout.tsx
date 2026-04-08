'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useAppStore } from '@/store/app-store'

export default function BoardLayout({
  children,
  params,
}: {
  children: React.ReactNode
  params: { boardId: string }
}) {
  const { boards } = useAppStore()
  const board = boards.find((b) => b.id === params.boardId)
  const pathname = usePathname()

  const tabs = [
    { label: 'Chat', href: `/boards/${params.boardId}/chat` },
    { label: 'Docs', href: `/boards/${params.boardId}/docs` },
    { label: 'Tasks', href: `/boards/${params.boardId}/tasks` },
  ]

  return (
    <div className="h-full flex flex-col">
      <header className="border-b px-6 py-3">
        <div className="flex items-center gap-3">
          <Link href="/" className="text-sm text-gray-500 hover:text-gray-700">
            Boards
          </Link>
          <span className="text-gray-300">/</span>
          <h1 className="font-medium">{board?.title || 'Board'}</h1>
        </div>
        <nav className="flex gap-1 mt-2">
          {tabs.map((tab) => (
            <Link
              key={tab.href}
              href={tab.href}
              className={`px-3 py-1.5 text-sm rounded-md ${
                pathname === tab.href
                  ? 'bg-blue-50 text-blue-700 font-medium'
                  : 'text-gray-600 hover:bg-gray-100'
              }`}
            >
              {tab.label}
            </Link>
          ))}
        </nav>
      </header>
      <div className="flex-1 overflow-hidden">{children}</div>
    </div>
  )
}
