import type {
  AbiContext,
  Advisory,
  BenchmarkKey,
  BenchmarkState,
  BenchValue,
  CategoryRow,
  ChatMessage,
  ChatTurn,
  DiscoveryRequest,
  DiscoveryResponse,
  NewCategoryInput,
  Profile,
  Report,
  RfpDraftInput,
  RfpSession,
  RfpTemplate,
  RiskOverview,
  ShortlistItem,
  Supplier,
  SupplierQuoteBreakdown,
  ThoughtItem,
} from './types'
import {
  DEFAULT_SCORES,
  MOCK_BENCHMARKS,
  MOCK_CATEGORIES,
  MOCK_PROFILE,
  MOCK_RFP_SESSIONS,
  MOCK_RISK_OVERVIEW,
  MOCK_SUPPLIERS,
  MOCK_THOUGHT,
  RFP_TEMPLATES,
  advisoriesFor,
  reportsFor,
} from './mock'
import { supabaseApi } from './supabaseRepo'
import { getMode } from './session'
import { CORN_QUOTES } from './costBreakdown'
import { slugifyCategory, validateCategoryInput } from './category'
export { slugifyCategory, validateCategoryInput } from './category'

export interface Api {
  mode: 'mock' | 'supabase'
  getProfile(): Promise<Profile>
  getCategories(): Promise<CategoryRow[]>
  createCategory(input: NewCategoryInput): Promise<CategoryRow>
  updateCategory(id: string, input: NewCategoryInput): Promise<CategoryRow>
  deleteCategory(id: string): Promise<void>
  getTotalSpend(): Promise<number>
  getCategory(slug: string): Promise<CategoryRow | null>
  getAdvisories(categoryId: string): Promise<Advisory[]>
  getReports(categoryId: string): Promise<Report[]>
  getRiskOverview(): Promise<RiskOverview>
  getSuppliers(): Promise<Supplier[]>
  getSupplier(id: string): Promise<Supplier | null>
  runDiscovery(req: DiscoveryRequest): Promise<DiscoveryResponse>
  getShortlist(): Promise<ShortlistItem[]>
  addToShortlist(supplierId: string, categoryId: string | null): Promise<void>
  getThoughtItems(): Promise<ThoughtItem[]>
  getRfpTemplates(): Promise<RfpTemplate[]>
  getRfpSessions(categoryId: string): Promise<RfpSession[]>
  saveRfpSession(s: Omit<RfpSession, 'id' | 'created_at' | 'updated_at'> & { id?: string }): Promise<RfpSession>
  getBenchmarks(categoryId: string): Promise<BenchmarkState>
  saveBenchmark(categoryId: string, key: BenchmarkKey, b: BenchValue, answers?: Record<string, unknown>): Promise<void>
  getCostBreakdown(categoryId: string): Promise<SupplierQuoteBreakdown[]>
  askAbi(question: string, context: AbiContext, history?: ChatTurn[]): Promise<string>
  /** RFx 问卷：让 Abi 为某一题起草示例答案（demo 模式返回模板文字） */
  draftRfpAnswer(input: RfpDraftInput): Promise<string>
}

/** 没有接入 AI 模型时（demo 模式 / Edge Function 未部署）使用的模板文字，与 abi Edge Function 保持一致 */
export const RFP_DRAFT_FALLBACK =
  'Abi is running in sample mode right now, so here is a starting point to adapt: we confirm we can meet the requirement stated in this question and will provide supporting volumes, lead times and certifications with our formal response. Our regional account team will validate the details during the technical review call.'

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms))

// localStorage 持久化（仅 mock 模式使用）
function load<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key)
    return raw ? (JSON.parse(raw) as T) : fallback
  } catch {
    return fallback
  }
}
function save(key: string, value: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(value))
  } catch {
    /* ignore */
  }
}

