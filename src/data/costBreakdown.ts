import type { QuoteCostComponent, SupplierQuoteBreakdown } from './types'

const LABELS: Record<string, string> = {
  raw_material: 'Raw material',
  processing: 'Conversion & processing',
  energy: 'Energy & utilities',
  packaging: 'Packaging',
  freight: 'Freight & logistics',
  duties: 'Duties & tariffs',
  margin: 'Overhead & supplier margin',
}

function quote(
  supplierId: string,
  supplierName: string,
  unitPrice: number,
  percentages: Record<string, number>,
): SupplierQuoteBreakdown {
  const components: QuoteCostComponent[] = Object.entries(percentages).map(([key, percentage]) => ({
    key,
    label: LABELS[key],
    percentage,
    amount: Number(((unitPrice * percentage) / 100).toFixed(2)),
  }))
  const total = components.reduce((sum, item) => sum + item.percentage, 0)
  if (Math.abs(total - 100) > 0.001) throw new Error(`${supplierName} cost breakdown must total 100%, received ${total}%`)
  return {
    id: `demo-quote-${supplierId}`,
    supplier_id: supplierId,
    supplier_name: supplierName,
    currency: 'USD',
    unit: 'MT',
    unit_price: unitPrice,
    valid_from: '2026-11-01',
    valid_to: '2026-12-31',
    source: 'Demo illustrative quotation',
    components,
  }
}

// 仅供 Demo：明确标注为示例报价，不进入 Supabase 正式报价表。
export const CORN_QUOTES: SupplierQuoteBreakdown[] = [
  quote('sup-cargill', 'Cargill', 486, { raw_material: 60, processing: 11, energy: 5, packaging: 4, freight: 8, duties: 3, margin: 9 }),
  quote('sup-adm', 'ADM', 472, { raw_material: 61, processing: 12, energy: 5, packaging: 4, freight: 7, duties: 2, margin: 9 }),
  quote('sup-bunge', 'Bunge', 495, { raw_material: 62, processing: 10, energy: 5, packaging: 4, freight: 9, duties: 3, margin: 7 }),
]
