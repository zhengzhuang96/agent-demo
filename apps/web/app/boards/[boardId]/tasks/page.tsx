'use client'

import { useState, useEffect } from 'react'

interface Task {
  id: string
  type: string
  status: string
  result: string | null
  createdAt: string
}

export default function BoardTasksPage({ params }: { params: { boardId: string } }) {
  const [tasks, setTasks] = useState<Task[]>([])

  useEffect(() => {
    fetch('/api/tasks').then(r => r.json()).then(data => setTasks(data.tasks || []))
  }, [])

  const statusColors: Record<string, string> = {
    queued: 'bg-yellow-100 text-yellow-700',
    running: 'bg-blue-100 text-blue-700',
    success: 'bg-green-100 text-green-700',
    failed: 'bg-red-100 text-red-700',
  }

  return (
    <div className="h-full flex flex-col">
      <header className="border-b px-6 py-3">
        <h2 className="font-medium">Tasks</h2>
      </header>

      <div className="flex-1 overflow-y-auto p-6">
        {tasks.length === 0 ? (
          <div className="text-center text-gray-400 mt-20">
            <p className="text-lg">No tasks yet</p>
            <p className="text-sm mt-1">Tasks will appear here when you generate reports or process documents</p>
          </div>
        ) : (
          <div className="space-y-2">
            {tasks.map((task) => (
              <div key={task.id} className="p-4 bg-white rounded-lg border">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm font-medium">{task.type}</p>
                    <p className="text-xs text-gray-500">{new Date(task.createdAt).toLocaleString()}</p>
                  </div>
                  <span className={`text-xs font-medium px-2 py-1 rounded ${statusColors[task.status]}`}>
                    {task.status}
                  </span>
                </div>
                {task.result && typeof task.result === 'string' && (
                  <p className="mt-2 text-sm text-gray-600">{task.result}</p>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}
