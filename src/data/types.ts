// ---- 贯穿全站的领域类型，字段命名与 Supabase 表结构一一对应 ----

export type PlanTier = 'trial' | 'basic' | 'pro' | 'enterprise'

export interface Profile {
  id: string
  email: string
  full_name: string
  company: string
  plan_tier: PlanTier
  plan_expires_at: string | null
}

export interface AiSettings {
  base_url: string
  model: string
  has_api_key: boolean
  updated_at: string | null
}

export interface SaveAiSettingsInput {
  base_url: string
  model: string
  /** null keeps the saved key; an empty string removes it. */
  api_key: string | null
}

export interface SignUpResult {
  status: 'signed_in' | 'confirmation_required'
  email: string
}

export function initialsOf(name: string) {
  return name
    .split(/\s+/)
    .map((w) => w[0])
    .filter(Boolean)
    .slice(0, 2)
    .join('')
    .toUpperCase()
}

export function daysUntil(iso: string | null) {
  if (!iso) return null
  const ms = new Date(iso).getTime() - Date.now()
  return Math.ceil(ms / 86_400_000)
}

export type RiskLevel = 'high' | 'med_high' | 'med' | 'low' | 'unrated'

export interface HealthFactor {
  availability: number
  price: number
  competition: number
  risk: number
}

export interface Category {
  id: string
  slug: string
  name: string
  naics: string
  unspc: string
  spend: number
  report_count: number
  health_score: number
  health_label: string
  health: HealthFactor
  mom_delta: number
  yoy_delta: number
  podcast: {
    month: string
    next_release: string
    title: string
    subtitle: string
    audio_url: string | null
  }
}

export interface CategoryRow extends Category {
  benchmark_count: number | 'Continue Benchmark' | null
  industry?: string
  annual_spend?: number | null
  created_by?: string | null
}

export interface NewCategoryInput {
  name: string
  annual_spend: number
  industry: string
}

export type UpdateCategoryInput = NewCategoryInput

export interface Advisory {
  id: string
  category_id: string
  kind: 'advisory' | 'news'
  title: string
  summary: string
  source: string | null
  published_at: string
}

export interface Report {
  id: string
  category_id: string
  name: string
  type: string
  report_date: string
  file_url: string | null
}

export type KeyCriterion =
  | 'price_per_unit_competitiveness'
  | 'specification_leanness'
  | 'minimum_order_quantity'
  | 'payment_terms'
  | 'inventory_control'

export type RiskCriterion = 'financial_risk' | 'sanctions' | 'ames' | 'geopolitical_risk'
export type StrategyCriterion = 'contract_flexibility' | 'supplier_concentration'
export type BenchmarkKey = KeyCriterion | RiskCriterion | StrategyCriterion

export type BenchValue = { built: boolean; score: number | null; rank: number | null; peers: number | null }
export type BenchmarkState = Partial<Record<BenchmarkKey, BenchValue>>

export interface Benchmark {
  key: BenchmarkKey
  label: string
  group: 'Cost Optimization' | 'Risk Mitigation' | 'Category Strategy & Flexibility'
  locked_by_plan: boolean
  built: boolean
  score: number | null
  rank: number | null
  peers: number | null
}

export interface Supplier {
  id: string
  duns: string
  name: string
  category: string
  location: string
  spend: number
  srs: number | null
  risk_level: RiskLevel
  attributes: string[]
  updated_at: string
  is_sample: boolean
  followed: boolean
  // 详情页字段
  description: string
  website: string | null
  phone: string | null
  hq: string | null
  momentum: number | null
  year_founded: number | null
  employees: string | null
  revenue: string | null
  total_funding: string | null
  diversity: string | null
  locations: string[]
  naics: { code: string; name: string; level: number }[]
  competitors: { name: string; similarity: number; momentum: number; employees: string; hq: string }[]
  source?: string
  verification_status?: 'unverified' | 'verified' | 'rejected'
}

export type DiscoveryProvider = 'siliconflow' | 'openai-compatible' | 'database-fallback' | 'demo'
export interface DiscoveryResponse {
  job_id: string
  results: Supplier[]
  minutes: number
  provider: DiscoveryProvider
}

export interface QuoteCostComponent {
  key: string
  label: string
  percentage: number
  amount: number | null
}

export interface SupplierQuoteBreakdown {
  id: string
  supplier_id: string
  supplier_name: string
  currency: string
  unit: string
  unit_price: number
  valid_from: string | null
  valid_to: string | null
  source: string
  components: QuoteCostComponent[]
}

export interface RiskBucket {
  high: number
  med_high: number
  med: number
  low: number
  unrated: number
}

export interface RiskOverview {
  supplier_count: number
  by_level: RiskBucket
  factors: { id: string; name: string; bucket: RiskBucket }[]
  last_updated: string
}

export interface DiscoveryRequest {
  product_type: string
  company_type: string
  countries: string[]
  keywords: string[]
}

export interface ThoughtItem {
  id: string
  title: string
  summary: string
  type: string
  source: string
  published_at: string
  category: string
  thumb: 'bowling' | 'beige' | 'award'
}

export interface RfpQuestion {
  id: string
  text: string
}

export interface RfpSection {
  id: string
  title: string
  questions: RfpQuestion[]
}

export interface RfpTemplate {
  id: string
  name: string
  scope: string
  intro: string
  business_need: string
  geographic_scope: string
  sections: RfpSection[]
}

export interface RfpScores {
  price_per_unit_competitiveness: number
  specification_leanness: number
  minimum_order_quantity: number
  payment_terms: number
  inventory_control: number
}

export interface RfpSession {
  id: string
  category_id: string
  supplier_name: string
  template_id: string
  status: 'draft' | 'sent' | 'received' | 'scored'
  answers: Record<string, string>
  scores: RfpScores
  created_at: string
  updated_at: string
}

export interface ShortlistItem {
  id: string
  category_id: string | null
  supplier_id: string
}

/** Abi 对话历史（发给 Edge Function，让追问能接上前文） */
export interface ChatTurn {
  role: 'user' | 'assistant'
  content: string
}

/** RFx 问卷：让 Abi 起草示例答案所需的输入 */
export interface RfpDraftInput {
  category: string
  supplier: string
  section: string
  question: string
}

export interface AbiContext {
  route: string
  categoryName: string | null
  supplierName: string | null
}

export interface ChatMessage {
  id: string
  role: 'user' | 'assistant'
  text: string
}
