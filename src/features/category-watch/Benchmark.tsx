import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { ArrowRight, ChevronRight, Lock, Layers } from 'lucide-react'
import { useBenchmarks, useCategory, useFeature, useSaveBenchmark } from '@/data/hooks'
import { NOT_BUILT, benchOf } from '@/data/repo'
import type { BenchmarkKey } from '@/data/types'
import { cn } from '@/shared/lib'
import { Button, Card } from '@/shared/ui'
import { ModuleBar } from '@/shared/ModuleBar'
import { CostBreakdown } from './CostBreakdown'

/* ---------- 分组与指标定义 ---------- */
type Group = { id: string; label: string; keys: BenchmarkKey[]; planFeature?: string }

const GROUPS: Group[] = [
  {
    id: 'cost-optimization',
    label: 'Cost Optimization',
    keys: ['price_per_unit_competitiveness', 'inventory_control', 'minimum_order_quantity', 'specification_leanness', 'payment_terms'],
  },
  { id: 'risk-mitigation', label: 'Risk Mitigation', keys: ['financial_risk', 'sanctions', 'ames', 'geopolitical_risk'], planFeature: 'risk_mitigation' },
  { id: 'strategy-flexibility', label: 'Category Strategy & Flexibility', keys: ['contract_flexibility', 'supplier_concentration'] },
]

export const KEY_LABEL: Record<BenchmarkKey, string> = {
  price_per_unit_competitiveness: 'Price per unit competitiveness',
  specification_leanness: 'Specification leanness',
  minimum_order_quantity: 'Minimum order quantity',
  inventory_control: 'Inventory control',
  payment_terms: 'Payment terms',
  financial_risk: 'Financial risk',
  sanctions: 'Sanctions',
  ames: 'AMES',
  geopolitical_risk: 'Geopolitical risk',
  contract_flexibility: 'Contract flexibility',
  supplier_concentration: 'Supplier concentration',
}

type Q =
  | { kind: 'slider'; text: string; sub?: string; min: number; max: number; step: number; unit: string; score: (v: number) => number }
  | { kind: 'choice'; text: string; sub?: string; options: string[]; score: (v: number) => number }

