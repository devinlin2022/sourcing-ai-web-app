import { createClient } from 'jsr:@supabase/supabase-js@2'

export const DEFAULT_AI_BASE_URL = 'https://api.siliconflow.cn/v1'
export const DEFAULT_AI_MODEL = 'deepseek-ai/DeepSeek-V4.1-Flash'

export interface ResolvedAiConfiguration {
  apiKey: string
  apiUrl: string
  model: string
  source: 'personal' | 'workspace'
  provider: 'siliconflow' | 'openai-compatible'
}

function isUnsafeHostname(hostname: string): boolean {
  const host = hostname.toLowerCase().replace(/^\[|\]$/g, '')
  if (host === 'localhost' || host.endsWith('.localhost') || host.endsWith('.local') || host.endsWith('.internal')) return true
  if (host.includes(':') && (host === '::1' || host.startsWith('fc') || host.startsWith('fd') || host.startsWith('fe8') || host.startsWith('fe9') || host.startsWith('fea') || host.startsWith('feb'))) return true
  const parts = host.split('.').map(Number)
  if (parts.length !== 4 || parts.some((part) => !Number.isInteger(part) || part < 0 || part > 255)) return false
  const [a, b] = parts
  return a === 0 || a === 10 || a === 127 || a >= 224 ||
    (a === 100 && b >= 64 && b <= 127) ||
    (a === 169 && b === 254) ||
    (a === 172 && b >= 16 && b <= 31) ||
    (a === 192 && b === 168) ||
    (a === 192 && b === 0) ||
    (a === 198 && (b === 18 || b === 19 || b === 51)) ||
    (a === 203 && b === 0)
}

/** Accept either a provider base URL or a full chat-completions endpoint. */
export function normalizeAiEndpoint(raw: string): string {
  const value = raw.trim()
  if (!value || value.length > 500) throw new Error('AI Base URL is required.')
  let url: URL
  try {
    url = new URL(value)
  } catch {
    throw new Error('AI Base URL must be a valid HTTPS URL.')
  }
  if (url.protocol !== 'https:') throw new Error('AI Base URL must use HTTPS.')
  if (url.username || url.password || url.search || url.hash) throw new Error('AI Base URL cannot contain credentials, query parameters or fragments.')
  if (isUnsafeHostname(url.hostname)) throw new Error('AI Base URL cannot target a local or private network address.')
  const path = url.pathname.replace(/\/+$/, '')
  url.pathname = path.endsWith('/chat/completions') ? path : `${path}/chat/completions`
  return url.toString()
}

export function providerForEndpoint(apiUrl: string): 'siliconflow' | 'openai-compatible' {
  const hostname = new URL(apiUrl).hostname.toLowerCase()
  return hostname === 'api.siliconflow.cn' || hostname.endsWith('.siliconflow.cn') ? 'siliconflow' : 'openai-compatible'
}

function workspaceConfiguration(): ResolvedAiConfiguration | null {
  const apiKey = Deno.env.get('ABI_API_KEY')?.trim()
  if (!apiKey) return null
  const apiUrl = normalizeAiEndpoint(Deno.env.get('ABI_API_URL') || DEFAULT_AI_BASE_URL)
  return {
    apiKey,
    apiUrl,
    model: Deno.env.get('ABI_MODEL')?.trim() || DEFAULT_AI_MODEL,
    source: 'workspace',
    provider: providerForEndpoint(apiUrl),
  }
}

/**
 * Resolve a user's key only after the caller has authenticated the JWT.
 * A workspace key is never sent to a user-supplied endpoint: custom endpoints
 * are used exclusively with that user's own key.
 */
export async function resolveAiConfiguration(userId: string): Promise<ResolvedAiConfiguration | null> {
  const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')
  if (serviceKey) {
    const server = createClient(Deno.env.get('SUPABASE_URL') ?? '', serviceKey, {
      auth: { autoRefreshToken: false, persistSession: false },
    })
    const { data, error } = await server
      .from('user_ai_settings')
      .select('api_key,base_url,model')
      .eq('user_id', userId)
      .maybeSingle()
    // Preserve workspace AI while an older project is awaiting 05_ai_settings.sql.
    if (!error && data?.api_key?.trim()) {
      const apiUrl = normalizeAiEndpoint(String(data.base_url || DEFAULT_AI_BASE_URL))
      return {
        apiKey: String(data.api_key).trim(),
        apiUrl,
        model: String(data.model || DEFAULT_AI_MODEL).trim(),
        source: 'personal',
        provider: providerForEndpoint(apiUrl),
      }
    }
  }
  return workspaceConfiguration()
}
