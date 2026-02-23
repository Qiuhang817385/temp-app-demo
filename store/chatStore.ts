// client/store/chatStore.ts
import { create } from 'zustand'
import { devtools, persist } from 'zustand/middleware'

// 只在前端保存轻量状态，复杂状态由 LangGraph 管理
interface ChatStore {
  // === 轻量 UI 状态 ===
  isConnected: boolean
  isStreaming: boolean
  currentThreadId: string

  // === 缓存（可选）===
  messageCache: Map<string, any[]> // threadId -> messages

  // === Actions ===
  setConnected: (status: boolean) => void
  setStreaming: (status: boolean) => void
  setThreadId: (id: string) => void
  cacheMessages: (threadId: string, messages: any[]) => void
  getCachedMessages: (threadId: string) => any[]

  // === 重置 ===
  reset: () => void
}

export const useChatStore = create<ChatStore>()(
  devtools(
    persist(
      (set, get) => ({
        // 初始状态
        isConnected: false,
        isStreaming: false,
        currentThreadId: '',
        messageCache: new Map(),

        // Actions
        setConnected: (status) => set({ isConnected: status }),
        setStreaming: (status) => set({ isStreaming: status }),
        setThreadId: (id) => set({ currentThreadId: id }),

        cacheMessages: (threadId, messages) => {
          const { messageCache } = get()
          messageCache.set(threadId, messages)
          set({ messageCache: new Map(messageCache) })
        },

        getCachedMessages: (threadId) => {
          return get().messageCache.get(threadId) || []
        },

        reset: () =>
          set({
            isStreaming: false,
            messageCache: new Map(),
          }),
      }),
      {
        name: 'chat-storage',
        // 只持久化轻量状态，不缓存消息
        partialize: (state) => ({
          currentThreadId: state.currentThreadId,
        }),
      },
    ),
  ),
)

// 生成 threadId 工具
export const generateThreadId = () =>
  `thread_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`
