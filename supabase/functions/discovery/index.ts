// discovery — Supplier Discovery through the user's OpenAI-compatible provider.
// Personal keys are read only inside this Edge Function after JWT authentication.
import { createClient } from 'jsr:@supabase/supabase-js@2'
import { resolveAiConfiguration, type ResolvedAiConfiguration } from '../_shared/aiSettings.ts'

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
}
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json' } })

interface DiscoveryRequest {
  product_type: string
  company_type: string
  countries: string[]
  keywords: string[]
}
interface ModelCandidate {
  name?: unknown
  website?: unknown
  description?: unknown
  country?: unknown
  locations?: unknown
  year_founded?: unknown
  naics?: unknown
}

const clean = (value: unknown, max = 500) => typeof value === 'string' ? value.trim().slice(0, max) : ''
const strings = (value: unknown, maxItems = 8) => Array.isArray(value) ? value.map((item) => clean(item, 100)).filter(Boolean).slice(0, maxItems) : []
const safeDomain = (value: unknown) => {
  const raw = clean(value, 200)
  if (!raw) return null
  try {
    const url = new URL(raw.startsWith('http') ? raw : `https://${raw}`)
    return ['http:', 'https:'].includes(url.protocol) ? url.hostname.toLowerCase() : null
  } catch {
    return null
  }
}
async function candidateId(userId: string, name: string, website: string | null) {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(`${userId}|${name.toLowerCase()}|${website ?? ''}`))
  return `ai-${Array.from(new Uint8Array(digest)).map((byte) => byte.toString(16).padStart(2, '0')).join('').slice(0, 24)}`
}

