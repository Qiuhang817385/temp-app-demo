import { ChatOpenAI } from '@langchain/openai'

// 初始化 DeepSeek 模型
function getDeepSeekModel() {
  const apiKey = process.env.DEEPSEEK_API_KEY
  if (!apiKey) {
    console.error('DEEPSEEK_API_KEY 环境变量未设置')
    throw new Error('DEEPSEEK_API_KEY 环境变量未设置')
  }

  return new ChatOpenAI({
    model: 'deepseek-chat',
    apiKey: apiKey,
    configuration: {
      baseURL: 'https://api.deepseek.com/v1',
    },
    temperature: 0.7,
    maxTokens: 2048,
  })
}
export { getDeepSeekModel }
