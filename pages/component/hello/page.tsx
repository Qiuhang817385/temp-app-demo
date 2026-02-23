'use client'

import { Button, Input } from 'antd'
import { useEffect, useState } from 'react'
import { useChatStore } from '../../../store/chatStore'
import { useChatStream } from '../../../hooks/useChatStream'

export default function Hello() {
  const [message, setMessage] = useState('')
  const [result, setResult] = useState<string | null>(null)

  const fetchData = async (message: string) => {
    const response = await fetch('/api/intent', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        message: message,
      }),
    })
    const data = await response.json()
    console.log(data)
    setResult(data.message)
  }

  return (
    <div>
      <div>
        <Input
          placeholder="请输入内容"
          value={message}
          onChange={(e) => {
            setMessage(e.target.value)
          }}
        />
        <Button
          onClick={() => {
            fetchData(message)
          }}
        >
          发送
        </Button>
        {result !== null && <div>{result}</div>}
      </div>
    </div>
  )
}