const shortlistKey = 'sourcing-ai:shortlist'
const rfpKey = 'sourcing-ai:rfp'
const benchKey = 'sourcing-ai:benchmarks'
const categoryKey = 'sourcing-ai:custom-categories'
const benchAnswersKey = 'sourcing-ai:benchmark-answers'
// Built-in sample categories the Demo user has removed / overridden locally so
// the mock channel mirrors the production RLS that 06_category_manage.sql grants
// (update/delete on created_by IS NULL). These keys are only read in mock mode.
const removedBuiltinKey = 'sourcing-ai:removed-builtin-categories'
const builtinOverrideKey = 'sourcing-ai:builtin-category-overrides'

export const DEMO_CATEGORY_SLUGS = ['corn', 'cocamidopropyl-betaine-capb', 'fatty-acids', 'palm-kernel-oil'] as const

function allMockCategories() {
  // Demo is a deliberately small guided portfolio. User-created local records
  // remain visible and participate in the same dynamic Spend calculation.
  // Built-in sample categories can be edited or removed locally (mirroring the
  // 06_category_manage.sql RLS that allows update/delete on created_by IS NULL).
  const removed = new Set(load<string[]>(removedBuiltinKey, []))
  const overrides = load<Record<string, Partial<CategoryRow>>>(builtinOverrideKey, {})
  const builtIn = MOCK_CATEGORIES
    .filter((category) => DEMO_CATEGORY_SLUGS.includes(category.slug as typeof DEMO_CATEGORY_SLUGS[number]))
    .filter((category) => !removed.has(category.id))
    .map((category) => {
      const override = overrides[category.id]
      return override ? { ...category, ...override, created_by: category.created_by } : category
    })
  const custom = load<CategoryRow[]>(categoryKey, []).map((category) => ({ ...category, created_by: category.created_by ?? 'demo-user' }))
  return [...custom, ...builtIn]
}


function defaultBenchmarks(categoryId: string): BenchmarkState {
  const key = categoryId.startsWith('cat-') ? categoryId.slice(4) : categoryId
  const preset = MOCK_BENCHMARKS[key as keyof typeof MOCK_BENCHMARKS]
  return preset ? { ...preset } : {}
}
export const NOT_BUILT: BenchValue = { built: false, score: null, rank: null, peers: null }
export const benchOf = (s: BenchmarkState | undefined, key: BenchmarkKey): BenchValue => s?.[key] ?? NOT_BUILT

function categoryForSlug(slug: string) {
  return allMockCategories().find((c) => c.slug === slug) ?? null
}

