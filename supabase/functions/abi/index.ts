// abi — Sourcing AI copilot（Supabase Edge Function）
// 前端通过 supabase.functions.invoke(<函数名>, { body }) 调用，函数名由 .env.production 的 VITE_ABI_FUNCTION 决定（线上叫 swift-responder），需要登录（JWT 校验 + RLS）。
// LLM 密钥只放在 Edge Function 的 secret 里，前端永远拿不到。
//
// Secrets / Variables（Supabase Dashboard → Edge Functions → abi）：
//   ABI_API_KEY          (secret)  硅基流动 / OpenAI 兼容接口的 key
//   ABI_API_URL          (var, 可选) 默认 https://api.siliconflow.cn/v1/chat/completions
//   ABI_MODEL            (var, 可选) 默认 deepseek-ai/DeepSeek-V4.1-Flash
//   ABI_ENABLE_THINKING  (var, 可选) 设为 true 打开深度思考（更慢）
//
// 未配置 ABI_API_KEY 时返回基于数据库上下文的规则式回答，保证功能不中断。
//
// 两种模式：
//   { mode: 'chat',      question, context, history }                        侧边栏对话
//   { mode: 'rfp_draft', input: { category, supplier, section, question } }  RFx 问卷起草示例答案

import { createClient } from 'jsr:@supabase/supabase-js@2'
import { buildChatMessages, buildRfpDraftMessages, callLlm, cleanAnswer, LlmError, type ChatTurn, type Grounding, type RfpDraftInput } from './brain.ts'

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
}
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json' } })

interface AbiContext {
  route: string
  categoryName: string | null
  supplierName: string | null
}
type Client = ReturnType<typeof createClient>

// 每种模式对应的套餐功能（RLS 之外再卡一道，前端提示更明确）
const FEATURE_FOR_MODE = { chat: 'abi', rfp_draft: 'rfp' } as const

// ---------------- 从数据库收集当前页面的事实（以用户身份查询，受 RLS 约束） ----------------
async function categoryFacts(client: Client, name: string): Promise<{ facts: string[]; categoryId: string | null }> {
  const { data: cat } = await client
    .from('categories')
    .select('id,name,spend,health_score,health_label,availability,price,competition,risk,mom_delta,yoy_delta,report_count,benchmark_count')
    .ilike('name', name)
    .maybeSingle()
  if (!cat) return { facts: [], categoryId: null }
  const facts = [
    `Category: ${cat.name}. Spend $${Number(cat.spend).toLocaleString()}. Health ${cat.health_score}/100 (${cat.health_label}), ` +
      `${cat.mom_delta >= 0 ? '+' : ''}${cat.mom_delta} vs last month, ${cat.yoy_delta >= 0 ? '+' : ''}${cat.yoy_delta} YoY. ` +
      `Factors 0-100 (higher is better): availability ${cat.availability}, price ${cat.price}, competition ${cat.competition}, risk ${cat.risk}. ` +
      `${cat.report_count} reports available.`,
  ]
  const [{ data: adv }, { data: reps }] = await Promise.all([
    client.from('advisories').select('title,kind,published_at').eq('category_id', cat.id).order('published_at', { ascending: false }).limit(5),
    client.from('reports').select('name,report_date').eq('category_id', cat.id).order('report_date', { ascending: false }).limit(6),
  ])
  for (const a of adv ?? []) facts.push(`${a.kind === 'news' ? 'News' : 'Advisory'}: ${a.title} (${String(a.published_at).slice(0, 10)})`)
  if (reps?.length) facts.push(`Reports in the library: ${reps.map((r) => `${r.name} (${r.report_date})`).join('; ')}`)
  return { facts, categoryId: cat.id }
}

async function supplierFacts(client: Client, name: string): Promise<string[]> {
  const { data: s } = await client
    .from('suppliers')
    .select('id,name,hq,location,category,spend,srs,risk_level,momentum,description,year_founded,employees,revenue,followed')
    .ilike('name', name)
    .maybeSingle()
  if (!s) return []
  const facts = [
    `Supplier: ${s.name}. HQ ${s.hq ?? s.location ?? 'n/a'}. Category ${s.category ?? 'n/a'}. Spend $${Number(s.spend ?? 0).toLocaleString()}. ` +
      `SRS (supplier risk score) ${s.srs ?? 'unrated'}, risk level ${String(s.risk_level).replace('_', ' ')}. Momentum ${s.momentum ?? 'n/a'}/100. ` +
      `${s.followed ? 'Already followed.' : 'Not yet followed.'} Founded ${s.year_founded ?? '?'}, employees ${s.employees ?? '?'}, revenue ${s.revenue ?? '?'}.`,
  ]
  if (s.description) facts.push(`Description: ${s.description}`)
  const [{ data: comps }, { data: naics }] = await Promise.all([
    client.from('supplier_competitors').select('name,similarity').eq('supplier_id', s.id).order('similarity', { ascending: false }).limit(6),
    client.from('supplier_naics').select('code,name,level').eq('supplier_id', s.id).order('level'),
  ])
  if (comps?.length) facts.push(`Competitors: ${comps.map((c) => `${c.name} (${c.similarity}% similar)`).join(', ')}`)
  if (naics?.length) facts.push(`NAICS classification: ${naics.map((n) => `${n.code} ${n.name}`).join('; ')}`)
  return facts
}

