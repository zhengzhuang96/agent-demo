'use client'

import { useState } from 'react'
import { useAppStore } from '@/store/app-store'

export default function DocsPage({ params }: { params: { boardId: string } }) {
  const { boardId } = params
  const files = useAppStore((s) => s.files[boardId] || [])
  const addFile = useAppStore((s) => s.addFile)
  const [dragActive, setDragActive] = useState(false)

  function handleDrop(e: React.DragEvent) {
    e.preventDefault()
    setDragActive(false)
    const droppedFiles = Array.from(e.dataTransfer.files)
    droppedFiles.forEach((f) => {
      addFile({
        id: 'file-' + Date.now() + '-' + Math.random().toString(36).slice(2, 6),
        filename: f.name,
        size: f.size,
        status: 'processing',
        uploadedAt: new Date().toISOString(),
      })
    })
  }

  function handleSelect(e: React.ChangeEvent<HTMLInputElement>) {
    const selected = Array.from(e.target.files || [])
    selected.forEach((f) => {
      addFile({
        id: 'file-' + Date.now() + '-' + Math.random().toString(36).slice(2, 6),
        filename: f.name,
        size: f.size,
        status: 'processing',
        uploadedAt: new Date().toISOString(),
      })
    })
  }

  function formatSize(bytes: number) {
    if (bytes < 1024) return bytes + ' B'
    if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + ' KB'
    return (bytes / (1024 * 1024)).toFixed(1) + ' MB'
  }

  const statusColors: Record<string, string> = {
    uploading: 'text-yellow-600',
    processing: 'text-blue-600',
    ready: 'text-green-600',
    failed: 'text-red-600',
  }

  return (
    <div className="h-full flex flex-col">
      <header className="border-b px-6 py-3 flex items-center justify-between">
        <h2 className="font-medium">Documents</h2>
        <label className="px-3 py-1.5 text-sm bg-blue-600 text-white rounded-md hover:bg-blue-700 cursor-pointer">
          Upload
          <input type="file" multiple className="hidden" onChange={handleSelect} />
        </label>
      </header>

      <div
        className="flex-1 overflow-y-auto p-6"
        onDragOver={(e) => { e.preventDefault(); setDragActive(true) }}
        onDragLeave={() => setDragActive(false)}
        onDrop={handleDrop}
      >
        {dragActive && (
          <div className="border-2 border-dashed border-blue-400 rounded-lg p-12 text-center text-blue-600 mb-4">
            Drop files here to upload
          </div>
        )}

        {files.length === 0 ? (
          <div className="text-center text-gray-400 mt-20">
            <p className="text-lg">No documents yet</p>
            <p className="text-sm mt-1">Upload files to build your knowledge base</p>
          </div>
        ) : (
          <div className="space-y-2">
            {files.map((file) => (
              <div key={file.id} className="flex items-center justify-between p-3 bg-white rounded-lg border">
                <div className="flex items-center gap-3">
                  <div className="w-8 h-8 rounded bg-gray-100 flex items-center justify-center text-sm text-gray-500">
                    {file.filename.split('.').pop()?.toUpperCase()?.slice(0, 3) || '?'}
                  </div>
                  <div>
                    <p className="text-sm font-medium">{file.filename}</p>
                    <p className="text-xs text-gray-500">{formatSize(file.size)}</p>
                  </div>
                </div>
                <span className={`text-xs font-medium ${statusColors[file.status]}`}>
                  {file.status}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}