const mockApi: Api = {
  mode: 'mock',
  async getProfile() {
    return MOCK_PROFILE
  },
  async getCategories() {
    return allMockCategories()
  },
  async createCategory(input) {
    const valid = validateCategoryInput(input)
    const existing = allMockCategories()
    const base = slugifyCategory(valid.name)
    const slug = existing.some((c) => c.slug === base) ? `${base}-${Date.now().toString(36).slice(-5)}` : base
    const category: CategoryRow = {
      id: `cat-${slug}`,
      slug,
      name: valid.name,
      naics: '',
      unspc: '',
      spend: valid.annual_spend / 1_000_000,
      annual_spend: valid.annual_spend,
      industry: valid.industry,
      report_count: 0,
      benchmark_count: null,
      health_score: 60,
      health_label: 'Not benchmarked',
      health: { availability: 0, price: 0, competition: 0, risk: 0 },
      mom_delta: 0,
      yoy_delta: 0,
      podcast: { month: '', next_release: '', title: 'Category Podcast', subtitle: `${valid.name} podcast`, audio_url: null },
      created_by: 'demo-user',
    }
    save(categoryKey, [category, ...load<CategoryRow[]>(categoryKey, [])])
    return category
  },
  async updateCategory(id, input) {
    const valid = validateCategoryInput(input)
    // Custom (user-created) category: patch the localStorage list directly.
    const custom = load<CategoryRow[]>(categoryKey, [])
    const index = custom.findIndex((category) => category.id === id)
    if (index >= 0) {
      const updated: CategoryRow = { ...custom[index], name: valid.name, industry: valid.industry, annual_spend: valid.annual_spend, spend: valid.annual_spend / 1_000_000, created_by: custom[index].created_by ?? 'demo-user' }
      custom[index] = updated
      save(categoryKey, custom)
      return updated
    }
    // Built-in sample category: store a local override patch (mirrors the
    // 06_category_manage.sql RLS that allows updating created_by IS NULL rows).
    const builtIn = MOCK_CATEGORIES.find((category) => category.id === id)
    if (!builtIn) throw new Error('Category not found.')
    const overrides = load<Record<string, Partial<CategoryRow>>>(builtinOverrideKey, {})
    const existing = overrides[id] ?? {}
    const patch: Partial<CategoryRow> = {
      ...existing,
      name: valid.name,
      industry: valid.industry,
      annual_spend: valid.annual_spend,
      spend: valid.annual_spend / 1_000_000,
    }
    overrides[id] = patch
    save(builtinOverrideKey, overrides)
    return { ...builtIn, ...patch, created_by: builtIn.created_by }
  },
  async deleteCategory(id) {
    // Custom (user-created) category: remove from the localStorage list.
    const custom = load<CategoryRow[]>(categoryKey, [])
    const index = custom.findIndex((category) => category.id === id)
    if (index >= 0) {
      save(categoryKey, custom.filter((category) => category.id !== id))
      return
    }
    // Built-in sample category: record its id in a removed-set so it is filtered
    // out of allMockCategories (mirrors the 06_category_manage.sql RLS that allows
    // deleting created_by IS NULL rows).
    const builtIn = MOCK_CATEGORIES.some((category) => category.id === id)
    if (!builtIn) throw new Error('Category not found.')
    const removed = load<string[]>(removedBuiltinKey, [])
    if (!removed.includes(id)) {
      removed.push(id)
      save(removedBuiltinKey, removed)
    }
  },
  async getTotalSpend() {
    return allMockCategories().reduce((sum, category) => sum + category.spend, 0)
  },
  async getCategory(slug) {
    return categoryForSlug(slug)
  },
  async getAdvisories(categoryId) {
    return advisoriesFor(categoryId)
  },
  async getReports(categoryId) {
    return reportsFor(categoryId)
  },
  async getRiskOverview() {
    return MOCK_RISK_OVERVIEW
  },
  async getSuppliers() {
    return MOCK_SUPPLIERS
  },
  async getSupplier(id) {
    return MOCK_SUPPLIERS.find((s) => s.id === id) ?? null
  },
  async runDiscovery(req) {
    await wait(900)
    const terms = [...new Set([req.product_type, ...req.keywords].map((term) => term.trim().toLowerCase()).filter(Boolean))]
    const countries = req.countries.map((country) => country.toLowerCase())
    const results = MOCK_SUPPLIERS
      .filter((supplier) => {
        if (!countries.length) return true
        const places = [supplier.location, supplier.hq ?? '', ...supplier.locations].join(' ').toLowerCase()
        return countries.some((country) => places.includes(country))
      })
      .map((supplier) => {
        const haystack = `${supplier.name} ${supplier.category} ${supplier.description}`.toLowerCase()
        const score = terms.reduce((sum, term) => sum + (haystack.includes(term) ? 1 : 0), 0)
        return { supplier, score }
      })
      .filter((item) => item.score > 0)
      .sort((a, b) => b.score - a.score || (b.supplier.momentum ?? 0) - (a.supplier.momentum ?? 0))
      .map((item) => item.supplier)
      .slice(0, 12)
    return { job_id: `job-${Date.now()}`, results, minutes: 0, provider: 'demo' }
  },
  async getShortlist() {
    return load<ShortlistItem[]>(shortlistKey, [])
  },
  async addToShortlist(supplierId, categoryId) {
    const list = await this.getShortlist()
    if (!list.some((x) => x.supplier_id === supplierId)) {
      save(shortlistKey, [...list, { id: `sl-${Date.now()}`, supplier_id: supplierId, category_id: categoryId }])
    }
  },
  async getThoughtItems() {
    return MOCK_THOUGHT
  },
  async getRfpTemplates() {
    return RFP_TEMPLATES
  },
  async getRfpSessions(categoryId) {
    return load<RfpSession[]>(rfpKey, MOCK_RFP_SESSIONS).filter((s) => s.category_id === categoryId)
  },
  async saveRfpSession(s) {
    const list = load<RfpSession[]>(rfpKey, MOCK_RFP_SESSIONS)
    const now = new Date().toISOString().slice(0, 10)
    const idx = s.id ? list.findIndex((x) => x.id === s.id) : -1
    const next: RfpSession =
      idx >= 0
        ? { ...list[idx], ...s, updated_at: now }
        : { ...s, id: `rfp-${Date.now()}`, created_at: now, updated_at: now }
    save(rfpKey, idx >= 0 ? list.map((x) => (x.id === next.id ? next : x)) : [next, ...list])
    return next
  },
  async askAbi(question, context) {
    await wait(700)
    return mockAbiAnswer(question, context)
  },
  async draftRfpAnswer() {
    await wait(700)
    return RFP_DRAFT_FALLBACK
  },
  async getBenchmarks(categoryId) {
    const all = load<Record<string, BenchmarkState>>(benchKey, {})
    return all[categoryId] ?? defaultBenchmarks(categoryId)
  },
  async saveBenchmark(categoryId, key, b, answers = {}) {
    const all = load<Record<string, BenchmarkState>>(benchKey, {})
    all[categoryId] = { ...(all[categoryId] ?? defaultBenchmarks(categoryId)), [key]: b }
    save(benchKey, all)
    const storedAnswers = load<Record<string, Record<string, Record<string, unknown>>>>(benchAnswersKey, {})
    storedAnswers[categoryId] = { ...(storedAnswers[categoryId] ?? {}), [key]: answers }
    save(benchAnswersKey, storedAnswers)
  },
  async getCostBreakdown(categoryId) {
    return categoryId === 'cat-corn' ? CORN_QUOTES : []
  },
}

