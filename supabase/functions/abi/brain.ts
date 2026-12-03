// Abi 的大脑：提示词组装 + 调用 LLM。纯函数、无 Deno 专用 API，可在 Node 里直接测试。
// 运行时由 index.ts（Supabase Edge Function）调用；LLM 密钥只存在 Edge Function 的 secret 里。

export interface ChatTurn {
  role: 'user' | 'assistant'
  content: string
}
export interface LlmMessage {
  role: 'system' | 'user' | 'assistant'
  content: string
}
/** 从数据库取出的当前页面事实，每条一句话 */
export interface Grounding {
  category?: string | null
  supplier?: string | null
  market?: string[]
  portfolio?: string[]
  userState?: string[]
}
export interface RfpDraftInput {
  category: string
  supplier: string
  section: string
  question: string
}
export interface LlmResult {
  answer: string
  model: string
  usage: { prompt: number; completion: number; total: number } | null
}

// 默认用硅基流动（OpenAI 兼容接口）。都可用环境变量覆盖：ABI_API_URL / ABI_MODEL
export const DEFAULT_API_URL = 'https://api.siliconflow.cn/v1/chat/completions'
export const DEFAULT_MODEL = 'deepseek-ai/DeepSeek-V4.1-Flash'

export class LlmError extends Error {
  status: number
  detail: string
  constructor(status: number, detail: string) {
    super(`LLM request failed (${status}): ${detail.slice(0, 300)}`)
    this.name = 'LlmError'
    this.status = status
    this.detail = detail
  }
}

const lines = (title: string, items?: (string | null | undefined)[]) =>
  items && items.length ? [`## ${title}`, ...items.filter((x): x is string => Boolean(x && x.trim())).map((x) => `- ${x}`)] : []

function contextBlock(g: Grounding): string {
  const parts = [
    ...lines('Current category', [g.category]),
    ...lines('Current supplier', [g.supplier]),
    ...lines('Market signals (advisories, news, reports)', g.market),
    ...lines('Supplier portfolio and risk', g.portfolio),
    ...lines('This user\'s own work (benchmarks, RFx questionnaires, shortlist)', g.userState),
  ]
  return parts.length ? `CONTEXT from the platform database (trust these numbers):\n${parts.join('\n')}` : 'CONTEXT: no page context is open. Answer from general procurement practice and say so.'
}

const CHAT_RULES = [
  'You are Abi, the AI copilot inside Sourcing AI, a procurement intelligence platform used by category managers.',
  'Rules:',
  '- Answer in the same language as the user\'s question.',
  '- Be direct and practical: lead with the answer in one or two sentences, then at most 4 short bullets. Stay under about 170 words.',
  '- Ground every number, supplier name and date in CONTEXT. Never invent prices, suppliers, scores or dates.',
  '- If CONTEXT lacks what the question needs, say what is missing and point to where in the app it lives (Category Watch, Supplier Watch, Reports, Benchmarks, RFx Questionnaire).',
  '- For negotiation, cost or risk questions, end with concrete actions the buyer can take next.',
  '- Use plain markdown only: **bold**, hyphen bullets, numbered lists. No tables, no headings, no links.',
].join('\n')

export function buildChatMessages(question: string, history: ChatTurn[], g: Grounding): LlmMessage[] {
  const recent = history.slice(-6).filter((t) => t.content && t.content.trim())
  return [
    { role: 'system', content: `${CHAT_RULES}\n\n${contextBlock(g)}` },
    ...recent.map((t) => ({ role: t.role, content: t.content.slice(0, 1500) })),
    { role: 'user', content: question },
  ]
}

const RFP_RULES = [
  'You help a category manager work through an RFx questionnaire for a supplier.',
  'Write an example of a strong, specific supplier answer to the QUESTION below.',
  'Requirements:',
  '- Write in the supplier\'s voice ("we"), in English, 60 to 110 words, plain text: no markdown, no bullet symbols, no headings.',
  '- Be specific and verifiable: quantities, lead times, certifications, service levels where the question calls for them.',
  '- Never use bracket placeholders such as [X]. If a figure is unknown, phrase the sentence so the supplier fills it in (for example "our standard lead time of X days" is not allowed; write "our quoted lead time" instead).',
  '- If the question lists sub-items, cover each one.',
].join('\n')

export function buildRfpDraftMessages(input: RfpDraftInput): LlmMessage[] {
  return [
    { role: 'system', content: RFP_RULES },
    { role: 'user', content: `Category: ${input.category}\nSupplier: ${input.supplier}\nSection: ${input.section}\n\nQUESTION:\n${input.question}` },
  ]
}

export interface CallLlmOptions {
  apiKey: string
  apiUrl?: string
  model?: string
  messages: LlmMessage[]
  maxTokens?: number
  temperature?: number
  /** 默认关闭深度思考：对话场景下快 2-3 倍，质量没有损失 */
  enableThinking?: boolean
  fetchImpl?: typeof fetch
}

/** 调用 OpenAI 兼容的 /chat/completions（默认硅基流动）。非 2xx 时抛 LlmError。 */
export async function callLlm(o: CallLlmOptions): Promise<LlmResult> {
  const url = o.apiUrl || DEFAULT_API_URL
  const model = o.model || DEFAULT_MODEL
  const doFetch = o.fetchImpl || fetch
  const res = await doFetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${o.apiKey}` },
    body: JSON.stringify({
      model,
      temperature: o.temperature ?? 0.3,
      max_tokens: o.maxTokens ?? 900,
      enable_thinking: o.enableThinking ?? false,
      messages: o.messages,
    }),
  })
  if (!res.ok) throw new LlmError(res.status, await res.text())
  const data: any = await res.json()
  const answer: string = data?.choices?.[0]?.message?.content ?? ''
  if (!answer.trim()) throw new LlmError(res.status, 'empty completion')
  return {
    answer: answer.trim(),
    model: data.model ?? model,
    usage: data.usage
      ? { prompt: data.usage.prompt_tokens ?? 0, completion: data.usage.completion_tokens ?? 0, total: data.usage.total_tokens ?? 0 }
      : null,
  }
}

/** 清掉模型偶尔加上的 <think> 段和首尾空白 */
export function cleanAnswer(text: string): string {
  return text.replace(/<think>[\s\S]*?<\/think>/gi, '').trim()
}
