// client/components/Chat.tsx
import { useState, useCallback, useEffect } from 'react'
import { useChatStore } from '../../../store/chatStore'
import { useChatStream } from '../../../hooks/useChatStream'

interface Message {
  role: 'user' | 'assistant' | 'system'
  content: string
  metadata?: {
    node?: string
    intent?: string
    needsHuman?: boolean
  }
}

const Chat = () => {
  const [input, setInput] = useState('')
  const [messages, setMessages] = useState<Message[]>([])
  const [currentState, setCurrentState] = useState<any>(null)

  const { isStreaming, currentThreadId } = useChatStore()
  const { sendMessage, disconnect } = useChatStream()

  // useEffect(() => {
  //   setMessages([])
  // }, [])

  // 恢复历史记录
  useEffect(() => {
    if (currentThreadId) {
      // fetch(`/api/history/${currentThreadId}`)
      //   .then((res) => res.json())
      //   .then((data) => {
      //     if (data?.messages) {
      //       setMessages(data.messages)
      //     }
      //   })
    }
  }, [currentThreadId])
  // 处理流式更新
  const handleNodeUpdate = useCallback((node: string, state: any) => {
    console.log('state', state)
    setCurrentState(state)

    // 只显示 assistant 和 user 消息，过滤 system
    const visibleMessages = state.messages.filter(
      (m: any) => m.role !== 'system',
    )

    setMessages(visibleMessages)

    // 特殊处理人工转接
    if (state.needsHuman) {
      console.log('🚨 触发人工转接')
    }
  }, [])

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!input.trim() || isStreaming) return

    const userMessage = input.trim()
    setInput('')

    // 乐观更新用户消息
    // setMessages((prev) => [...prev, { role: 'user', content: userMessage }])

    await sendMessage(userMessage, {
      onNodeUpdate: handleNodeUpdate,
      onCheckpoint: (cp) => console.log('Checkpoint synced:', cp),
      onDone: (threadId) => console.log('Stream done:', threadId),
      onError: (err) => console.error('Stream error:', err),
    })
  }

  console.log('messages', messages)

  return (
    <div className="chat-container">
      {/* 状态指示器（轻量 UI 状态） */}
      <div className="status-bar">
        {isStreaming && (
          <span className="streaming-indicator">● 接收中...</span>
        )}
        {currentState?.intent && (
          <span className="intent-badge">意图: {currentState.intent}</span>
        )}
        {currentState?.needsHuman && (
          <span className="human-badge">🚨 等待人工接入</span>
        )}
      </div>

      {/* 消息列表（无状态，只渲染 props） */}
      <div className="messages">
        {messages.map((msg, idx) => (
          <div key={idx} className={`message ${msg.role}`}>
            {msg.role === 'assistant' && <div className="avatar">🤖</div>}
            <div className="content">{msg.content}</div>
          </div>
        ))}
        {isStreaming && <div className="typing-indicator">...</div>}
      </div>

      {/* 输入框 */}
      <form onSubmit={handleSubmit} className="input-area">
        <input
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="输入消息..."
          disabled={isStreaming}
        />
        <button type="submit" disabled={isStreaming || !input.trim()}>
          发送
        </button>
      </form>

      {/* 调试信息（可选） */}
      <details className="debug-panel">
        <summary>状态调试</summary>
        <pre>{JSON.stringify(currentState, null, 2)}</pre>
      </details>
    </div>
  )
}

export default Chat
