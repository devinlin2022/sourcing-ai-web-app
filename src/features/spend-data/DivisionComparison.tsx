import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight, Filter, TrendingDown, Upload, Users } from 'lucide-react'
import { useSpendData } from '@/data/spendHooks'
import { groupByMaterial, type MaterialComparison } from '@/data/spendData'
import { Button, Card, EmptyState, Pill, SearchBox } from '@/shared/ui'
import { ModuleBar } from '@/shared/ModuleBar'
import { SpendDataModal } from './SpendDataModal'

export function DivisionComparison() {
  const { data: rows = [] } = useSpendData()
  const materials = useMemo(() => groupByMaterial(rows), [rows])
  const [selectedMaterial, setSelectedMaterial] = useState<MaterialComparison | null>(null)
  const [q, setQ] = useState('')
  const [uploadOpen, setUploadOpen] = useState(false)

  const filtered = materials.filter(
    (m) => m.material_id.toLowerCase().includes(q.toLowerCase()) || m.material_description.toLowerCase().includes(q.toLowerCase()),
  )

  if (!rows.length) {
    return (
      <div>
        <ModuleBar
          module="Division Comparison"
          icon={<TrendingDown className="size-6" />}
          right={<Button onClick={() => setUploadOpen(true)}><Upload className="size-4" /> Upload spend data</Button>}
        />
        <div className="mx-auto max-w-[1500px] px-6 py-10">
          <Card>
            <EmptyState
              title="No spend data uploaded yet"
              subtitle="Download a template, fill it with your procurement data, then upload it to compare suppliers across divisions."
            />
            <div className="flex justify-center pb-8">
              <Button onClick={() => setUploadOpen(true)}><Upload className="size-4" /> Upload spend data</Button>
            </div>
          </Card>
        </div>
        {uploadOpen && <SpendDataModal open={uploadOpen} onClose={() => setUploadOpen(false)} />}
      </div>
    )
  }

  if (selectedMaterial) {
    return (
      <>
        <MaterialDetail
          material={selectedMaterial}
          onBack={() => setSelectedMaterial(null)}
        />
        {uploadOpen && <SpendDataModal open={uploadOpen} onClose={() => setUploadOpen(false)} />}
      </>
    )
  }

  return (
    <div>
      <ModuleBar
        module="Division Comparison"
        icon={<TrendingDown className="size-6" />}
        right={<Button onClick={() => setUploadOpen(true)}><Upload className="size-4" /> Upload spend data</Button>}
      />
      <div className="mx-auto max-w-[1500px] px-6 py-10">
        {/* KPI cards */}
        <div className="mb-8 flex gap-5">
          <div className="w-[300px] rounded-2xl border border-line bg-white p-6 shadow-[0_1px_2px_rgba(15,23,42,0.04)]">
            <div className="text-sm text-muted">Total materials</div>
            <div className="tnum mt-1 text-3xl font-medium text-brand">{materials.length}</div>
          </div>
          <div className="w-[300px] rounded-2xl border border-line bg-white p-6 shadow-[0_1px_2px_rgba(15,23,42,0.04)]">
            <div className="text-sm text-muted">Total spend</div>
            <div className="tnum mt-1 text-3xl font-medium text-brand">${(materials.reduce((s, m) => s + m.totalSpend, 0) / 1e6).toFixed(1)}m</div>
          </div>
          <div className="w-[300px] rounded-2xl border border-line bg-white p-6 shadow-[0_1px_2px_rgba(15,23,42,0.04)]">
            <div className="text-sm text-muted">FTG opportunity</div>
            <div className="tnum mt-1 text-3xl font-medium text-emerald-600">${(materials.reduce((s, m) => s + m.totalFtgOpportunity, 0) / 1e6).toFixed(2)}m</div>
          </div>
        </div>

        <Card>
          <div className="flex flex-wrap items-center justify-between gap-4 px-6 py-5">
            <div className="text-base">
              Displaying <span className="font-semibold">{filtered.length}</span> of <span className="font-semibold">{materials.length}</span> materials
            </div>
            <SearchBox value={q} onChange={(v) => setQ(v)} placeholder="Search material" className="w-72" />
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-y border-line bg-slate-50 text-xs uppercase tracking-wide text-muted">
                  <th className="px-6 py-3 text-left font-medium">Material</th>
                  <th className="px-4 py-3 text-right font-medium">Total spend</th>
                  <th className="px-4 py-3 text-right font-medium">Leader price</th>
                  <th className="px-4 py-3 text-right font-medium">Max price</th>
                  <th className="px-4 py-3 text-right font-medium">Plants</th>
                  <th className="px-4 py-3 text-right font-medium">Suppliers</th>
                  <th className="px-4 py-3 text-right font-medium">FTG opp.</th>
                  <th className="px-4 py-3 text-center font-medium">Risk</th>
                  <th className="px-4 py-3"></th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((m) => {
                  const gapPct = m.leaderPrice && m.maxPrice && m.leaderPrice > 0
                    ? ((m.maxPrice - m.leaderPrice) / m.leaderPrice * 100).toFixed(0)
                    : null
                  return (
                    <tr key={m.material_id} className="border-b border-line hover:bg-slate-50">
                      <td className="px-6 py-3">
                        <div className="font-medium">{m.material_description || m.material_id}</div>
                        <div className="text-xs text-muted">{m.material_id}</div>
                      </td>
                      <td className="tnum px-4 py-3 text-right">${(m.totalSpend / 1e6).toFixed(2)}m</td>
                      <td className="tnum px-4 py-3 text-right text-emerald-600">{m.leaderPrice ? `$${m.leaderPrice.toFixed(2)}` : '—'}</td>
                      <td className="tnum px-4 py-3 text-right">{m.maxPrice ? `$${m.maxPrice.toFixed(2)}` : '—'}</td>
                      <td className="tnum px-4 py-3 text-right">{m.rows.length}</td>
                      <td className="tnum px-4 py-3 text-right">{m.supplierCount || '—'}</td>
                      <td className="tnum px-4 py-3 text-right">{m.totalFtgOpportunity ? `$${(m.totalFtgOpportunity / 1e6).toFixed(3)}m` : '—'}</td>
                      <td className="px-4 py-3 text-center">
                        {m.soleSource ? <Pill tone="amber">Sole source</Pill> : <Pill tone="green">Multi</Pill>}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <button onClick={() => setSelectedMaterial(m)} className="inline-flex items-center gap-1 text-sm font-medium text-link hover:underline">
                          Compare <ArrowRight className="size-3.5" />
                        </button>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        </Card>
      </div>
      {uploadOpen && <SpendDataModal open={uploadOpen} onClose={() => setUploadOpen(false)} />}
    </div>
  )
}

function MaterialDetail({ material, onBack }: { material: MaterialComparison; onBack: () => void }) {
  const [divFilter, setDivFilter] = useState<string>('all')
  const [costSort, setCostSort] = useState<'asc' | 'desc' | null>(null)
  const [maxCost, setMaxCost] = useState('')
  const [maxMoq, setMaxMoq] = useState('')
  const [maxLeadTime, setMaxLeadTime] = useState('')

  const divisions = [...new Set(material.rows.map((r) => r.division).filter(Boolean))].sort()
  const filtered = material.rows.filter((r) =>
    (divFilter === 'all' || r.division === divFilter) &&
    (!maxCost || (r.unit_cost_usd ?? Infinity) <= Number(maxCost)) &&
    (!maxMoq || (r.moq ?? Infinity) <= Number(maxMoq)) &&
    (!maxLeadTime || (r.lead_time_days ?? Infinity) <= Number(maxLeadTime)),
  )
  const sorted = costSort === 'asc'
    ? [...filtered].sort((a, b) => (a.unit_cost_usd ?? Infinity) - (b.unit_cost_usd ?? Infinity))
    : costSort === 'desc'
      ? [...filtered].sort((a, b) => (b.unit_cost_usd ?? -Infinity) - (a.unit_cost_usd ?? -Infinity))
      : filtered

  return (
    <div>
      <ModuleBar
        module="Division Comparison"
        icon={<TrendingDown className="size-6" />}
        crumbs={[{ label: material.material_description || material.material_id, strong: true }]}
        right={<Button variant="outline" onClick={onBack}>← Back to list</Button>}
      />
      <div className="mx-auto max-w-[1500px] px-6 py-8 space-y-6">
        {/* Material header */}
        <Card className="p-6">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <h2 className="text-xl font-semibold tracking-tight">{material.material_description || material.material_id}</h2>
              <p className="mt-1 text-sm text-muted">Material ID: {material.material_id}</p>
            </div>
            <div className="flex gap-3">
              <div className="rounded-lg bg-slate-50 px-4 py-2 text-sm">
                <span className="text-muted">Leader plant: </span>
                <span className="font-medium text-emerald-600">{material.leaderPlant ?? '—'}</span>
              </div>
              {material.leaderPrice && (
                <div className="rounded-lg bg-emerald-50 px-4 py-2 text-sm">
                  <span className="text-muted">Leader price: </span>
                  <span className="font-medium text-emerald-700">${material.leaderPrice.toFixed(2)}</span>
                </div>
              )}
            </div>
          </div>
        </Card>

        {/* Insight cards */}
        <div className="grid gap-4 sm:grid-cols-3">
          <Card className="p-5">
            <div className="flex items-center gap-2 text-sm text-muted"><TrendingDown className="size-4" /> FTG opportunity</div>
            <div className="tnum mt-2 text-2xl font-medium text-emerald-600">
              {material.totalFtgOpportunity ? `$${(material.totalFtgOpportunity / 1e6).toFixed(3)}m` : '—'}
            </div>
            <p className="mt-1 text-xs text-muted">Savings from consolidating to leader plant price</p>
          </Card>
          <Card className="p-5">
            <div className="flex items-center gap-2 text-sm text-muted"><Users className="size-4" /> Supplier concentration</div>
            <div className="tnum mt-2 text-2xl font-medium text-brand">{material.supplierCount} suppliers</div>
            <p className="mt-1 text-xs text-muted">{material.cooCount} countries of origin · {material.soleSource ? 'Sole source risk' : 'Multi-sourced'}</p>
          </Card>
          <Card className="p-5">
            <div className="text-sm text-muted">Price range</div>
            <div className="tnum mt-2 text-2xl font-medium text-brand">
              {material.leaderPrice && material.maxPrice ? `$${material.leaderPrice.toFixed(2)} – $${material.maxPrice.toFixed(2)}` : '—'}
            </div>
            <p className="mt-1 text-xs text-muted">
              {material.leaderPrice && material.maxPrice && material.leaderPrice > 0
                ? `${((material.maxPrice - material.leaderPrice) / material.leaderPrice * 100).toFixed(0)}% gap across plants`
                : 'Insufficient data'}
            </p>
          </Card>
        </div>

        {/* Comparison table */}
        <Card>
          <div className="flex flex-wrap items-center justify-between gap-4 px-6 py-4">
            <div className="flex flex-wrap items-center gap-3">
              <Filter className="size-4 text-muted" />
              <select
                aria-label="Filter by division"
                value={divFilter}
                onChange={(e) => setDivFilter(e.target.value)}
                className="h-9 rounded-lg border border-line bg-white px-3 text-sm"
              >
                <option value="all">All divisions</option>
                {divisions.map((d) => <option key={d} value={d}>{d}</option>)}
              </select>
              <input aria-label="Maximum unit cost" type="number" min="0" value={maxCost} onChange={(e) => setMaxCost(e.target.value)} placeholder="Max cost" className="h-9 w-28 rounded-lg border border-line px-3 text-sm" />
              <input aria-label="Maximum MOQ" type="number" min="0" value={maxMoq} onChange={(e) => setMaxMoq(e.target.value)} placeholder="Max MOQ" className="h-9 w-28 rounded-lg border border-line px-3 text-sm" />
              <input aria-label="Maximum lead time" type="number" min="0" value={maxLeadTime} onChange={(e) => setMaxLeadTime(e.target.value)} placeholder="Max days" className="h-9 w-28 rounded-lg border border-line px-3 text-sm" />
              {(maxCost || maxMoq || maxLeadTime || divFilter !== 'all') && <button onClick={() => { setMaxCost(''); setMaxMoq(''); setMaxLeadTime(''); setDivFilter('all') }} className="text-xs font-medium text-link hover:underline">Clear filters</button>}
            </div>
            <div className="flex items-center gap-2 text-sm">
              <button
                onClick={() => setCostSort(costSort === 'asc' ? null : 'asc')}
                className={`rounded-lg px-3 py-1.5 text-xs font-medium ${costSort === 'asc' ? 'bg-brand text-white' : 'bg-slate-100 text-muted hover:bg-slate-200'}`}
              >
                Cost ↑
              </button>
              <button
                onClick={() => setCostSort(costSort === 'desc' ? null : 'desc')}
                className={`rounded-lg px-3 py-1.5 text-xs font-medium ${costSort === 'desc' ? 'bg-brand text-white' : 'bg-slate-100 text-muted hover:bg-slate-200'}`}
              >
                Cost ↓
              </button>
            </div>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-y border-line bg-slate-50 text-xs uppercase tracking-wide text-muted">
                  <th className="px-4 py-3 text-left font-medium">Plant</th>
                  <th className="px-4 py-3 text-left font-medium">Division</th>
                  <th className="px-4 py-3 text-left font-medium">Country</th>
                  <th className="px-4 py-3 text-left font-medium">Supplier</th>
                  <th className="px-4 py-3 text-right font-medium">Unit cost</th>
                  <th className="px-4 py-3 text-right font-medium">MOQ</th>
                  <th className="px-4 py-3 text-right font-medium">Lead time</th>
                  <th className="px-4 py-3 text-right font-medium">Annual spend</th>
                  <th className="px-4 py-3 text-center font-medium">Gap</th>
                </tr>
              </thead>
              <tbody>
                {sorted.map((row, idx) => {
                  const isLeader = row.plant === material.leaderPlant || row.leader_plant === row.plant
                  const gapPct = !isLeader && material.leaderPrice && row.unit_cost_usd && material.leaderPrice > 0
                    ? ((row.unit_cost_usd - material.leaderPrice) / material.leaderPrice * 100)
                    : null
                  return (
                    <tr key={`${row.plant}-${idx}`} className={`border-b border-line ${isLeader ? 'bg-emerald-50/40' : 'hover:bg-slate-50'}`}>
                      <td className="px-4 py-3 font-medium">{row.plant}</td>
                      <td className="px-4 py-3">{row.division || '—'}</td>
                      <td className="px-4 py-3 text-muted">{row.plant_country || '—'}</td>
                      <td className="px-4 py-3">{row.vendor_name || '—'}</td>
                      <td className="tnum px-4 py-3 text-right font-medium">{row.unit_cost_usd ? `$${row.unit_cost_usd.toFixed(2)}` : '—'}</td>
                      <td className="tnum px-4 py-3 text-right">{row.moq ? row.moq.toLocaleString() : '—'}</td>
                      <td className="tnum px-4 py-3 text-right">{row.lead_time_days ? `${row.lead_time_days}d` : '—'}</td>
                      <td className="tnum px-4 py-3 text-right">{row.annual_spend_usd ? `$${(row.annual_spend_usd / 1e6).toFixed(2)}m` : '—'}</td>
                      <td className="px-4 py-3 text-center">
                        {isLeader ? (
                          <Pill tone="green">Leader</Pill>
                        ) : gapPct !== null ? (
                          <span className={`text-xs font-medium ${gapPct > 50 ? 'text-red-600' : gapPct > 20 ? 'text-amber-600' : 'text-slate-600'}`}>
                            +{gapPct.toFixed(0)}%
                          </span>
                        ) : '—'}
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        </Card>

        {/* Action: launch RFx */}
        <div className="flex justify-end">
          <Link to={`/rfx/new?material=${encodeURIComponent(material.material_id)}`}>
            <Button>
              Launch RFx with pre-filled data <ArrowRight className="size-4" />
            </Button>
          </Link>
        </div>
      </div>
    </div>
  )
}
