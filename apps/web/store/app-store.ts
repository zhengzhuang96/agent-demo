import { create } from 'zustand'

export interface Board {
  id: string
  title: string
  description: string
  createdAt: string
}

export interface Message {
  id: string
  role: 'user' | 'assistant'
  content: string
}

export interface FileInfo {
  id: string
  filename: string
  size: number
  status: 'uploading' | 'processing' | 'ready' | 'failed'
  uploadedAt: string
}

export interface Task {
  id: string
  type: string
  status: 'queued' | 'running' | 'success' | 'failed'
  result: string | null
  createdAt: string
}

interface AppState {
  // Boards
  boards: Board[]
  currentBoardId: string | null
  addBoard: (board: Board) => void
  setCurrentBoard: (id: string | null) => void

  // Chat
  messages: Record<string, Message[]>
  addMessage: (boardId: string, message: Message) => void
  updateMessage: (boardId: string, messageId: string, content: string) => void

  // Files
  files: Record<string, FileInfo[]>
  addFile: (boardId: string, file: FileInfo) => void

  // Tasks
  tasks: Task[]
  addTask: (task: Task) => void
  updateTask: (taskId: string, updates: Partial<Task>) => void

  // Sidebar
  sidebarOpen: boolean
  toggleSidebar: () => void
}

export const useAppStore = create<AppState>((set) => ({
  // Boards
  boards: [
    { id: 'board-1', title: 'Project Alpha', description: '项目文档知识库', createdAt: new Date().toISOString() },
    { id: 'board-2', title: '技术调研', description: '技术方案调研资料', createdAt: new Date().toISOString() },
  ],
  currentBoardId: null,
  addBoard: (board) => set((s) => ({ boards: [...s.boards, board] })),
  setCurrentBoard: (id) => set({ currentBoardId: id }),

  // Chat
  messages: {},
  addMessage: (boardId, message) =>
    set((s) => ({
      messages: {
        ...s.messages,
        [boardId]: [...(s.messages[boardId] || []), message],
      },
    })),
  updateMessage: (boardId, messageId, content) =>
    set((s) => ({
      messages: {
        ...s.messages,
        [boardId]: (s.messages[boardId] || []).map((m) =>
          m.id === messageId ? { ...m, content } : m
        ),
      },
    })),

  // Files
  files: {},
  addFile: (boardId, file) =>
    set((s) => ({
      files: {
        ...s.files,
        [boardId]: [...(s.files[boardId] || []), file],
      },
    })),

  // Tasks
  tasks: [],
  addTask: (task) => set((s) => ({ tasks: [...s.tasks, task] })),
  updateTask: (taskId, updates) =>
    set((s) => ({
      tasks: s.tasks.map((t) => (t.id === taskId ? { ...t, ...updates } : t)),
    })),

  // Sidebar
  sidebarOpen: true,
  toggleSidebar: () => set((s) => ({ sidebarOpen: !s.sidebarOpen })),
}))
