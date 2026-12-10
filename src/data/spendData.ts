import type { RfpTemplate } from './types'

/**
 * Spend data layer — browser-only storage for uploaded procurement data.
 *
 * Data NEVER goes to Supabase or any server. It lives in localStorage so the
 * user's own spend file powers benchmark auto-fill, division comparison, and
 * RFx pre-fill without exposing it externally.
 *
 * The column schema is inspired by standard SAP / ERP procurement extracts but
 * contains NO real company data. Templates are generated with placeholder
 * example rows only.
 */

export interface SpendRow {
  material_id: string
  material_description: string
  plant: string
  division: string
  plant_country: string
  plant_city: string
  vendor_name: string
  country_of_origin: string
  unit_cost_usd: number
  order_price_usd: number
  annual_spend_usd: number
  annual_qty: number
  uom: string
  moq: number
  lead_time_days: number
  std_lead_time_days: number
  po_qty: number
  leader_plant: string
  leader_division: string
  leader_price_usd: number
  ftg_opportunity_usd: number
  supplier_count: number
  coo_count: number
  risk_level: string
  tspec: string
  incoterms: string
  procurement_type: string
}

export type SpendRowPartial = Partial<SpendRow> & { material_id: string; plant: string }

/** All recognised column headers — used for template generation and upload mapping. */
export const SPEND_COLUMNS = [
  'material_id', 'material_description', 'plant', 'division', 'plant_country', 'plant_city',
  'vendor_name', 'country_of_origin', 'unit_cost_usd', 'order_price_usd',
  'annual_spend_usd', 'annual_qty', 'uom', 'moq', 'lead_time_days', 'std_lead_time_days',
  'po_qty', 'leader_plant', 'leader_division', 'leader_price_usd',
  'ftg_opportunity_usd', 'supplier_count', 'coo_count', 'risk_level', 'tspec',
  'incoterms', 'procurement_type',
] as const

/** Three themed templates — each a subset of columns for a specific use case. */
export interface TemplateDef {
  id: string
  name: string
  description: string
  columns: readonly string[]
}

export const TEMPLATES: TemplateDef[] = [
  {
    id: 'cost-pricing',
    name: 'Cost & Pricing Benchmark',
    description: 'Price competitiveness, annual spend, leader plant comparison, and savings opportunity. Powers the benchmark auto-fill.',
    columns: [
      'material_id', 'material_description', 'plant', 'division', 'plant_country', 'vendor_name',
      'unit_cost_usd', 'order_price_usd', 'annual_spend_usd', 'annual_qty', 'uom',
      'leader_plant', 'leader_division', 'leader_price_usd', 'ftg_opportunity_usd',
    ],
  },
  {
    id: 'moq-delivery',
    name: 'MOQ & Delivery Terms',
    description: 'Minimum order quantities, lead times, PO quantities, and incoterms. Powers the division-level supplier comparison.',
    columns: [
      'material_id', 'plant', 'division', 'plant_country', 'vendor_name',
      'moq', 'lead_time_days', 'std_lead_time_days', 'po_qty', 'uom', 'incoterms',
    ],
  },
  {
    id: 'supplier-risk',
    name: 'Supplier & Risk Profile',
    description: 'Vendor names, country of origin, supplier concentration, risk levels, and procurement type. Powers supplier discovery and risk monitoring.',
    columns: [
      'material_id', 'plant', 'division', 'plant_country', 'plant_city',
      'vendor_name', 'country_of_origin', 'supplier_count', 'coo_count',
      'risk_level', 'tspec', 'procurement_type',
    ],
  },
]

/** Placeholder example row — clearly fake, no real data. */
const EXAMPLE_ROW: Record<string, string> = {
  material_id: 'EXAMPLE-001',
  material_description: 'Example material description (replace with your data)',
  plant: 'PLANT-01',
  division: 'APAC',
  plant_country: 'Example Country',
  plant_city: 'Example City',
  vendor_name: 'Example Vendor Co., Ltd.',
  country_of_origin: 'Example Country',
  unit_cost_usd: '100.00',
  order_price_usd: '95.00',
  annual_spend_usd: '500000',
  annual_qty: '5000',
  uom: 'KG',
  moq: '1000',
  lead_time_days: '14',
  std_lead_time_days: '14',
  po_qty: '1000',
  leader_plant: 'PLANT-01',
  leader_division: 'APAC',
  leader_price_usd: '90.00',
  ftg_opportunity_usd: '5000',
  supplier_count: '3',
  coo_count: '2',
  risk_level: 'L',
  tspec: '',
  incoterms: 'DDP',
  procurement_type: 'F',
}

