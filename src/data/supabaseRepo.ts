import type {
  AbiContext,
  Advisory,
  BenchValue,
  BenchmarkKey,
  ChatTurn,
  DiscoveryRequest,
  Profile,
  Report,
  RfpSession,
  RfpTemplate,
  RfpDraftInput,
  RiskOverview,
  ShortlistItem,
  Supplier,
  ThoughtItem,
} from './types'
import { getSupabase } from './supabase'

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
      const ins = await sb
        .from('profiles')
        .insert({ id: user.id, email: user.email ?? '', plan_expires_at: new Date(Date.now() + 2 * 86_400_000).toISOString().slice(0, 10) })
        .select()
        .single()
      if (ins.error) throw new Error(ins.error.message)
      p = ins.data as Row
    }
    // 后台手动添加的用户没有姓名：用邮箱前缀兜底，保证界面不出现空白
    const emailName = (user.email ?? '').split('@')[0].replace(/[._-]+/g, ' ').trim()
    return { ...(p as unknown as Profile), full_name: p.full_name || emailName, email: p.email ?? user.email ?? '' }
  },

  async getCategories(): Promise<any[]> {
    const list = await rows(getSupabase().from('categories').select('*').order('name'))
    return list.map((r) => ({
      ...r,
      health: { availability: r.availability, price: r.price, competition: r.competition, risk: r.risk },
      podcast: {
        month: r.podcast_month,
        next_release: r.podcast_next_release,
        title: 'Category Podcast',
        subtitle: `${r.name} podcast`,
        audio_url: r.podcast_audio_url ?? null,
      },
    }))
  },

  async getCategory(slug: string): Promise<any | null> {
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

  async runDiscovery(req: DiscoveryRequest): Promise<{ job_id: string; results: Supplier[] }> {
    const res = await getSupabase().functions.invoke(FN_DISCOVERY, { body: req })
    if (res.error) throw new Error(res.error.message)
    return res.data as { job_id: string; results: Supplier[] }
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

  async addToShortlist(supplier_id: string, category_id: string): Promise<void> {
    const uid = await userId()
    await row(getSupabase().from('shortlist').upsert({ user_id: uid, supplier_id, category_id }, { onConflict: 'user_id,supplier_id' }).select().single())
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

  async signUp(email: string, password: string, fullName: string, company: string): Promise<void> {
    // 元数据里的姓名 / 公司由数据库触发器 handle_new_user 写入 profiles
    const { error } = await getSupabase().auth.signUp({ email, password, options: { data: { full_name: fullName, company } } })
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
