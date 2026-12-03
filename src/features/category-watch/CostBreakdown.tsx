import { useMemo, useState } from 'react'
import { Clock3, Database, FlaskConical, ShieldCheck } from 'lucide-react'
import { useCostBreakdown } from '@/data/hooks'
import { useSession } from '@/data/session'
import type { CategoryRow } from '@/data/types'
import { Card } from '@/shared/ui'

const COLORS = ['#4f21e8', '#7c3aed', '#a78bfa', '#c4b5fd', '#38bdf8', '#f59e0b', '#64748b']

export function CostBreakdown({ category }: { category?: CategoryRow | null }) {
  const session = useSession()
  const query = useCostBreakdown(category?.id)
  const [view, setView] = useState<'percentage' | 'amount'>('percentage')
  const quotes = useMemo(() => query.data ?? [], [query.data])

  if (!category) return null
  const demoCorn = session.status === 'demo' && category.slug === 'corn'

  return (
    <Card className="overflow-hidden">
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-line px-6 py-5">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-brand">Preference-informed analysis</p>
          <h3 className="mt-1 text-xl font-semibold">Supplier quotation cost breakdown</h3>
          <p className="mt-1 max-w-3xl text-sm text-muted">Compare the full landed-cost structure after collecting benchmark preferences—not only the headline unit price.</p>
        </div>
        {quotes.length > 0 && (
          <div className="flex rounded-lg bg-slate-100 p-1">
            <button onClick={() => setView('percentage')} className={`rounded-md px-3 py-1.5 text-sm ${view === 'percentage' ? 'bg-white font-medium shadow-sm' : 'text-muted'}`}>Percentage</button>
            <button onClick={() => setView('amount')} className={`rounded-md px-3 py-1.5 text-sm ${view === 'amount' ? 'bg-white font-medium shadow-sm' : 'text-muted'}`}>USD / MT</button>
          </div>
        )}
      </div>

      {query.isLoading ? (
        <div className="p-10 text-center text-sm text-muted">Loading quotation data…</div>
      ) : quotes.length === 0 ? (
        <div className="flex flex-col items-center px-6 py-10 text-center">
          <span className="flex size-12 items-center justify-center rounded-xl bg-brand-soft text-brand"><Clock3 className="size-6" /></span>
          <h4 className="mt-4 text-lg font-semibold">Under development · 敬请期待</h4>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-muted">
            {demoCorn ? 'The Corn demo dataset is unavailable.' : session.status === 'demo' ? 'The complete illustrative cost breakdown is currently available for Corn only.' : 'No verified supplier quotations are available for this category yet. The production workflow will use actual quote data; no illustrative figures are inserted into your workspace.'}
          </p>
          <div className="mt-4 flex items-center gap-2 rounded-lg bg-slate-50 px-4 py-2 text-xs text-muted"><Database className="size-4" /> supplier_quotes + supplier_quote_costs ready for verified data</div>
        </div>
      ) : (
        <div className="p-6">
          {demoCorn && <div className="mb-5 flex items-start gap-2 rounded-lg bg-amber-50 px-4 py-3 text-sm text-amber-900"><FlaskConical className="mt-0.5 size-4 shrink-0" /><span><b>Demo illustrative data only.</b> These quotations and cost shares demonstrate the workflow and must not be used for sourcing decisions.</span></div>}

          <div className="grid gap-4 lg:grid-cols-3">
            {quotes.map((quote, quoteIndex) => {
              const lowest = quote.unit_price === Math.min(...quotes.map((item) => item.unit_price))
              return (
                <div key={quote.id} className="rounded-xl border border-line p-5">
                  <div className="flex items-center justify-between gap-3">
                    <h4 className="font-semibold">{quote.supplier_name}</h4>
                    {lowest && <span className="rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-medium text-emerald-700">Lowest unit price</span>}
                  </div>
                  <div className="mt-2 text-3xl font-semibold tnum">${quote.unit_price.toFixed(2)}<span className="text-sm font-normal text-muted"> / {quote.unit}</span></div>
                  <div className="mt-4 flex h-3 overflow-hidden rounded-full bg-slate-100" aria-label={`${quote.supplier_name} cost composition`}>
                    {quote.components.map((component, index) => <span key={component.key} style={{ width: `${component.percentage}%`, backgroundColor: COLORS[(index + quoteIndex) % COLORS.length] }} title={`${component.label}: ${component.percentage}%`} />)}
                  </div>
                  <div className="mt-3 text-xs text-muted">Valid {quote.valid_from ?? '—'} to {quote.valid_to ?? '—'}</div>
                </div>
              )
            })}
          </div>

          <div className="mt-6 overflow-x-auto rounded-xl border border-line">
            <table className="w-full min-w-[760px] text-sm">
              <thead className="bg-slate-50 text-left text-xs uppercase tracking-wide text-muted">
                <tr><th className="px-5 py-3 font-medium">Cost component</th>{quotes.map((quote) => <th key={quote.id} className="px-5 py-3 text-right font-medium">{quote.supplier_name}</th>)}</tr>
              </thead>
              <tbody className="divide-y divide-line">
                {Array.from(new Set(quotes.flatMap((quote) => quote.components.map((component) => component.key)))).map((key) => {
                  const sample = quotes[0].components.find((component) => component.key === key) ?? quotes.flatMap((quote) => quote.components).find((component) => component.key === key)
                  return (
                    <tr key={key}>
                      <td className="px-5 py-3 font-medium">{sample?.label ?? key}</td>
                      {quotes.map((quote) => {
                        const component = quote.components.find((item) => item.key === key)
                        return <td key={quote.id} className="px-5 py-3 text-right tnum">{component ? view === 'percentage' ? `${component.percentage.toFixed(1)}%` : component.amount === null ? '—' : `$${component.amount.toFixed(2)}` : '—'}</td>
                      })}
                    </tr>
                  )
                })}
                <tr className="bg-slate-50 font-semibold"><td className="px-5 py-3">Total quoted price</td>{quotes.map((quote) => <td key={quote.id} className="px-5 py-3 text-right tnum">{view === 'percentage' ? '100.0%' : `$${quote.unit_price.toFixed(2)}`}</td>)}</tr>
              </tbody>
            </table>
          </div>
          <p className="mt-4 flex items-center gap-2 text-xs text-muted"><ShieldCheck className="size-4" /> Cost components sum to 100% for each quotation. Percentages and amounts are displayed independently to avoid rounding hidden assumptions.</p>
        </div>
      )}
    </Card>
  )
}