/** Generate a CSV template string for a given theme. */
export function generateTemplateCSV(template: TemplateDef): string {
  const header = template.columns.join(',')
  const example = template.columns.map((col) => {
    const val = EXAMPLE_ROW[col] ?? ''
    // Quote values containing commas
    return val.includes(',') || val.includes('"') ? `"${val.replace(/"/g, '""')}"` : val
  }).join(',')
  return `${header}\n${example}\n`
}

/** Trigger a browser download for the template CSV. */
export function downloadTemplate(template: TemplateDef): void {
  const csv = generateTemplateCSV(template)
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = `sourcing-ai-${template.id}-template.csv`
  document.body.appendChild(a)
  a.click()
  document.body.removeChild(a)
  URL.revokeObjectURL(url)
}

/**
 * Parse a CSV file content into rows. Handles quoted fields, escaped quotes,
 * and mixed line endings. Returns array of objects keyed by header.
 */
export function parseCSV(text: string): Record<string, string>[] {
  const rows: string[][] = []
  let current: string[] = []
  let field = ''
  let inQuotes = false
  let i = 0

  // Strip BOM
  if (text.charCodeAt(0) === 0xfeff) text = text.slice(1)

  while (i < text.length) {
    const char = text[i]
    if (inQuotes) {
      if (char === '"') {
        if (text[i + 1] === '"') {
          field += '"'
          i += 2
          continue
        }
        inQuotes = false
        i++
        continue
      }
      field += char
      i++
      continue
    }
    if (char === '"') {
      inQuotes = true
      i++
      continue
    }
    if (char === ',') {
      current.push(field)
      field = ''
      i++
      continue
    }
    if (char === '\r') {
      i++
      continue
    }
    if (char === '\n') {
      current.push(field)
      rows.push(current)
      current = []
      field = ''
      i++
      continue
    }
    field += char
    i++
  }
  // Last field/row
  if (field.length > 0 || current.length > 0) {
    current.push(field)
    rows.push(current)
  }

  if (rows.length === 0) return []
  const headers = rows[0].map((h) => h.trim().toLowerCase())
  return rows.slice(1)
    .filter((r) => r.some((c) => c.trim().length > 0))
    .map((r) => {
      const obj: Record<string, string> = {}
      headers.forEach((h, idx) => {
        if (h) obj[h] = (r[idx] ?? '').trim()
      })
      return obj
    })
}

/** Map flexible header names to our canonical column names. */
const HEADER_ALIASES: Record<string, string> = {
  material: 'material_id',
  material_id: 'material_id',
  material_description: 'material_description',
  description: 'material_description',
  plant: 'plant',
  plant_division: 'division',
  division: 'division',
  sap_division: 'division',
  plant_country: 'plant_country',
  country: 'plant_country',
  plant_city: 'plant_city',
  city: 'plant_city',
  vendor_name: 'vendor_name',
  supplier_name: 'vendor_name',
  supplier: 'vendor_name',
  vendor: 'vendor_name',
  country_of_origin: 'country_of_origin',
  coo: 'country_of_origin',
  std_price_per_unit_usd: 'unit_cost_usd',
  unit_cost_usd: 'unit_cost_usd',
  unit_price: 'unit_cost_usd',
  price: 'unit_cost_usd',
  order_price_per_unit_usd: 'order_price_usd',
  order_price_usd: 'order_price_usd',
  annualized_std_mtl_spend_usd: 'annual_spend_usd',
  annual_spend_usd: 'annual_spend_usd',
  annual_spend: 'annual_spend_usd',
  spend: 'annual_spend_usd',
  annualized_qty_std_uom: 'annual_qty',
  annual_qty: 'annual_qty',
  annual_quantity: 'annual_qty',
  std_uom: 'uom',
  uom: 'uom',
  moq: 'moq',
  minimum_order_quantity: 'moq',
  planned_deliv_time_order: 'lead_time_days',
  lead_time_days: 'lead_time_days',
  lead_time: 'lead_time_days',
  delivery_time: 'lead_time_days',
  planned_deliv_time_std: 'std_lead_time_days',
  std_lead_time_days: 'std_lead_time_days',
  standard_po_qty: 'po_qty',
  po_qty: 'po_qty',
  leader_plant: 'leader_plant',
  leader_division: 'leader_division',
  leader_std_price_usd: 'leader_price_usd',
  leader_price_usd: 'leader_price_usd',
  ftg_opportunity_mm_usd: 'ftg_opportunity_usd',
  ftg_opportunity_usd: 'ftg_opportunity_usd',
  ftg_opportunity: 'ftg_opportunity_usd',
  supplier_count: 'supplier_count',
  coo_count: 'coo_count',
  risk_level: 'risk_level',
  risk: 'risk_level',
  tspec: 'tspec',
  incoterms: 'incoterms',
  procurement_type: 'procurement_type',
}

