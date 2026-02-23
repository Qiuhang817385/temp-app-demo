import { getDeepSeekModel } from './model'
import { StateGraph, END, START, Annotation } from '@langchain/langgraph'
import { ChatOpenAI } from '@langchain/openai'
import { MemorySaver } from '@langchain/langgraph'
import { RunnableConfig } from '@langchain/core/runnables'

const model = getDeepSeekModel()

// Define state using Annotation.Root (modern pattern)
const StateAnnotation = Annotation.Root({
  messages: Annotation<
    Array<{ role: 'user' | 'assistant' | 'system'; content: string }>
  >({
    reducer: (left, right) => [...left, ...right],
    default: () => [],
  }),
  intent: Annotation<'inquiry' | 'complaint' | 'order' | 'human' | undefined>({
    reducer: (left, right) => right ?? left,
  }),
  orderId: Annotation<string | undefined>({
    reducer: (left, right) => right ?? left,
  }),
  needsHuman: Annotation<boolean | undefined>({
    reducer: (left, right) => right ?? left,
  }),
  currentStep: Annotation<string>({
    reducer: (left, right) => right ?? left,
    default: () => 'start',
  }),
})

type CustomerServiceState = typeof StateAnnotation.State

// 1. 意图识别节点
const intentClassifier = async (state: CustomerServiceState) => {
  const prompt = `分析用户意图，从[inquiry, complaint, order, human]中选择：
用户说: ${state.messages[state.messages.length - 1]?.content}
只返回意图标签。`

  const response = await model.invoke(prompt)
  const intent = response.content
    .toString()
    .trim() as CustomerServiceState['intent']

  return {
    intent,
    currentStep: 'intent_classified',
    messages: [
      ...state.messages,
      { role: 'system' as const, content: `[系统] 识别意图: ${intent}` },
    ],
  }
}

// 2. 咨询处理节点
const handleInquiry = async (state: CustomerServiceState) => {
  const response = await model.invoke([
    { role: 'system', content: '你是专业客服，回答产品咨询。' },
    ...state.messages.filter((m) => m.role !== 'system'),
  ])

  return {
    messages: [
      ...state.messages,
      { role: 'assistant', content: response.content.toString() },
    ],
    currentStep: 'inquiry_handled',
  }
}

// 3. 投诉处理节点
const handleComplaint = async (state: CustomerServiceState) => {
  const response = await model.invoke([
    { role: 'system', content: '你是专业客服，安抚用户情绪并记录投诉。' },
    ...state.messages,
  ])

  return {
    messages: [
      ...state.messages,
      { role: 'assistant', content: response.content.toString() },
    ],
    currentStep: 'complaint_handled',
  }
}

// 4. 订单查询节点（模拟工具调用）
const handleOrder = async (state: CustomerServiceState) => {
  // 模拟查询数据库
  const orderInfo = '订单 #12345: 已发货，预计明天送达'

  return {
    messages: [
      ...state.messages,
      { role: 'assistant', content: `📦 ${orderInfo}` },
    ],
    currentStep: 'order_handled',
  }
}

// 5. 人工转接节点
const handleHuman = async (state: CustomerServiceState) => {
  return {
    needsHuman: true,
    messages: [
      ...state.messages,
      { role: 'assistant', content: '正在为您转接人工客服，请稍候...' },
    ],
    currentStep: 'human_requested',
  }
}

// ========== 条件路由 ==========
const routeIntent = (state: CustomerServiceState): string => {
  switch (state.intent) {
    case 'inquiry':
      return 'inquiry_node'
    case 'complaint':
      return 'complaint_node'
    case 'order':
      return 'order_node'
    case 'human':
      return 'human_node'
    default:
      return 'inquiry_node'
  }
}

// Create the workflow with type assertions to fix TypeScript errors
const workflow = new StateGraph(StateAnnotation)
  .addNode('intent_classifier', intentClassifier as any)
  .addNode('inquiry_node', handleInquiry as any)
  .addNode('complaint_node', handleComplaint as any)
  .addNode('order_node', handleOrder as any)
  .addNode('human_node', handleHuman as any)
  .addEdge(START, 'intent_classifier' as any)
  .addConditionalEdges(
    'intent_classifier' as any,
    routeIntent as any,
    {
      inquiry_node: 'inquiry_node',
      complaint_node: 'complaint_node',
      order_node: 'order_node',
      human_node: 'human_node',
    } as const,
  )
  .addEdge('inquiry_node' as any, END)
  .addEdge('complaint_node' as any, END)
  .addEdge('order_node' as any, END)
  .addEdge('human_node' as any, END)

export const checkpointer = new MemorySaver()
export const app = workflow.compile({ checkpointer })
// 类型导出
export type { CustomerServiceState }
