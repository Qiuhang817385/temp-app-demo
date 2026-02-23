// client/hooks/useChatStream.ts
import { useCallback, useRef } from 'react'
import { useChatStore, generateThreadId } from '../store/chatStore'

interface StreamHandlers {
  onNodeUpdate: (node: string, state: any) => void
  onCheckpoint: (checkpoint: any) => void
  onDone: (threadId: string) => void
  onError: (error: string) => void
}

export const useChatStream = () => {
  const { setStreaming, setThreadId, currentThreadId } = useChatStore()
  const eventSourceRef = useRef<EventSource | null>(null)

  const sendMessage = useCallback(
    async (message: string, handlers: StreamHandlers) => {
      // 生成或复用 threadId
      const threadId = currentThreadId || generateThreadId()
      setThreadId(threadId)
      setStreaming(true)

      // 关闭旧连接
      if (eventSourceRef.current) {
        eventSourceRef.current.close()
      }

      // 使用 fetch + ReadableStream 实现 POST + SSE
      const response = await fetch('/api/intent', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message, threadId }),
      })

      if (!response.body) {
        handlers.onError('No response body')
        return
      }

      const reader = response.body.getReader()
      const decoder = new TextDecoder()
      let buffer = ''

      try {
        while (true) {
          const { done, value } = await reader.read()
          if (done) break

          buffer += decoder.decode(value, { stream: true })
          const lines = buffer.split('\n')

          console.log('lines', lines)

          // Keep the last incomplete line in buffer
          buffer = lines.pop() || ''

          // Process complete event-data pairs
          let i = 0
          while (i < lines.length) {
            // Skip empty lines
            if (lines[i].trim() === '') {
              i++
              continue
            }

            // Look for event line
            if (lines[i].startsWith('event: ')) {
              const eventType = lines[i].slice(7)

              // Look for data line (skip empty lines)
              let dataLineIndex = i + 1
              while (
                dataLineIndex < lines.length &&
                lines[dataLineIndex].trim() === ''
              ) {
                dataLineIndex++
              }

              if (
                dataLineIndex < lines.length &&
                lines[dataLineIndex].startsWith('data: ')
              ) {
                try {
                  const data = JSON.parse(lines[dataLineIndex].slice(6))

                  console.log('data', data)

                  switch (eventType) {
                    case 'node':
                      handlers.onNodeUpdate(data.node, data.state)
                      break
                    case 'checkpoint':
                      handlers.onCheckpoint(data.checkpoint)
                      break
                    case 'done':
                      handlers.onDone(threadId)
                      setStreaming(false)
                      break
                    case 'error':
                      handlers.onError(data.error)
                      setStreaming(false)
                      break
                  }

                  // Move to next event after this data line
                  i = dataLineIndex + 1
                  continue
                } catch (parseError) {
                  console.error('Failed to parse SSE data:', parseError)
                  handlers.onError('Failed to parse server response')
                  setStreaming(false)
                  return
                }
              }
            }

            // If we didn't find a valid event-data pair, move to next line
            i++
          }
        }
      } catch (error) {
        handlers.onError(
          error instanceof Error ? error.message : 'Unknown error',
        )
        setStreaming(false)
      }
    },
    [currentThreadId, setThreadId, setStreaming],
  )

  const disconnect = useCallback(() => {
    eventSourceRef.current?.close()
    setStreaming(false)
  }, [setStreaming])

  return { sendMessage, disconnect }
}