/** Convert raw parsed CSV rows (with flexible headers) into typed SpendRowPartial objects. */
export function normalizeSpendRows(raw: Record<string, string>[]): SpendRowPartial[] {
  return raw.map((row) => {
    const mapped: Record<string, string> = {}
    for (const [key, value] of Object.entries(row)) {
      const canonical = HEADER_ALIASES[key] ?? key
      if (canonical) mapped[canonical] = value
    }
    const num = (v: string | undefined) => {
      if (!v) return undefined
      const n = Number(v.replace(/[^0-9.\-]/g, ''))
      return isNaN(n) ? undefined : n
    }
    return {
      material_id: mapped.material_id ?? '',
      material_description: mapped.material_description ?? '',
      plant: mapped.plant ?? '',
      division: mapped.division ?? '',
      plant_country: mapped.plant_country ?? '',
      plant_city: mapped.plant_city ?? '',
      vendor_name: mapped.vendor_name ?? '',
      country_of_origin: mapped.country_of_origin ?? '',
      unit_cost_usd: num(mapped.unit_cost_usd),
      order_price_usd: num(mapped.order_price_usd),
      annual_spend_usd: num(mapped.annual_spend_usd),
      annual_qty: num(mapped.annual_qty),
      uom: mapped.uom ?? '',
      moq: num(mapped.moq),
      lead_time_days: num(mapped.lead_time_days),
      std_lead_time_days: num(mapped.std_lead_time_days),
      po_qty: num(mapped.po_qty),
      leader_plant: mapped.leader_plant ?? '',
      leader_division: mapped.leader_division ?? '',
      leader_price_usd: num(mapped.leader_price_usd),
      ftg_opportunity_usd: num(mapped.ftg_opportunity_usd),
      supplier_count: num(mapped.supplier_count),
      coo_count: num(mapped.coo_count),
      risk_level: mapped.risk_level ?? '',
      tspec: mapped.tspec ?? '',
      incoterms: mapped.incoterms ?? '',
      procurement_type: mapped.procurement_type ?? '',
    } as SpendRowPartial
  }).filter((r) => r.material_id && r.plant)
}

/** localStorage persistence — data never leaves the browser. */
const SPEND_KEY = 'sourcing-ai:spend-data'

export function loadSpendData(): SpendRowPartial[] {
  try {
    const raw = localStorage.getItem(SPEND_KEY)
    return raw ? JSON.parse(raw) : []
  } catch {
    return []
  }
}

export function saveSpendData(rows: SpendRowPartial[]): void {
  try {
    localStorage.setItem(SPEND_KEY, JSON.stringify(rows))
  } catch {
    // localStorage quota exceeded — large files
  }
}

export function clearSpendData(): void {
  try {
    localStorage.removeItem(SPEND_KEY)
  } catch {
    // ignore
  }
}

