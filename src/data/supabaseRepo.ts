import type {
  AbiContext,
  Advisory,
  AiSettings,
  BenchValue,
  BenchmarkKey,
  ChatTurn,
  CategoryRow,
  DiscoveryProvider,
  DiscoveryRequest,
  NewCategoryInput,
  Profile,
  Report,
  RfpSession,
  RfpTemplate,
  RfpDraftInput,
  RiskOverview,
  SaveAiSettingsInput,
  SignUpResult,
  ShortlistItem,
  Supplier,
  SupplierQuoteBreakdown,
  ThoughtItem,
} from './types'
import { getSupabase } from './supabase'
import { slugifyCategory, validateCategoryInput } from './category'

// version 2 的数据通道：每一行查询都对应 supabase/schema.sql 里的一张表。
// 所有读写都经过 RLS，前端只持有 anon key。
// Edge Function 的名字可以在 .env.production 里改（VITE_ABI_FUNCTION / VITE_DISCOVERY_FUNCTION），
// 这样在 Supabase 控制台里叫什么名字都行
type Row = Record<string, any>
const FN_ABI = ((import.meta.env.VITE_ABI_FUNCTION as string | undefined) ?? "abi").trim()
const FN_DISCOVERY = ((import.meta.env.VITE_DISCOVERY_FUNCTION as string | undefined) ?? "discovery").trim()