async function portfolioFacts(client: Client): Promise<string[]> {
  const { data: sup } = await client.from('suppliers').select('name,category,location,srs,risk_level,followed').order('srs', { ascending: true, nullsFirst: false }).limit(80)
  if (!sup?.length) return []
  const byRisk = (lvl: string) => sup.filter((s) => s.risk_level === lvl).length
  const mostExposed = [...sup]
    .filter((s) => s.srs != null)
    .sort((a, b) => (a.srs ?? 0) - (b.srs ?? 0))
    .slice(0, 6)
    .map((s) => `${s.name} SRS ${s.srs} (${String(s.risk_level).replace('_', ' ')} risk, ${s.category ?? 'n/a'})`)
    .join('; ')
  const facts = [
    `Supplier portfolio: ${sup.length} suppliers in the database, ${sup.filter((s) => s.followed).length} followed. Risk levels: high ${byRisk('high')}, ` +
      `medium-high ${byRisk('med_high')}, medium ${byRisk('med')}, low ${byRisk('low')}, unrated ${byRisk('unrated')}.`,
  ]
  if (mostExposed) facts.push(`Lowest SRS (most exposed): ${mostExposed}.`)
  const { data: sl } = await client.from('shortlist').select('suppliers(name)')
  if (sl?.length) facts.push(`User's shortlist: ${sl.map((x) => x.suppliers?.name).filter(Boolean).join(', ')}`)
  return facts
}

async function userStateFacts(client: Client, userId: string, categoryId: string | null): Promise<string[]> {
  if (!categoryId) return []
  const facts: string[] = []
  const { data: bench } = await client.from('benchmarks').select('key,score,rank,peers').eq('user_id', userId).eq('category_id', categoryId).eq('built', true)
  for (const b of bench ?? []) facts.push(`Benchmark for this category - ${String(b.key).replace(/_/g, ' ')}: score ${b.score}/10, rank ${b.rank ?? '?'} of ${b.peers ?? '?'} peers`)
  const { data: rfp } = await client
    .from('rfp_sessions')
    .select('supplier_name,status,scores,updated_at')
    .eq('user_id', userId)
    .eq('category_id', categoryId)
    .order('updated_at', { ascending: false })
    .limit(5)
  for (const r of rfp ?? []) {
    const vals = Object.values(r.scores ?? {}).map(Number).filter((n) => !Number.isNaN(n))
    const avg = vals.length ? (vals.reduce((a, b) => a + b, 0) / vals.length).toFixed(1) : 'unscored'
    facts.push(`RFx Questionnaire for ${r.supplier_name}: status ${String(r.status).replace('_', ' ')}, average criterion score ${avg}/10`)
  }
  return facts
}

async function collectGrounding(client: Client, userId: string, ctx: AbiContext): Promise<Grounding> {
  const g: Grounding = {}
  let categoryId: string | null = null
  if (ctx.categoryName) {
    const c = await categoryFacts(client, ctx.categoryName)
    categoryId = c.categoryId
    g.category = c.facts[0] ?? null
    g.market = c.facts.slice(1)
  }
  if (ctx.supplierName) g.supplier = (await supplierFacts(client, ctx.supplierName)).join('\n')
  const [portfolio, userState] = await Promise.all([portfolioFacts(client), userStateFacts(client, userId, categoryId)])
  g.portfolio = portfolio
  g.userState = userState
  return g
}

// ---------------- 规则式兜底（未配 key 或 LLM 故障时） ----------------
function ruleAnswer(question: string, g: Grounding): string {
  const q = question.toLowerCase()
  const all = [g.category, g.supplier, ...(g.market ?? []), ...(g.portfolio ?? []), ...(g.userState ?? [])].filter(Boolean) as string[]
  let focus: string[] = all
  if (/risk|sanction|geopolit|expos/.test(q)) focus = [...(g.portfolio ?? []), ...(g.supplier ? [g.supplier] : []), ...(g.market ?? [])]
  else if (/price|cost|forecast|negotiat/.test(q)) focus = [g.category, ...(g.market ?? [])].filter(Boolean) as string[]
  else if (/supplier|alternat|competitor|discover|shortlist/.test(q)) focus = [g.supplier, ...(g.portfolio ?? [])].filter(Boolean) as string[]
  else if (/benchmark|rfp|questionnaire|rfx|score/.test(q)) focus = [...(g.userState ?? []), g.category].filter(Boolean) as string[]
  const shown = [...new Set(focus)].slice(0, 8)
  return (
    `Abi is running in sample mode right now (the AI model is not connected), so here is what the platform data shows:\n\n` +
    (shown.length ? shown.map((s) => `- ${s}`).join('\n') : '- No category or supplier context is open. Open Category Watch or Supplier Watch and ask again.') +
    `\n\nTry asking about risk, price drivers, benchmarks or RFx questionnaires.`
  )
}