/** Aggregation helpers for the division comparison view. */
export interface MaterialComparison {
  material_id: string
  material_description: string
  rows: SpendRowPartial[]
  leaderPlant: string | null
  leaderPrice: number | null
  maxPrice: number | null
  avgPrice: number | null
  totalSpend: number
  totalFtgOpportunity: number
  supplierCount: number
  cooCount: number
  soleSource: boolean
}

export function groupByMaterial(rows: SpendRowPartial[]): MaterialComparison[] {
  const map = new Map<string, SpendRowPartial[]>()
  for (const row of rows) {
    const key = row.material_id
    if (!map.has(key)) map.set(key, [])
    map.get(key)!.push(row)
  }
  const result: MaterialComparison[] = []
  for (const [materialId, materialRows] of map) {
    const prices = materialRows.map((r) => r.unit_cost_usd).filter((p): p is number => p != null && p > 0)
    const spend = materialRows.reduce((sum, r) => sum + (r.annual_spend_usd ?? 0), 0)
    const leaderRow = materialRows.find((r) => r.leader_plant && r.leader_plant === r.plant)
    const lowestPriceRow = prices.length
      ? materialRows.find((r) => r.unit_cost_usd === Math.min(...prices))
      : undefined
    const leaderPrice = materialRows.find((r) => r.leader_price_usd != null)?.leader_price_usd ?? leaderRow?.unit_cost_usd ?? lowestPriceRow?.unit_cost_usd ?? null
    const leaderPlant = materialRows.find((r) => r.leader_plant)?.leader_plant ?? leaderRow?.plant ?? lowestPriceRow?.plant ?? null
    const ftg = materialRows.reduce((sum, r) => {
      if (r.ftg_opportunity_usd != null) return sum + r.ftg_opportunity_usd
      if (r.unit_cost_usd != null && leaderPrice != null && r.annual_qty != null) {
        return sum + Math.max(0, (r.unit_cost_usd - leaderPrice) * r.annual_qty)
      }
      return sum
    }, 0)
    const suppliers = new Set(materialRows.map((r) => r.vendor_name).filter(Boolean))
    const coos = new Set(materialRows.map((r) => r.country_of_origin).filter(Boolean))
    result.push({
      material_id: materialId,
      material_description: materialRows[0]?.material_description ?? materialId,
      rows: materialRows,
      leaderPlant,
      leaderPrice,
      maxPrice: prices.length ? Math.max(...prices) : null,
      avgPrice: prices.length ? prices.reduce((a, b) => a + b, 0) / prices.length : null,
      totalSpend: spend,
      totalFtgOpportunity: ftg,
      supplierCount: suppliers.size,
      cooCount: coos.size,
      soleSource: suppliers.size === 1,
    })
  }
  return result.sort((a, b) => b.totalSpend - a.totalSpend)
}

/** RFx pre-fill data extracted from spend rows for a given material. */
export interface RfxPreFill {
  targetPrice: number | null
  currentPriceMin: number | null
  currentPriceMax: number | null
  moqMin: number | null
  moqMax: number | null
  leadTimeMin: number | null
  leadTimeMax: number | null
  existingSuppliers: string[]
  incoterms: string[]
  uom: string | null
  annualQtyMin: number | null
  annualQtyMax: number | null
  totalAnnualSpend: number | null
}