async function userId(): Promise<string> {
  const {
    data: { user },
  } = await getSupabase().auth.getUser()
  if (!user) throw new Error('NOT_SIGNED_IN')
  return user.id
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
async function rows(p: any): Promise<Row[]> {
  const res = await p
  if (res.error) throw new Error(res.error.message)
  return (res.data as Row[]) ?? []
}
// eslint-disable-next-line @typescript-eslint/no-explicit-any
async function row(p: any): Promise<Row> {
  const res = await p
  if (res.error) throw new Error(res.error.message)
  return res.data as Row
}

function aiSettingsError(message: string): Error {
  if (/user_ai_settings|get_user_ai_settings|save_user_ai_settings|schema cache/i.test(message)) {
    return new Error(`AI settings storage is not installed yet. Run supabase/05_ai_settings.sql or regenerate and run supabase/00_all_in_one.sql. ${message}`)
  }
  return new Error(message)
}

function mapCategoryRow(r: Row): CategoryRow {
  return {
    ...r,
    health: { availability: r.availability, price: r.price, competition: r.competition, risk: r.risk },
    podcast: {
      month: r.podcast_month,
      next_release: r.podcast_next_release,
      title: 'Category Podcast',
      subtitle: `${r.name} podcast`,
      audio_url: r.podcast_audio_url ?? null,
    },
  } as CategoryRow
}

function authRedirectUrl(): string {
  return `${window.location.origin}${import.meta.env.BASE_URL}`
}

export const supabaseApi = {
  async getProfile(): Promise<Profile> {
    const sb = getSupabase()
    const {
      data: { user },
    } = await sb.auth.getUser()
    if (!user) throw new Error('NOT_SIGNED_IN')
    const res = await sb.from('profiles').select('*').eq('id', user.id).maybeSingle()
    if (res.error) throw new Error(res.error.message)
    let p = res.data as Row | null
    // 老账号（建表前注册）没有档案：RLS 允许本人补建一条 trial 档案
    if (!p) {
      const emailName = (user.email ?? '').split('@')[0].replace(/[._-]+/g, ' ').trim()
      const ins = await sb
        .from('profiles')
        .insert({
          id: user.id,
          email: user.email ?? '',
          full_name: user.user_metadata?.full_name || emailName,
          company: user.user_metadata?.company || '',
          plan_expires_at: new Date(Date.now() + 2 * 86_400_000).toISOString().slice(0, 10),
        })
        .select()
        .single()
      if (ins.error) throw new Error(`Your profile could not be created automatically. Run supabase/04_ux_upgrade.sql, then sign in again. ${ins.error.message}`)
      p = ins.data as Row
    }
    // 后台手动添加的用户没有姓名：用邮箱前缀兜底，保证界面不出现空白
    const emailName = (user.email ?? '').split('@')[0].replace(/[._-]+/g, ' ').trim()
    return { ...(p as unknown as Profile), full_name: p.full_name || emailName, email: p.email ?? user.email ?? '' }
  },

  async getAiSettings(): Promise<AiSettings> {
    const { data, error } = await getSupabase().rpc('get_user_ai_settings')
    if (error) throw aiSettingsError(error.message)
    const settings = (Array.isArray(data) ? data[0] : data) as Row | undefined
    return {
      base_url: settings?.base_url ?? 'https://api.siliconflow.cn/v1',
      model: settings?.model ?? 'deepseek-ai/DeepSeek-V4.1-Flash',
      has_api_key: Boolean(settings?.has_api_key),
      updated_at: settings?.updated_at ?? null,
    }
  },

  async saveAiSettings(input: SaveAiSettingsInput): Promise<AiSettings> {
    const { data, error } = await getSupabase().rpc('save_user_ai_settings', {
      p_api_key: input.api_key,
      p_base_url: input.base_url.trim(),
      p_model: input.model.trim(),
    })
    if (error) throw aiSettingsError(error.message)
    const settings = (Array.isArray(data) ? data[0] : data) as Row | undefined
    if (!settings) throw new Error('AI settings were saved but the safe status could not be read.')
    return {
      base_url: settings.base_url,
      model: settings.model,
      has_api_key: Boolean(settings.has_api_key),
      updated_at: settings.updated_at,
    }
  },

  async getCategories(): Promise<CategoryRow[]> {
    const list = await rows(getSupabase().from('categories').select('*').order('name'))
    return list.map(mapCategoryRow)
  },

  async createCategory(input: NewCategoryInput): Promise<CategoryRow> {
    const valid = validateCategoryInput(input)
    const [uid, existing] = await Promise.all([userId(), this.getCategories()])
    const base = slugifyCategory(valid.name)
    const slug = existing.some((category) => category.slug === base) ? `${base}-${Date.now().toString(36).slice(-5)}` : base
    const created = await row(
      getSupabase().from('categories').insert({
        id: `cat-${slug}`,
        slug,
        name: valid.name,
        industry: valid.industry,
        annual_spend: valid.annual_spend,
        spend: valid.annual_spend / 1_000_000,
        created_by: uid,
        health_score: 60,
        health_label: 'Not benchmarked',
        availability: 0,
        price: 0,
        competition: 0,
        risk: 0,
        mom_delta: 0,
        yoy_delta: 0,
        report_count: 0,
      }).select().single(),
    )
    return mapCategoryRow(created)
  },

  async updateCategory(id: string, input: NewCategoryInput): Promise<CategoryRow> {
    const valid = validateCategoryInput(input)
    const updated = await row(
      getSupabase()
        .from('categories')
        .update({ name: valid.name, industry: valid.industry, annual_spend: valid.annual_spend, spend: valid.annual_spend / 1_000_000 })
        .eq('id', id)
        .select()
        .single(),
    )
    return mapCategoryRow(updated)
  },

  async deleteCategory(id: string): Promise<void> {
    const { error } = await getSupabase().from('categories').delete().eq('id', id)
    if (error) throw new Error(error.message)
  },

  async getCategory(slug: string): Promise<CategoryRow | null> {
    const list = await this.getCategories()
    return list.find((c) => c.slug === slug) ?? null
  },

  async getAdvisories(categoryId: string): Promise<Advisory[]> {
    return (await rows(getSupabase().from('advisories').select('*').eq('category_id', categoryId).order('published_at', { ascending: false }))) as Advisory[]
  },

  async getReports(categoryId: string): Promise<Report[]> {
    return (await rows(getSupabase().from('reports').select('*').eq('category_id', categoryId).order('report_date', { ascending: false }))) as Report[]
  },

  async getRiskOverview(): Promise<RiskOverview> {
    const [suppliers, factors] = await Promise.all([
      rows(getSupabase().from('suppliers').select('risk_level')),
      rows(getSupabase().from('risk_factor_scores').select('*, risk_factors(name)')),
    ])
    const byLevel = { high: 0, med_high: 0, med: 0, low: 0, unrated: 0 }
    for (const s of suppliers) byLevel[s.risk_level as keyof typeof byLevel] = (byLevel[s.risk_level as keyof typeof byLevel] ?? 0) + 1
    return {
      supplier_count: suppliers.length,
      by_level: byLevel,
      factors: factors.map((f) => ({
        id: f.factor_id,
        name: f.risk_factors?.name ?? '',
        bucket: { high: f.high ?? 0, med_high: f.med_high ?? 0, med: f.med ?? 0, low: f.low ?? 0, unrated: f.unrated ?? 0 },
      })),
      last_updated: new Date().toLocaleDateString('en-US', { month: 'short', day: '2-digit', year: 'numeric' }),
    }
  },

  async getSuppliers(): Promise<Supplier[]> {
    return (await rows(getSupabase().from('suppliers').select('*').order('updated_at', { ascending: false }))) as Supplier[]
  },

  async getSupplier(id: string): Promise<Supplier | null> {
    const res = await getSupabase().from('suppliers').select('*').eq('id', id).single()
    if (res.error) return null
    const [loc, naics, comp] = await Promise.all([
      rows(getSupabase().from('supplier_locations').select('country').eq('supplier_id', id)),
      rows(getSupabase().from('supplier_naics').select('code,name,level').eq('supplier_id', id).order('level')),
      rows(getSupabase().from('supplier_competitors').select('name,similarity,momentum,employees,hq').eq('supplier_id', id).order('similarity', { ascending: false })),
    ])
    return { ...(res.data as Row), locations: loc.map((l) => l.country), naics, competitors: comp } as unknown as Supplier
  },

  async runDiscovery(req: DiscoveryRequest): Promise<{ job_id: string; results: Supplier[]; provider?: DiscoveryProvider }> {
    const res = await getSupabase().functions.invoke(FN_DISCOVERY, { body: req })
    if (res.error) throw new Error(`AI Supplier Discovery is unavailable: ${res.error.message}`)
    return res.data as { job_id: string; results: Supplier[]; provider?: DiscoveryProvider }
  },

  /** Edge Function 的前端兜底：按关键词在 suppliers 表里匹配，国家命中 + 未关注的排在前面 */
  async searchSuppliers(req: DiscoveryRequest): Promise<Supplier[]> {
    const safe = (s: string) => s.replace(/[^a-z0-9\s\u0080-\ufffe]/gi, '').trim()
    const terms = req.keywords.map(safe).filter(Boolean)
    const or = terms.flatMap((k) => [`name.ilike.%${k}%`, `description.ilike.%${k}%`, `category.ilike.%${k}%`]).join(',')
    const base = getSupabase().from('suppliers').select('*').order('momentum', { ascending: false }).limit(200)
    const list = await rows(or ? base.or(or) : base)
    const countries = req.countries.map(safe).filter(Boolean).map((c) => c.toLowerCase())
    return (list as Supplier[])
      .map((s) => ({
        s,
        w:
          (s.location && countries.some((c) => s.location.toLowerCase().includes(c)) ? 2 : 0) +
          (s.followed ? -1 : 0) +
          (s.momentum ?? 0) / 100,
      }))
      .sort((a, b) => b.w - a.w)
      .map((x) => x.s)
      .slice(0, 12)
  },

  async getShortlist(): Promise<ShortlistItem[]> {
    const uid = await userId()
    return (await rows(getSupabase().from('shortlist').select('*').eq('user_id', uid))) as ShortlistItem[]
  },

  async addToShortlist(supplier_id: string, category_id: string | null): Promise<void> {
    const uid = await userId()
    await row(getSupabase().from('shortlist').upsert({ id: crypto.randomUUID(), user_id: uid, supplier_id, category_id }, { onConflict: 'user_id,supplier_id' }).select().single())
  },

  async getThoughtItems(): Promise<ThoughtItem[]> {
    return (await rows(getSupabase().from('thought_items').select('*').order('published_at', { ascending: false }))) as ThoughtItem[]
  },

  async getRfpTemplates(): Promise<RfpTemplate[]> {
    return (await rows(getSupabase().from('rfp_templates').select('*'))) as RfpTemplate[]
  },

  async getRfpSessions(categoryId: string): Promise<RfpSession[]> {
    const uid = await userId()
    return (await rows(
      getSupabase().from('rfp_sessions').select('*').eq('user_id', uid).eq('category_id', categoryId).order('updated_at', { ascending: false }),
    )) as RfpSession[]
  },

  async saveRfpSession(s: Omit<RfpSession, 'id' | 'created_at' | 'updated_at'> & { id?: string }): Promise<RfpSession> {
    const uid = await userId()
    const payload = {
      id: s.id ?? crypto.randomUUID(),
      user_id: uid,
      category_id: s.category_id,
      supplier_name: s.supplier_name,
      template_id: s.template_id,
      status: s.status,
      answers: s.answers,
      scores: s.scores,
    }
    const res = s.id
      ? await row(getSupabase().from('rfp_sessions').update(payload).eq('id', s.id).select().single())
      : await row(getSupabase().from('rfp_sessions').insert(payload).select().single())
    return res as unknown as RfpSession
  },

  async getBenchmarks(categoryId: string): Promise<{ key: string; score: number; rank: number | null; peers: number | null }[]> {
    const uid = await userId()
    return (await rows(
      getSupabase().from('benchmarks').select('key,score,rank,peers').eq('user_id', uid).eq('category_id', categoryId).eq('built', true),
    )) as any
  },

  async saveBenchmark(categoryId: string, key: BenchmarkKey, b: BenchValue, answers: Record<string, unknown> = {}): Promise<void> {
    const uid = await userId()
    await row(
      getSupabase()
        .from('benchmarks')
        .upsert({ user_id: uid, category_id: categoryId, key, score: b.score, rank: b.rank, peers: b.peers, answers, built: b.built }, { onConflict: 'user_id,category_id,key' })
        .select()
        .single(),
    )
  },

  async getCostBreakdown(categoryId: string): Promise<SupplierQuoteBreakdown[]> {
    const uid = await userId()
    const quotes = await rows(
      getSupabase().from('supplier_quotes').select('*, suppliers(name)').eq('user_id', uid).eq('category_id', categoryId).order('unit_price'),
    )
    if (!quotes.length) return []
    const costs = await rows(getSupabase().from('supplier_quote_costs').select('*').in('quote_id', quotes.map((quote) => quote.id)))
    return quotes.map((quote) => ({
      id: quote.id,
      supplier_id: quote.supplier_id,
      supplier_name: quote.suppliers?.name ?? 'Supplier',
      currency: quote.currency,
      unit: quote.unit,
      unit_price: Number(quote.unit_price),
      valid_from: quote.valid_from,
      valid_to: quote.valid_to,
      source: quote.source,
      components: costs.filter((cost) => cost.quote_id === quote.id).map((cost) => ({
        key: cost.component_key,
        label: cost.component_label,
        percentage: Number(cost.percentage),
        amount: cost.amount === null ? null : Number(cost.amount),
      })),
    }))
  },

  async askAbi(question: string, context: AbiContext, history: ChatTurn[] = []): Promise<string> {
    const res = await getSupabase().functions.invoke(FN_ABI, { body: { mode: 'chat', question, context, history } })
    if (res.error) throw new Error(res.error.message)
    return (res.data as { answer: string }).answer
  },

  async draftRfpAnswer(input: RfpDraftInput): Promise<string> {
    const res = await getSupabase().functions.invoke(FN_ABI, { body: { mode: 'rfp_draft', input } })
    if (res.error) throw new Error(res.error.message)
    return (res.data as { answer: string }).answer
  },

  async signIn(email: string, password: string): Promise<void> {
    const { error } = await getSupabase().auth.signInWithPassword({ email, password })
    if (error) throw new Error(error.message)
  },

  async signUp(email: string, password: string, fullName: string, company: string): Promise<SignUpResult> {
    // 元数据里的姓名 / 公司由数据库触发器 handle_new_user 写入 profiles。
    // emailRedirectTo 必须是 Supabase Auth → URL Configuration 中允许的站点 URL。
    const { data, error } = await getSupabase().auth.signUp({
      email,
      password,
      options: { data: { full_name: fullName, company }, emailRedirectTo: authRedirectUrl() },
    })
    if (error) throw new Error(error.message)
    return { status: data.session ? 'signed_in' : 'confirmation_required', email }
  },

  async resendConfirmation(email: string): Promise<void> {
    const { error } = await getSupabase().auth.resend({ type: 'signup', email, options: { emailRedirectTo: authRedirectUrl() } })
    if (error) throw new Error(error.message)
  },

  async signOut(): Promise<void> {
    await getSupabase().auth.signOut()
  },

  onAuthState(cb: (signedIn: boolean) => void): () => void {
    const { data } = getSupabase().auth.onAuthStateChange((_e, session) => cb(Boolean(session)))
    return () => data.subscription.unsubscribe()
  },
}
