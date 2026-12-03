// discovery — Supplier Discovery (Supabase Edge Function)
// 前端通过 supabase.functions.invoke('discovery', { body: DiscoveryRequest }) 调用。
// 需要登录且套餐含 supplier_watch（由 RLS / has_feature 双重校验）。
// 逻辑：记录一条 discovery_jobs → 按关键词在供应商库中匹配 → 回写 result_ids → 返回结果。
// 接入真实第三方供应商数据源时，只需替换 searchSuppliers()。

import { createClient } from 'jsr:@supabase/supabase-js@2'

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
}

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json' } })

interface DiscoveryRequest {
  product_type: string
  company_type: string
  countries: string[]
  keywords: string[]
}

// PostgREST 的 or() 过滤器用逗号、括号、点做语法分隔，关键词里只保留字母数字和空格
const safe = (s: string) => s.replace(/[^a-z0-9\s\u0080-\ufffe]/gi, '').trim()

/** 关键词 → 供应商库匹配（ilike 任一命中）。可替换为真实数据源 API。 */
async function searchSuppliers(client: ReturnType<typeof createClient>, req: DiscoveryRequest, keywords: string[]) {
  const terms = keywords.map(safe).filter(Boolean).map((k) => `*${k}*`)
  if (!terms.length) return []

  const or = terms.flatMap((t) => [`name.ilike.${t}`, `description.ilike.${t}`, `category.ilike.${t}`]).join(',')
  const countryFilter = req.countries.map(safe).filter(Boolean)

  const { data: matches, error } = await client
    .from('suppliers')
    .select('id,name,category,location,hq,description,website,momentum,srs,risk_level,followed')
    .or(or)
    .order('momentum', { ascending: false, nullsFirst: false })
    .limit(50)
  if (error) throw error

  // 国家偏好：命中国家的排前面；followed 的排后面（用户已经在跟踪的不算"新发现"）
  return (matches ?? [])
    .map((s) => ({
      s,
      w:
        (s.location && countryFilter.some((c) => (s.location ?? '').toLowerCase().includes(c.toLowerCase())) ? 2 : 0) +
        (s.followed ? -1 : 0) +
        (s.momentum ?? 0) / 100,
    }))
    .sort((a, b) => b.w - a.w)
    .map((x) => x.s)
    .slice(0, 12)
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors })
  if (req.method !== 'POST') return json({ error: 'Method not allowed' }, 405)

  try {
    const authHeader = req.headers.get('Authorization') ?? ''
    const anonKey = Deno.env.get('SUPABASE_ANON_KEY')
    if (!anonKey) return json({ error: 'SUPABASE_ANON_KEY not configured' }, 500)

    // 以用户身份建客户端 → 读写都走 RLS
    const client = createClient(Deno.env.get('SUPABASE_URL') ?? '', anonKey, {
      global: { headers: { Authorization: authHeader } },
    })
    const { data: userData, error: userErr } = await client.auth.getUser()
    if (userErr || !userData.user) return json({ error: 'Unauthorized' }, 401)

    const { data: allowed } = await client.rpc('has_feature', { p_feature: 'supplier_watch' })
    if (!allowed) return json({ error: "Your plan doesn't include Supplier Watch.", code: 'feature_locked' }, 403)

    const body = (await req.json()) as Partial<DiscoveryRequest>
    const payload: DiscoveryRequest = {
      product_type: (body.product_type ?? '').trim(),
      company_type: (body.company_type ?? '').trim(),
      countries: Array.isArray(body.countries) ? body.countries.map(String) : [],
      keywords: Array.isArray(body.keywords) ? body.keywords.map((k) => k.trim()).filter(Boolean) : [],
    }
    if (!payload.product_type) return json({ error: 'product_type is required' }, 400)
    if (payload.keywords.length < 1) return json({ error: 'Provide at least 1 keyword' }, 400)

    // 1. 记录任务
    const { data: job, error: jobErr } = await client
      .from('discovery_jobs')
      .insert({
        user_id: userData.user.id,
        product_type: payload.product_type,
        company_type: payload.company_type,
        countries: payload.countries,
        keywords: payload.keywords,
        status: 'running',
      })
      .select('id')
      .single()
    if (jobErr) throw jobErr

    // 2. 匹配供应商
    const results = await searchSuppliers(client, payload, payload.keywords)

    // 3. 回写结果
    const { error: updErr } = await client
      .from('discovery_jobs')
      .update({ status: 'done', result_ids: results.map((r) => r.id), finished_at: new Date().toISOString() })
      .eq('id', job.id)
    if (updErr) console.error('job update failed', updErr)

    return json({ job_id: job.id, count: results.length, results })
  } catch (err) {
    console.error(err)
    return json({ error: err instanceof Error ? err.message : 'Unexpected error' }, 500)
  }
})