export function buildRfxPreFill(rows: SpendRowPartial[]): RfxPreFill {
  const prices = rows.map((r) => r.unit_cost_usd).filter((p): p is number => p != null && p > 0)
  const moqs = rows.map((r) => r.moq).filter((m): m is number => m != null && m > 0)
  const leadTimes = rows.map((r) => r.lead_time_days).filter((l): l is number => l != null && l > 0)
  const suppliers = [...new Set(rows.map((r) => r.vendor_name).filter((name): name is string => Boolean(name)))]
  const incoterms = [...new Set(rows.map((r) => r.incoterms).filter((term): term is string => Boolean(term)))]
  const uoms = [...new Set(rows.map((r) => r.uom).filter((unit): unit is string => Boolean(unit)))]
  const totalSpend = rows.reduce((sum, r) => sum + (r.annual_spend_usd ?? 0), 0)
  const quantities = rows.map((r) => r.annual_qty).filter((q): q is number => q != null && q > 0)
  const leaderPrice = rows.find((r) => r.leader_price_usd)?.leader_price_usd ?? null

  return {
    targetPrice: leaderPrice ?? (prices.length ? Math.min(...prices) : null),
    currentPriceMin: prices.length ? Math.min(...prices) : null,
    currentPriceMax: prices.length ? Math.max(...prices) : null,
    moqMin: moqs.length ? Math.min(...moqs) : null,
    moqMax: moqs.length ? Math.max(...moqs) : null,
    leadTimeMin: leadTimes.length ? Math.min(...leadTimes) : null,
    leadTimeMax: leadTimes.length ? Math.max(...leadTimes) : null,
    existingSuppliers: suppliers,
    incoterms,
    uom: uoms[0] ?? null,
    annualQtyMin: quantities.length ? Math.min(...quantities) : null,
    annualQtyMax: quantities.length ? Math.max(...quantities) : null,
    totalAnnualSpend: totalSpend || null,
  }
}

/** Browser-local context attached to a newly created RFx session. */
export interface RfxSpendContext extends RfxPreFill {
  material_id: string
  material_description: string
}

const RFX_CONTEXT_PREFIX = 'sourcing-ai:rfx-spend-context:'

export function saveRfxContext(sessionId: string, context: RfxSpendContext): void {
  try {
    localStorage.setItem(`${RFX_CONTEXT_PREFIX}${sessionId}`, JSON.stringify(context))
  } catch {
    // Storage quota errors should not block RFx creation.
  }
}

export function getRfxContext(sessionId: string): RfxSpendContext | null {
  try {
    const raw = localStorage.getItem(`${RFX_CONTEXT_PREFIX}${sessionId}`)
    return raw ? JSON.parse(raw) as RfxSpendContext : null
  } catch {
    return null
  }
}

const usd = (value: number) => `$${value.toLocaleString(undefined, { maximumFractionDigits: 2 })}`
const range = (min: number | null, max: number | null, format: (n: number) => string) =>
  min === null ? null : `${format(min)}${max !== null && max !== min ? ` – ${format(max)}` : ''}`

/**
 * Pre-fill only questions for which uploaded data provides evidence. Every answer
 * is explicitly marked as an internal benchmark requiring supplier confirmation.
 */
export function buildRfxAnswers(template: RfpTemplate, context: RfxSpendContext): Record<string, string> {
  const answers: Record<string, string> = {}
  const prefix = `Internal spend benchmark for ${context.material_description || context.material_id} (${context.material_id}). `
  const suffix = ' Please confirm against your quoted offer and operating constraints.'
  for (const section of template.sections) {
    for (const question of section.questions) {
      const text = question.text.toLowerCase()
      let detail = ''
      if (/\bmoq\b|minimum order/.test(text) && context.moqMin !== null) {
        detail = `Current MOQ range across internal plants: ${range(context.moqMin, context.moqMax, (n) => n.toLocaleString())} ${context.uom ?? ''}.`
      } else if (/lead time|delivery time|deliver/.test(text) && context.leadTimeMin !== null) {
        detail = `Current planned lead time range: ${range(context.leadTimeMin, context.leadTimeMax, (n) => `${n} days`)}.`
      } else if (/incoterm|shipping|freight|transport/.test(text) && context.incoterms.length) {
        detail = `Current delivery terms in scope: ${context.incoterms.join(', ')}.`
      } else if (/annual.*(volume|quantity)|volume|demand|quantity/.test(text) && context.annualQtyMin !== null) {
        detail = `Current annual quantity range by plant: ${range(context.annualQtyMin, context.annualQtyMax, (n) => n.toLocaleString())} ${context.uom ?? ''}.`
      } else if (/price|pricing|rate|cost|commercial/.test(text) && context.targetPrice !== null) {
        detail = `Target unit price: ${usd(context.targetPrice)}${context.uom ? ` / ${context.uom}` : ''}; current plant price range: ${range(context.currentPriceMin, context.currentPriceMax, usd) ?? 'not available'}.`
      }
      if (detail) answers[question.id] = `${prefix}${detail}${suffix}`
    }
  }
  return answers
}
