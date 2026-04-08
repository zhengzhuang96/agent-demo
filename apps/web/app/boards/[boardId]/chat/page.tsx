'use client'

import { useState, useRef, useEffect, useCallback } from 'react'
import { flushSync } from 'react-dom'

interface Message {
  id: string
  role: 'user' | 'assistant'
  content: string
}

interface ChatRecord {
  id: string
}

export default function ChatPage({ params }: { params: { boardId: string } }) {
  const { boardId } = params
  const [messages, setMessages] = useState<Message[]>([])
  const [chatId, setChatId] = useState<string | null>(null)
  const [input, setInput] = useState('')
  const [isLoading, setIsLoading] = useState(false)
  const messagesEndRef = useRef<HTMLDivElement>(null)
  const streamingRef = useRef('')

  const scrollToBottom = useCallback(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [])

  useEffect(() => {
    scrollToBottom()
  }, [messages, scrollToBottom])

  // 进入页面时优先恢复已有 chat 与消息历史；没有再新建
  useEffect(() => {
    async function initChat() {
      let targetChatId: string | null = null

      const listRes = await fetch(`/api/chats?boardId=${boardId}`)
      if (listRes.ok) {
        const { chats } = await listRes.json()
        const latest = (chats?.[0] || null) as ChatRecord | null
        targetChatId = latest?.id || null
      }

      if (!targetChatId) {
        const createRes = await fetch('/api/chats', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ boardId, title: 'New Chat' }),
        })
        if (!createRes.ok) return
        const { chat } = await createRes.json()
        targetChatId = chat?.id || null
      }

      if (!targetChatId) return
      setChatId(targetChatId)

      const messageRes = await fetch(`/api/chats/${targetChatId}/messages`)
      if (!messageRes.ok) return
      const { messages: history } = await messageRes.json()
      const normalized: Message[] = (history || [])
        .filter((m: { role?: string; content?: string }) => m?.role === 'user' || m?.role === 'assistant')
        .map((m: { id: string; role: 'user' | 'assistant'; content: string }) => ({
          id: m.id,
          role: m.role,
          content: m.content,
        }))
      setMessages(normalized)
    }
    initChat()
  }, [boardId])

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    const text = input.trim()
    if (!text || isLoading || !chatId) return

    const userId = Date.now().toString()
    const assistantId = (Date.now() + 1).toString()

    setMessages(prev => [...prev, { id: userId, role: 'user', content: text }])
    setMessages(prev => [...prev, { id: assistantId, role: 'assistant', content: '' }])
    setInput('')
    setIsLoading(true)
    streamingRef.current = ''

    try {
      const res = await fetch('/api/chat/stream', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message: text, chatId }),
      })

      if (!res.ok || !res.body) throw new Error('Stream failed')

      const reader = res.body.getReader()
      const decoder = new TextDecoder()
      let buffer = ''

      while (true) {
        const { done, value } = await reader.read()
        if (done) break

        buffer += decoder.decode(value, { stream: true })
        const lines = buffer.split('\n')
        buffer = lines.pop() || ''

        for (const line of lines) {
          if (line.startsWith('data: ')) {
            const data = line.slice(6)
            try {
              const parsed = JSON.parse(data)
              if (parsed.done) continue
              if (parsed.token) {
                streamingRef.current += parsed.token
                const content = streamingRef.current
                flushSync(() => {
                  setMessages(prev =>
                    prev.map(m => m.id === assistantId ? { ...m, content } : m)
                  )
                })
              }
            } catch {
              // non-JSON
            }
          }
        }
      }
    } catch {
      flushSync(() => {
        setMessages(prev =>
          prev.map(m =>
            m.id === assistantId ? { ...m, content: 'Error: failed to get response' } : m
          )
        )
      })
    } finally {
      setIsLoading(false)
    }
  }

  return (
    <div className="h-full flex flex-col">
      <div className="flex-1 overflow-y-auto px-6 py-4 space-y-4">
        {messages.length === 0 && (
          <div className="text-center text-gray-400 mt-20">
            <p className="text-lg">Send a message to start chatting</p>
          </div>
        )}
        {messages.map((msg) => (
          <div key={msg.id} className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}>
            <div
              className={`max-w-[80%] rounded-lg px-4 py-2 whitespace-pre-wrap ${
                msg.role === 'user'
                  ? 'bg-blue-600 text-white'
                  : 'bg-white border shadow-sm'
              }`}
            >
              {msg.content || (
                <span className="inline-block w-2 h-5 bg-gray-300 animate-pulse" />
              )}
            </div>
          </div>
        ))}
        <div ref={messagesEndRef} />
      </div>

      <form onSubmit={handleSubmit} className="border-t px-6 py-4 flex gap-3">
        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Type a message..."
          className="flex-1 rounded-lg border px-4 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500"
          disabled={isLoading}
        />
        <button
          type="submit"
          disabled={isLoading || !input.trim()}
          className="rounded-lg bg-blue-600 px-4 py-2 text-white disabled:opacity-50 hover:bg-blue-700"
        >
          Send
        </button>
      </form>
    </div>
  )
}