const supabaseApiAdapter: Api = {
  mode: 'supabase',
  ...supabaseApi,
  async getTotalSpend() {
    const cats = await supabaseApi.getCategories()
    return cats.reduce((sum, c) => sum + c.spend, 0)
  },
  async runDiscovery(req) {
    try {
      const { job_id, results, provider } = await supabaseApi.runDiscovery(req)
      return { job_id, results, minutes: 0, provider: provider ?? 'openai-compatible' }
    } catch (error) {
      // 只有明确标注时才使用数据库兜底，绝不把本地结果伪装成 SiliconFlow AI 结果。
      const results = await supabaseApi.searchSuppliers(req)
      if (!results.length) throw error
      return { job_id: `local-${Date.now()}`, results, minutes: 0, provider: 'database-fallback' }
    }
  },
  async getBenchmarks(categoryId) {
    const rows = await supabaseApi.getBenchmarks(categoryId)
    const state: BenchmarkState = { ...defaultBenchmarks(categoryId) }
    for (const r of rows) state[r.key as BenchmarkKey] = { built: true, score: r.score, rank: r.rank, peers: r.peers }
    return state
  },
  async saveBenchmark(categoryId, key, b, answers = {}) {
    await supabaseApi.saveBenchmark(categoryId, key, b, answers)
  },
  // Edge Function 不可用（未部署 / 未配 key）时，前端回退到本地规则或模板，保证功能不中断
  async askAbi(question, context, history) {
    try {
      return await supabaseApi.askAbi(question, context, history)
    } catch (e) {
      return `${(e as Error).message}\n\nAbi is running in sample mode right now (the AI model is not connected), so here is what the platform data shows:\n\n${mockAbiAnswer(question, context)}`
    }
  },
  async draftRfpAnswer(input) {
    try {
      return await supabaseApi.draftRfpAnswer(input)
    } catch {
      return RFP_DRAFT_FALLBACK
    }
  },
}

