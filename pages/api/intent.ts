import type { NextApiRequest, NextApiResponse } from 'next'
import { getDeepSeekModel } from '../../lib/model'
import { StateGraph, END, START, Annotation } from '@langchain/langgraph'
import { ChatOpenAI } from '@langchain/openai'
import { MemorySaver } from '@langchain/langgraph'
import { RunnableConfig } from '@langchain/core/runnables'
import { checkpointer } from '../../lib/agent'
import { app } from '../../lib/agent'

type Data = {
  message?: string
  error?: string
}

const model = getDeepSeekModel()

export const config = {
  api: {
    bodyParser: false, // 禁用默认 body 解析，手动处理流
  },
}

export default async function handler(
  req: NextApiRequest,
  res: NextApiResponse<Data>,
) {
  if (req.method === 'POST') {
    try {
      // const { message, threadId } = req.body

      const chunks: Buffer[] = []

      // 手动读取 body
      for await (const chunk of req) {
        chunks.push(chunk)
      }

      const body = JSON.parse(Buffer.concat(chunks).toString())
      const { message, threadId } = body

      if (!message) {
        return res.status(400).json({ error: 'Message is required' })
      }

      // 设置 SSE 头
      res.setHeader('Content-Type', 'text/event-stream')
      res.setHeader('Cache-Control', 'no-cache')
      res.setHeader('Connection', 'keep-alive')
      res.setHeader('X-Accel-Buffering', 'no') // 禁用 Nginx 缓冲

      try {
        // 流式调用 LangGraph
        const stream = await app.stream(
          {
            messages: [{ role: 'user', content: message }],
          },
          {
            configurable: { thread_id: threadId },
            streamMode: 'updates',
          },
        )

        // 发送 checkpoint 信息
        const checkpoint = await checkpointer.get({
          configurable: { thread_id: threadId },
        })
        res.write(
          `event: checkpoint\ndata: ${JSON.stringify({ checkpoint })}\n\n`,
        )

        // 流式转发每个节点的输出
        for await (const chunk of stream) {
          const nodeName = Object.keys(chunk)[0]
          const nodeOutput = chunk[nodeName]

          res.write(
            `event: node\ndata: ${JSON.stringify({
              node: nodeName,
              state: {
                messages: nodeOutput.messages,
                intent: nodeOutput.intent,
                currentStep: nodeOutput.currentStep,
                needsHuman: nodeOutput.needsHuman,
              },
            })}\n\n`,
          )
        }

        // 发送完成事件
        res.write(`event: done\ndata: ${JSON.stringify({ threadId })}\n\n`)
        res.end()
      } catch (error) {
        res.write(
          `event: error\ndata: ${JSON.stringify({ error: (error as Error).message })}\n\n`,
        )
        res.end()
      }

      // const result = await model.invoke(message)
      // For testing, you can comment out the model call and use the mock response
      // return res.status(200).json({ message: '你好' })
      // // Handle different content types from the model
      // let responseContent: string
      // if (typeof result.content === 'string') {
      //   responseContent = result.content
      // } else if (Array.isArray(result.content)) {
      //   // Convert array of content blocks to string
      //   responseContent = result.content
      //     .map((block: any) => {
      //       if (typeof block === 'string') return block
      //       if (block && typeof block === 'object' && 'text' in block)
      //         return block.text
      //       return JSON.stringify(block)
      //     })
      //     .join('')
      // } else {
      //   responseContent = String(result.content)
      // }
      // return res
      //   .setHeader('Content-Type', 'text/event-stream')
      //   .setHeader('Cache-Control', 'no-cache')
      //   .setHeader('Connection', 'keep-alive')
      //   .setHeader('X-Accel-Buffering', 'no')
      //   .write(`data: ${responseContent}\n\n`)
      // status(200).json({ message: responseContent })
    } catch (error) {
      console.error('Error processing intent:', error)
      return res.status(500).json({ error: 'Internal server error' })
    }
  } else {
    res.status(405).json({ error: 'Method not allowed' })
  }
}