const QUESTIONS: Record<BenchmarkKey, Q[]> = {
  price_per_unit_competitiveness: [
    { kind: 'slider', text: 'What is your current price per unit versus the market index?', sub: 'Negative = below index', min: -30, max: 30, step: 1, unit: '% vs index', score: (v) => 10 - ((v + 30) / 60) * 10 },
    { kind: 'choice', text: 'How many qualified suppliers bid on your last RFQ?', options: ['1', '2', '3-4', '5+'], score: (i) => [2, 5, 7.5, 10][i] },
    { kind: 'slider', text: 'What share of spend is on index-linked contracts?', unit: '%', min: 0, max: 100, step: 5, score: (v) => 5 + (v / 100) * 5 },
  ],
  specification_leanness: [
    { kind: 'slider', text: 'How many grades or variants do you source in this category?', unit: 'Grades', min: 1, max: 12, step: 1, score: (v) => 10 - ((v - 1) / 11) * 8 },
    { kind: 'slider', text: 'What share of specifications exceed industry standard?', unit: '%', min: 0, max: 100, step: 5, score: (v) => 10 - (v / 100) * 8 },
    { kind: 'choice', text: 'When were specifications last rationalized?', options: ['This year', '1-2 years ago', '3+ years ago', 'Never'], score: (i) => [10, 7, 4, 1][i] },
  ],
  minimum_order_quantity: [
    { kind: 'slider', text: 'What is the typical MOQ relative to your monthly demand?', unit: '% of demand', min: 0, max: 100, step: 5, score: (v) => 10 - (v / 100) * 8 },
    { kind: 'choice', text: 'Can suppliers split MOQ across deliveries?', options: ['Always', 'Usually', 'Sometimes', 'Never'], score: (i) => [10, 7.5, 5, 2][i] },
    { kind: 'slider', text: 'What inventory do you hold because of MOQ?', unit: 'Weeks', min: 0, max: 12, step: 1, score: (v) => 10 - (v / 12) * 8 },
  ],
  inventory_control: [
    { kind: 'slider', text: 'How much inventory do you hold at your location?', unit: 'Weeks', min: 0, max: 12, step: 1, score: (v) => 10 - (v / 12) * 8 },
    { kind: 'slider', text: 'What is your forecast accuracy for this category?', unit: '%', min: 0, max: 100, step: 5, score: (v) => (v / 100) * 10 },
    { kind: 'choice', text: 'Which replenishment model do you run?', options: ['VMI / auto-replenish', 'Reorder point', 'MRP monthly', 'Manual'], score: (i) => [10, 7.5, 5, 2][i] },
  ],
  payment_terms: [
    { kind: 'choice', text: 'What are your standard payment terms?', options: ['Prepaid', 'Net 15', 'Net 30', 'Net 45', 'Net 60+'], score: (i) => [1, 3.5, 5.5, 8, 10][i] },
    { kind: 'slider', text: 'What share of spend is on early-payment discounts?', unit: '%', min: 0, max: 100, step: 5, score: (v) => 5 + (v / 100) * 5 },
    { kind: 'choice', text: 'Do you offer supply-chain finance to suppliers?', options: ['Yes, to all', 'Yes, to some', 'No'], score: (i) => [10, 7, 4][i] },
  ],
  financial_risk: [
    { kind: 'slider', text: 'What share of spend is with suppliers rated below investment grade?', unit: '%', min: 0, max: 100, step: 5, score: (v) => 10 - (v / 100) * 10 },
    { kind: 'choice', text: 'How many suppliers failed a financial screen last year?', options: ['0', '1', '2-3', '4+'], score: (i) => [10, 7, 4, 1][i] },
    { kind: 'slider', text: 'What is your largest supplier exposure to a single category?', unit: '%', min: 0, max: 100, step: 5, score: (v) => 10 - (v / 100) * 7 },
  ],
  sanctions: [
    { kind: 'choice', text: 'Are any suppliers in sanctioned regions?', options: ['No', 'Under review', 'Yes'], score: (i) => [10, 5, 0][i] },
    { kind: 'slider', text: 'Share of spend in elevated-risk countries', unit: '%', min: 0, max: 100, step: 5, score: (v) => 10 - (v / 100) * 9 },
    { kind: 'choice', text: 'When was the last sanctions screening run?', options: ['This month', 'This quarter', 'This year', 'Over a year ago'], score: (i) => [10, 7.5, 4, 1][i] },
  ],
  ames: [
    { kind: 'choice', text: 'Are Alternative Market Entry Strategies documented for key suppliers?', options: ['All', 'Most', 'Some', 'None'], score: (i) => [10, 7.5, 4, 1][i] },
    { kind: 'slider', text: 'Share of spend covered by AMES', unit: '%', min: 0, max: 100, step: 5, score: (v) => (v / 100) * 10 },
    { kind: 'choice', text: 'How often are AMES reviewed?', options: ['Quarterly', 'Yearly', 'Rarely', 'Never'], score: (i) => [10, 7, 3, 1][i] },
  ],
  geopolitical_risk: [
    { kind: 'slider', text: 'Share of spend sourced from high geopolitical risk regions', unit: '%', min: 0, max: 100, step: 5, score: (v) => 10 - (v / 100) * 9 },
    { kind: 'choice', text: 'Do you have dual sourcing for critical items?', options: ['Yes, all', 'Most', 'Some', 'No'], score: (i) => [10, 7.5, 4, 1][i] },
    { kind: 'slider', text: 'Logistics spend exposed to conflict-affected routes', unit: '%', min: 0, max: 100, step: 5, score: (v) => 10 - (v / 100) * 8 },
  ],
  contract_flexibility: [
    { kind: 'choice', text: 'What share of contracts allow volume flex ±20%?', options: ['All', 'Most', 'Some', 'None'], score: (i) => [10, 7.5, 4, 1][i] },
    { kind: 'slider', text: 'Average remaining contract duration', unit: 'Months', min: 0, max: 36, step: 1, score: (v) => 10 - Math.abs(v - 12) / 24 * 6 },
    { kind: 'choice', text: 'Do contracts include price-review clauses?', options: ['All', 'Most', 'Some', 'None'], score: (i) => [10, 7.5, 4, 1][i] },
  ],
  supplier_concentration: [
    { kind: 'slider', text: 'Share of category spend with your top supplier', unit: '%', min: 0, max: 100, step: 5, score: (v) => 10 - (v / 100) * 9 },
    { kind: 'slider', text: 'Number of qualified suppliers in this category', unit: 'Suppliers', min: 1, max: 20, step: 1, score: (v) => Math.min(10, 3 + (v / 20) * 7) },
    { kind: 'choice', text: 'Is there a documented exit plan for strategic suppliers?', options: ['Yes, all', 'Most', 'Some', 'None'], score: (i) => [10, 7.5, 4, 1][i] },
  ],
}