export const api: Api = new Proxy({} as Api, {
  // 运行时按当前会话切换实现：demo → mock；登录 → supabase（见 session.ts）
  get: (_target, prop: keyof Api) => ((getMode() === 'mock' ? mockApi : supabaseApiAdapter) as unknown as Record<keyof Api, unknown>)[prop],
})

// ---- mock 模式下的 Abi：基于当前页面上下文的规则式回答（version 2 由 Edge Function 接 LLM）----
export function mockAbiAnswer(question: string, ctx: AbiContext): string {
  const q = question.toLowerCase()
  const cat = ctx.categoryName ? categoryForSlug(ctx.categoryName) : null
  if (ctx.supplierName) {
    const s = MOCK_SUPPLIERS.find((x) => x.name.toLowerCase() === ctx.supplierName!.toLowerCase())
    if (s) {
      return `You are viewing ${s.name}${s.hq ? ` (HQ ${s.hq})` : ''}. Momentum score ${s.momentum ?? '-'} / 100, SRS ${s.srs ?? 'unrated'} (${s.risk_level.replace('_', ' ')} risk). ${s.description || ''} Ask me about competitors, NAICS classification or risk exposure.`
    }
  }
  if (cat) {
    if (/risk|sanction|geopolit/.test(q)) {
      return `Corn risk score is ${cat.health.risk}/100, up ${cat.mom_delta} points vs last month. The two latest advisories relate to Middle East conflict impacts on shipping; review the Alerts & Advisories panel for details.`
    }
    if (/price|cost|forecast/.test(q)) {
      return `${cat.name} price factor is ${cat.health.price}/100 and overall health is ${cat.health_score} (${cat.health_label}). ${cat.report_count} reports are available under Reports, including the monthly cost driver analysis.`
    }
    if (/benchmark/.test(q)) {
      return `${cat.benchmark_count ?? 'No'} benchmark for ${cat.name}. Open Benchmarking to build Cost Optimization, Risk Mitigation and Category Strategy & Flexibility scorecards.`
    }
    return `Here is what I see for ${cat.name}: health score ${cat.health_score} (${cat.health_label}), ${cat.mom_delta > 0 ? 'up' : 'down'} ${Math.abs(cat.mom_delta)} points vs last month. Availability ${cat.health.availability}, Price ${cat.health.price}, Competition ${cat.health.competition}, Risk ${cat.health.risk}. I can drill into any of these.`
  }
  if (/supplier|discover|alternat/.test(q)) {
    return 'You are tracking 14 suppliers in Supplier Watch. To find alternates, run Supplier Discovery with a product type, company type, country and 3-5 keywords; results are ready in about 3-15 minutes.'
  }
  if (/rfp|questionnaire|rfx/.test(q)) {
    return 'Open Category Watch → any category → Tools to launch the RFx Questionnaire. The grains & cereals template has 8 sections and scores suppliers against the 5 key procurement criteria.'
  }
  return 'I can answer questions about categories, suppliers, benchmarks, risk and RFP questionnaires. Navigate to a category or supplier and ask about what you see.'
}

export function abiGreeting(name?: string | null): ChatMessage {
  const first = (name ?? '').trim().split(/\s+/)[0] || 'there'
  return {
    id: 'abi-welcome',
    role: 'assistant',
    text: `Hello ${first}, How may I help you today?\nI am Abi, a smart AI assistant that is designed to answer any question related to your sourcing decisions. You can also find answers to queries related to the following areas from both proprietary and partner-led information databases -\n- Category Intelligence\n- Supplier Shortlisting\n- Risk & Compliance\n- Category Benchmarks\n- Market Monitoring Dashboards\n- Commodity Price and Cost Drivers`,
  }
}

export { DEFAULT_SCORES }