const RFP_FALLBACK =
  'Abi is running in sample mode right now, so here is a starting point to adapt: we confirm we can meet the requirement stated in this question and will provide supporting volumes, lead times and certifications with our formal response. Our regional account team will validate the details during the technical review call.'

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors })
  if (req.method !== 'POST') return json({ error: 'Method not allowed' }, 405)

  try {
    const anonKey = Deno.env.get('SUPABASE_ANON_KEY')
    if (!anonKey) return json({ error: 'SUPABASE_ANON_KEY not configured' }, 500)

    // 以用户身份建客户端 → 所有查询受 RLS 约束
    const client = createClient(Deno.env.get('SUPABASE_URL') ?? '', anonKey, {
      global: { headers: { Authorization: req.headers.get('Authorization') ?? '' } },
    })
    const { data: userData, error: userErr } = await client.auth.getUser()
    if (userErr || !userData.user) return json({ error: 'Unauthorized' }, 401)
    const userId = userData.user.id

    const body = await req.json().catch(() => ({}))
    const mode: 'chat' | 'rfp_draft' = body.mode === 'rfp_draft' ? 'rfp_draft' : 'chat'

    const { data: allowed } = await client.rpc('has_feature', { p_feature: FEATURE_FOR_MODE[mode] })
    if (!allowed) return json({ error: "Your plan doesn't include this feature. Contact Support to upgrade.", code: 'feature_locked' }, 403)

    const apiKey = Deno.env.get('ABI_API_KEY')
    const llmOpts = {
      apiKey: apiKey ?? '',
      apiUrl: Deno.env.get('ABI_API_URL') || undefined,
      model: Deno.env.get('ABI_MODEL') || undefined,
      enableThinking: Deno.env.get('ABI_ENABLE_THINKING') === 'true',
    }

    // ---------- 模式 1：RFx 问卷示例答案 ----------
    if (mode === 'rfp_draft') {
      const input = (body.input ?? {}) as RfpDraftInput
      if (!input.question?.trim()) return json({ error: 'input.question is required' }, 400)
      if (!apiKey) return json({ answer: RFP_FALLBACK, source: 'rules' })
      try {
        const r = await callLlm({ ...llmOpts, messages: buildRfpDraftMessages(input), maxTokens: 420, temperature: 0.4 })
        return json({ answer: cleanAnswer(r.answer), source: 'llm', model: r.model })
      } catch (e) {
        console.error('rfp_draft LLM error', e instanceof LlmError ? `${e.status} ${e.detail}` : e)
        return json({ answer: RFP_FALLBACK, source: 'rules', warning: 'AI model unavailable, returned a template to adapt.' })
      }
    }

    // ---------- 模式 2：侧边栏对话 ----------
    const question = String(body.question ?? '').trim()
    if (!question) return json({ error: 'question is required' }, 400)
    const ctx: AbiContext = {
      route: String(body.context?.route ?? '/'),
      categoryName: body.context?.categoryName ?? null,
      supplierName: body.context?.supplierName ?? null,
    }
    const history: ChatTurn[] = Array.isArray(body.history) ? body.history.filter((t: ChatTurn) => t && (t.role === 'user' || t.role === 'assistant') && typeof t.content === 'string') : []

    const grounding = await collectGrounding(client, userId, ctx)
    if (!apiKey) return json({ answer: ruleAnswer(question, grounding), source: 'rules' })

    try {
      const r = await callLlm({ ...llmOpts, messages: buildChatMessages(question, history, grounding), maxTokens: 620 })
      return json({ answer: cleanAnswer(r.answer), source: 'llm', model: r.model })
    } catch (e) {
      console.error('chat LLM error', e instanceof LlmError ? `${e.status} ${e.detail}` : e)
      return json({ answer: ruleAnswer(question, grounding), source: 'rules', warning: 'AI model unavailable, answered from platform data.' })
    }
  } catch (err) {
    console.error(err)
    return json({ error: err instanceof Error ? err.message : 'Unexpected error' }, 500)
  }
})