export function scoreAnswer(q: Q, v: number | string) {
  if (q.kind === 'slider') return q.score(Number(v))
  const index = typeof v === 'number' ? v : q.options.indexOf(String(v))
  return index >= 0 && index < q.options.length ? q.score(index) : 0
}

/* =============================== Benchmark 详情页 =============================== */
export function BenchmarkDetail() {
  const { slug, group } = useParams()
  const navigate = useNavigate()
  const { data: category } = useCategory(slug)
  const { data: state } = useBenchmarks(category?.id)
  const riskAllowed = useFeature('risk_mitigation')
  const current = GROUPS.find((g) => g.id === group) ?? GROUPS[0]

  return (
    <div>
      <ModuleBar
        icon={<Layers className="size-6" />}
        module="Category Watch"
        crumbs={[
          { label: category?.name ?? '…', strong: true },
          { label: `NAICS Code: ${category?.naics ?? '--'}` },
          { label: `UNSPSC Code: ${category?.unspc ?? '--'}` },
          { label: 'Benchmark', strong: true },
          { label: current.label, strong: true },
        ]}
      />
      <div className="mx-auto max-w-[1500px] space-y-8 px-6 py-10">
        {GROUPS.map((g) => {
          const locked = g.planFeature ? !riskAllowed : false
          const active = g.id === current.id
          const built = g.keys.filter((k) => benchOf(state, k).built)
          const avg = built.length ? built.reduce((s, k) => s + (benchOf(state, k).score ?? 0), 0) / built.length : null
          const scores = built.map((k) => (benchOf(state, k).score ?? 0))
          const anyScore = scores.length ? (scores.reduce((a, b) => a + b, 0) / scores.length).toFixed(1) : '--'
          return (
            <Card key={g.id} className={cn('overflow-hidden', !active && 'opacity-90')}>
              <div className="grid lg:grid-cols-[300px_1fr]">
                <div className={cn('border-r border-line p-8', !active && 'opacity-50')}>
                  <h2 className="text-lg font-semibold tracking-wide">{g.label.toUpperCase()}</h2>
                  <div className={cn('mt-3 flex items-center gap-3 text-4xl font-light', avg === null && 'text-slate-300')}>
                    <span className="tnum">{anyScore}</span>
                    <span className="text-2xl text-muted">/10</span>
                  </div>
                  {built.length > 0 && (
                    <ul className="mt-4 space-y-1 text-sm text-muted">
                      {g.keys.map((k) => (
                        <li key={k} className="flex justify-between">
                          <span>{KEY_LABEL[k]}</span>
                          <span className="tnum">{benchOf(state, k).built ? benchOf(state, k).score?.toFixed(1) : '--'}</span>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
                <div>
                  {/* 指标 tabs */}
                  <div className="flex items-center border-b border-line px-6">
                    <div className="flex flex-1 gap-8 overflow-x-auto">
                      {g.keys.map((k, i) => {
                        const b = benchOf(state, k)
                        return (
                          <Link
                            key={k}
                            to={`/category-watch/${slug}/benchmark/${g.id}/build`}
                            className={cn('flex items-center gap-2 whitespace-nowrap border-b-2 py-4 text-sm font-medium', i === 0 ? 'border-ink text-ink' : 'border-transparent text-muted hover:text-ink')}
                          >
                            {KEY_LABEL[k].toUpperCase()}
                            <span className={cn('rounded-full px-1.5 text-[11px]', b.built ? 'bg-emerald-100 text-emerald-700' : 'bg-slate-200 text-slate-500')}>
                              {b.built ? b.score?.toFixed(1) : <Lock className="size-3" />}
                            </span>
                          </Link>
                        )
                      })}
                    </div>
                    <Link to={`/category-watch/${slug}/benchmark/${g.id}/build`} className="ml-4 text-brand hover:opacity-80"><ArrowRight className="size-6" /></Link>
                  </div>
                  <div className="flex min-h-64 flex-col items-center justify-center gap-5 p-8">
                    {locked ? (
                      <>
                        <p className="text-sm text-muted">You don't have the required permissions with your current plan.</p>
                        <Button variant="outline">Contact Support</Button>
                      </>
                    ) : built.length === 0 ? (
                      <>
                        <p className="text-sm italic text-muted">Finish building the benchmark to see where you rank.</p>
                        <Link to={`/category-watch/${slug}/benchmark/${g.id}/build`}><Button variant="outline" className="uppercase tracking-wide text-link">Build this benchmark</Button></Link>
                      </>
                    ) : (
                      <>
                        <p className="text-sm text-muted">You rank #{benchOf(state, built[0]).rank ?? '–'} of {benchOf(state, built[0]).peers ?? '–'} peers on {KEY_LABEL[built[0]]}.</p>
                        <Link to={`/category-watch/${slug}/benchmark/${g.id}/build`}><Button variant="outline" className="uppercase tracking-wide text-link">Rebuild this benchmark</Button></Link>
                      </>
                    )}
                  </div>
                </div>
              </div>
            </Card>
          )
        })}
        {current.id === 'cost-optimization' && <CostBreakdown category={category} />}
        <Link to={`/category-watch/${slug}#benchmarking`} className="inline-flex items-center gap-1 text-sm text-link hover:underline">
          <ChevronRight className="size-4 rotate-180" /> Back to {category?.name ?? 'category'}
        </Link>
      </div>
    </div>
  )
}

/* =============================== 全屏深色向导 =============================== */
export function BenchmarkWizard() {
  const { slug, group } = useParams()
  const navigate = useNavigate()
  const { data: category } = useCategory(slug)
  const save = useSaveBenchmark()
  const g = GROUPS.find((x) => x.id === group) ?? GROUPS[0]
  // 从尚未构建的第一个指标开始
  const { data: state } = useBenchmarks(category?.id)
  const keys = g.keys
  const [keyIdx, setKeyIdx] = useState(0)
  const key = keys[keyIdx]
  const questions = QUESTIONS[key]
  const [qIdx, setQIdx] = useState(0)
  const [answers, setAnswers] = useState<Record<string, number | string>>({})
  const [done, setDone] = useState(false)
  const [finalScore, setFinalScore] = useState(0)
  const [formError, setFormError] = useState('')

  // 基准数据异步到达后，跳到第一个尚未构建的指标
  useEffect(() => {
    if (state) setKeyIdx(Math.max(0, keys.findIndex((k) => !benchOf(state, k).built)))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state])
  const q = questions[qIdx]
  const value = answers[`${key}-${qIdx}`]
  const isLastKey = keyIdx === keys.length - 1

  const finishKey = () => {
    const scores = questions.map((qq, i) => {
      const a = answers[`${key}-${i}`]
      return a === undefined ? null : scoreAnswer(qq, a)
    })
    const got = scores.filter((s): s is number => s !== null)
    if (!got.length) {
      setFormError('Answer at least one question for this factor before building its score.')
      return
    }
    setFormError('')
    const score = Math.round((got.reduce((a, b) => a + b, 0) / got.length) * 10) / 10
    const answerPayload = Object.fromEntries(questions.map((question, index) => [`q${index + 1}`, {
      question: question.text,
      value: answers[`${key}-${index}`] ?? null,
      skipped: answers[`${key}-${index}`] === undefined,
    }]))
    save.mutate([category!.id, key, { built: true, score, rank: null, peers: null }, answerPayload], {
      onSuccess: () => {
        if (isLastKey) {
          const groupScore = keys.reduce((sum, item) => sum + (item === key ? score : benchOf(state, item).score ?? 0), 0) / keys.length
          setFinalScore(groupScore)
          setDone(true)
        } else {
          setKeyIdx(keyIdx + 1)
          setQIdx(0)
        }
      },
    })
  }

  const next = () => {
    if (qIdx < questions.length - 1) setQIdx(qIdx + 1)
    else finishKey()
  }
  const skip = () => {
    if (qIdx < questions.length - 1) setQIdx(qIdx + 1)
    else finishKey()
  }

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && navigate(`/category-watch/${slug}/benchmark/${g.id}`)
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [navigate, slug, g.id])

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-plum text-white">
      <div className="mx-auto flex min-h-full w-full max-w-5xl flex-col px-8 py-6">
        <div className="text-center">
          <h1 className="text-3xl font-bold tracking-tight">{category?.name ?? ''}</h1>
          <p className="mt-2 text-2xl font-light">{g.label}: {KEY_LABEL[key]}</p>
        </div>
        <div className="mt-5 h-0.5 w-full bg-white/90" />
        {!done && <div className="mt-3 flex items-center justify-between text-xs uppercase tracking-[0.16em] text-white/65"><span>Factor {keyIdx + 1} of {keys.length}</span><span>Question {qIdx + 1} of {questions.length}</span></div>}

        {done ? (
          <div className="flex flex-1 flex-col items-center justify-center py-16 text-center">
            <div className="text-2xl font-semibold">Benchmark built</div>
            <div className="tnum mt-3 text-6xl font-semibold">{finalScore.toFixed(1)}<span className="text-3xl font-light text-white/70">/10</span></div>
            <p className="mt-2 text-white/80">{g.label} is complete. Your scores are now visible on the benchmark page.</p>
            <Button variant="accent" className="mt-8" onClick={() => navigate(`/category-watch/${slug}/benchmark/${g.id}`)}>Back to benchmark</Button>
          </div>
        ) : (
          <>
            <div className="flex flex-1 flex-col items-center justify-center py-10">
              <div className="relative mb-8 flex h-40 w-40 items-center justify-center rounded-full border-2 border-violet-300/70" style={{ boxShadow: '0 0 70px 24px rgba(167,139,250,0.45)' }}>
                <div className="h-24 w-24 rounded-full bg-violet-500/80" style={{ boxShadow: '0 0 40px 10px rgba(167,139,250,0.5)' }} />
              </div>
              <h2 className="max-w-3xl text-center text-4xl font-bold leading-tight">{q.text}</h2>
              <p className="mt-2 text-white/70">{q.sub}</p>

              <div className="mt-10 w-full max-w-xl">
                {q.kind === 'slider' ? (
                  <div className="flex items-center gap-6">
                    <div className="flex-1">
                      <input
                        type="range"
                        min={q.min}
                        max={q.max}
                        step={q.step}
                        value={value === undefined ? q.min : Number(value)}
                        onChange={(e) => setAnswers((a) => ({ ...a, [`${key}-${qIdx}`]: Number(e.target.value) }))}
                        className="w-full bg-white/30"
                      />
                      <div className="tnum mt-2 flex justify-between text-sm text-white/80"><span>{q.min}</span><span>{q.max}</span></div>
                    </div>
                    <input
                      type="number"
                      value={value === undefined ? '' : Number(value)}
                      onChange={(e) => setAnswers((a) => ({ ...a, [`${key}-${qIdx}`]: Number(e.target.value) }))}
                      className="w-24 border-b-2 border-white/70 bg-transparent text-right text-lg outline-none"
                    />
                    <span className="w-20 text-sm text-white/80">{q.unit}</span>
                  </div>
                ) : (
                  <div className="flex flex-wrap justify-center gap-3">
                    {q.options.map((o, i) => (
                      <button key={o} onClick={() => setAnswers((a) => ({ ...a, [`${key}-${qIdx}`]: i }))} className={cn('rounded-xl border px-5 py-2.5 text-sm font-medium transition-colors', value === i ? 'border-white bg-white text-plum' : 'border-white/40 text-white hover:bg-white/10')}>
                        {o}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>

            {(formError || save.isError) && <p role="alert" className="mb-4 rounded-lg bg-white/10 px-4 py-3 text-center text-sm text-white">{formError || save.error?.message}</p>}
            <div className="mt-auto flex items-center justify-between pb-4">
              <button onClick={next} disabled={value === undefined || save.isPending} className="w-56 rounded-lg border border-white/50 py-3 text-sm font-semibold uppercase tracking-widest hover:bg-white/10 disabled:opacity-40">
                Next
              </button>
              <button onClick={skip} className="w-56 rounded-lg border border-white/50 py-3 text-sm font-semibold uppercase tracking-widest hover:bg-white/10">Skip</button>
            </div>
          </>
        )}
      </div>
    </div>
  )
}