async function discoverWithModel(req: DiscoveryRequest, ai: ResolvedAiConfiguration) {
  const system = `You are a procurement supplier-research assistant. Return only a JSON object with a "suppliers" array (maximum 8). Each item must use: name, website, description, country, locations (string array), year_founded (number or null), naics (array of {code,name}). Identify real companies relevant to the requested material and company type. A candidate must have headquarters or meaningful operations in at least one requested country; country must be one of the requested countries. Do not invent companies, websites, DUNS numbers, revenue, employee counts, risk scores, certifications or quotations. Use null or [] when uncertain. Results are unverified candidates for human review, not endorsed suppliers.`
  const user = JSON.stringify({
    material: req.product_type,
    company_type: req.company_type,
    operating_countries: req.countries,
    keywords: req.keywords,
    instruction: 'Find relevant suppliers now. Diversify candidates; do not default to corn suppliers unless corn was requested.',
  })
  const response = await fetch(ai.apiUrl, {
    method: 'POST',
    headers: { Authorization: `Bearer ${ai.apiKey}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      model: ai.model,
      messages: [{ role: 'system', content: system }, { role: 'user', content: user }],
      temperature: 0.2,
      max_tokens: 4000,
      enable_thinking: false,
      response_format: { type: 'json_object' },
    }),
    signal: AbortSignal.timeout(45000),
  })
  const text = await response.text()
  if (!response.ok) throw new Error(`AI provider returned HTTP ${response.status}: ${text.slice(0, 240)}`)
  const payload = JSON.parse(text)
  const content = payload.choices?.[0]?.message?.content
  if (!content) throw new Error('AI provider returned an empty response.')
  const parsed = JSON.parse(String(content).replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, ''))
  if (!Array.isArray(parsed.suppliers)) throw new Error('Model response did not contain a suppliers array.')
  return parsed.suppliers as ModelCandidate[]
}

Deno.serve(async (request) => {
  if (request.method === 'OPTIONS') return new Response('ok', { headers: cors })
  if (request.method !== 'POST') return json({ error: 'Method not allowed' }, 405)
  try {
    const authHeader = request.headers.get('Authorization') ?? ''
    const anonKey = Deno.env.get('SUPABASE_ANON_KEY')
    if (!anonKey) return json({ error: 'SUPABASE_ANON_KEY not configured' }, 500)
    const client = createClient(Deno.env.get('SUPABASE_URL') ?? '', anonKey, { global: { headers: { Authorization: authHeader } } })
    const { data: userData, error: userError } = await client.auth.getUser()
    if (userError || !userData.user) return json({ error: 'Unauthorized' }, 401)
    const { data: allowed } = await client.rpc('has_feature', { p_feature: 'supplier_watch' })
    if (!allowed) return json({ error: "Your plan doesn't include Supplier Watch, or your profile is missing. Run 04_ux_upgrade.sql and sign in again.", code: 'feature_locked' }, 403)
    const ai = await resolveAiConfiguration(userData.user.id)
    if (!ai) return json({ error: 'No AI provider is configured. Open Settings → AI provider and add your own API key, or ask the workspace administrator to configure the server default.', code: 'ai_not_configured' }, 400)

    const body = await request.json() as Partial<DiscoveryRequest>
    const payload: DiscoveryRequest = {
      product_type: clean(body.product_type, 100),
      company_type: clean(body.company_type, 60),
      countries: strings(body.countries, 5),
      keywords: strings(body.keywords, 8),
    }
    if (!payload.product_type) return json({ error: 'product_type is required' }, 400)
    if (!payload.company_type) return json({ error: 'company_type is required' }, 400)
    if (!payload.countries.length) return json({ error: 'Select at least one country' }, 400)
    if (!payload.keywords.length) return json({ error: 'Provide at least one keyword' }, 400)

    const jobId = crypto.randomUUID()
    const { error: jobError } = await client.from('discovery_jobs').insert({
      id: jobId,
      user_id: userData.user.id,
      product_type: payload.product_type,
      company_type: payload.company_type,
      countries: payload.countries,
      keywords: payload.keywords,
      status: 'running',
      provider: ai.provider,
    })
    if (jobError) throw new Error(`Could not create discovery job: ${jobError.message}`)

    try {
      const modelResults = await discoverWithModel(payload, ai)
      const results = []
      for (const candidate of modelResults.slice(0, 8)) {
        const name = clean(candidate.name, 160)
        if (!name) continue
        const website = safeDomain(candidate.website)
        const country = clean(candidate.country, 100) || payload.countries[0]
        const locations = strings(candidate.locations, 8)
        if (!locations.includes(country)) locations.unshift(country)
        const naics = Array.isArray(candidate.naics) ? candidate.naics.slice(0, 3).map((item) => ({
          code: clean(item?.code, 20), name: clean(item?.name, 160), level: 1,
        })).filter((item) => item.code) : []
        const year = Number(candidate.year_founded)
        const id = await candidateId(userData.user.id, name, website)
        const supplier = {
          id,
          duns: '',
          name,
          category: payload.product_type,
          location: country,
          spend: 0,
          srs: null,
          risk_level: 'unrated',
          attributes: ['AI candidate', 'Verification required'],
          updated_at: new Date().toISOString().slice(0, 10),
          is_sample: false,
          followed: false,
          description: clean(candidate.description, 700),
          website,
          phone: null,
          hq: country,
          momentum: null,
          year_founded: Number.isInteger(year) && year >= 1600 && year <= new Date().getFullYear() ? year : null,
          employees: null,
          revenue: null,
          total_funding: null,
          diversity: null,
          locations,
          naics,
          competitors: [],
          source: ai.provider,
          verification_status: 'unverified',
        }
        const { error: supplierError } = await client.from('suppliers').upsert({
          id,
          duns: null,
          name,
          category: payload.product_type,
          location: country,
          spend: 0,
          risk_level: 'unrated',
          attributes: supplier.attributes,
          updated_at: supplier.updated_at,
          is_sample: false,
          followed: false,
          description: supplier.description,
          website,
          hq: country,
          year_founded: supplier.year_founded,
          created_by: userData.user.id,
          source: ai.provider,
          verification_status: 'unverified',
        }, { onConflict: 'id' })
        if (supplierError) throw new Error(`Could not save AI candidate: ${supplierError.message}`)
        results.push(supplier)
      }
      const { error: updateError } = await client.from('discovery_jobs').update({
        status: 'done',
        result_ids: results.map((supplier) => supplier.id),
        results,
        provider: ai.provider,
        finished_at: new Date().toISOString(),
      }).eq('id', jobId)
      if (updateError) throw new Error(`Could not save discovery results: ${updateError.message}`)
      return json({ job_id: jobId, count: results.length, results, provider: ai.provider, verification: 'unverified' })
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Model discovery failed'
      await client.from('discovery_jobs').update({ status: 'failed', error_message: message, finished_at: new Date().toISOString() }).eq('id', jobId)
      return json({ error: message, job_id: jobId }, 502)
    }
  } catch (error) {
    console.error(error)
    return json({ error: error instanceof Error ? error.message : 'Unexpected error' }, 500)
  }
})
