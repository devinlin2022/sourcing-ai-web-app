import { useMemo } from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight, ShieldAlert, TrendingDown, Users } from 'lucide-react'
import { useSpendData } from '@/data/spendHooks'
import { groupByMaterial } from '@/data/spendData'
import { Card, Pill } from '@/shared/ui'

export function SpendDiscoveryInsights({ product }: { product: string }) {
  const { data: rows = [] } = useSpendData()
  const insights = useMemo(() => {
    const query = product.trim().toLowerCase()
    const all = groupByMaterial(rows)
    const materials = query
      ? all.filter((m) => `${m.material_id} ${m.material_description}`.toLowerCase().includes(query))
      : all
    const highRisk = materials.filter((m) => m.rows.some((r) => ['h', 'hh', 'high', 'med_high'].includes((r.risk_level ?? '').toLowerCase())))
    return {
      materials,
      soleSource: materials.filter((m) => m.soleSource),
      highRisk,
      ftg: materials.reduce((sum, m) => sum + m.totalFtgOpportunity, 0),
      spend: materials.reduce((sum, m) => sum + m.totalSpend, 0),
    }
  }, [rows, product])

  if (!rows.length) return null
  const ranked = [...insights.materials].sort((a, b) => b.totalFtgOpportunity - a.totalFtgOpportunity).slice(0, 5)

  return (
    <Card className="mt-6 p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-xl font-semibold tracking-tight">Internal spend signals</h2>
          <p className="mt-1 text-sm text-muted">
            {product.trim() ? `${insights.materials.length} uploaded material${insights.materials.length === 1 ? '' : 's'} matching “${product.trim()}”` : 'Upload a product name above to match your internal spend signals.'}
          </p>
        </div>
        <Link to="/division-comparison" className="inline-flex items-center gap-1 text-sm font-medium text-link hover:underline">Compare divisions <ArrowRight className="size-4" /></Link>
      </div>

      <div className="mt-5 grid gap-4 sm:grid-cols-3">
        <div className="rounded-xl bg-slate-50 p-4">
          <div className="flex items-center gap-2 text-xs text-muted"><Users className="size-4" /> Sole-source materials</div>
          <div className="tnum mt-2 text-2xl font-medium">{insights.soleSource.length}</div>
          <p className="mt-1 text-xs text-muted">Candidates for second-supplier discovery</p>
        </div>
        <div className="rounded-xl bg-slate-50 p-4">
          <div className="flex items-center gap-2 text-xs text-muted"><ShieldAlert className="size-4" /> Elevated-risk materials</div>
          <div className="tnum mt-2 text-2xl font-medium">{insights.highRisk.length}</div>
          <p className="mt-1 text-xs text-muted">Based on your uploaded risk_level column</p>
        </div>
        <div className="rounded-xl bg-slate-50 p-4">
          <div className="flex items-center gap-2 text-xs text-muted"><TrendingDown className="size-4" /> FTG opportunity</div>
          <div className="tnum mt-2 text-2xl font-medium text-emerald-600">${(insights.ftg / 1e6).toFixed(2)}m</div>
          <p className="mt-1 text-xs text-muted">Potential value from closing leader-price gaps</p>
        </div>
      </div>

      {ranked.length > 0 && (
        <div className="mt-5 overflow-hidden rounded-xl border border-line">
          <div className="border-b border-line bg-slate-50 px-4 py-3 text-sm font-medium">Priority discovery opportunities</div>
          <div className="divide-y divide-line">
            {ranked.map((m) => {
              const elevated = m.rows.some((r) => ['h', 'hh', 'high', 'med_high'].includes((r.risk_level ?? '').toLowerCase()))
              return (
                <div key={m.material_id} className="flex flex-wrap items-center gap-3 px-4 py-3 text-sm">
                  <div className="min-w-0 flex-1">
                    <div className="truncate font-medium">{m.material_description || m.material_id}</div>
                    <div className="mt-0.5 text-xs text-muted">{m.rows.length} plants · {m.supplierCount} suppliers · ${(m.totalSpend / 1e6).toFixed(2)}m spend</div>
                  </div>
                  {m.soleSource && <Pill tone="amber">Sole source</Pill>}
                  {elevated && <Pill tone="rose">Elevated risk</Pill>}
                  <span className="tnum text-sm font-medium text-emerald-600">{m.totalFtgOpportunity ? `$${(m.totalFtgOpportunity / 1e6).toFixed(3)}m opportunity` : 'No price gap'}</span>
                </div>
              )
            })}
          </div>
        </div>
      )}
    </Card>
  )
}
