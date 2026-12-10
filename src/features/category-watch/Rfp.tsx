import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { Check, CircleCheck, FileSpreadsheet, FileText, Layers, Send, Sparkles } from 'lucide-react'
import { useCategory, useDraftRfp, useRfpSessions, useRfpTemplates, useSaveRfp } from '@/data/hooks'
import { getRfxContext } from '@/data/spendData'
import { DEFAULT_SCORES } from '@/data/repo'
import type { RfpScores, RfpSession } from '@/data/types'
import { cn } from '@/shared/lib'
import { Button, Card, DataTable, Pill, type Col } from '@/shared/ui'
import { ModuleBar } from '@/shared/ModuleBar'

export const CRITERIA: { key: keyof RfpScores; label: string; hint: string }[] = [
  { key: 'price_per_unit_competitiveness', label: 'Price per unit competitiveness', hint: 'Quoted rates vs market index and discount tiers' },
  { key: 'specification_leanness', label: 'Specification leanness', hint: 'Grades offered, over-specification, certifications' },
  { key: 'minimum_order_quantity', label: 'Minimum order quantity', hint: 'MOQ vs demand, split deliveries' },
  { key: 'payment_terms', label: 'Payment terms', hint: 'Net days, LC requirements, flexibility' },
  { key: 'inventory_control', label: 'Inventory control', hint: 'Lead time, warehousing, safety stock' },
]

export function totalScore(s: RfpScores) {
  const vals = CRITERIA.map((c) => s[c.key])
  if (vals.every((v) => v === 0)) return null
  const used = vals.filter((v) => v > 0)
  return Math.round((used.reduce((a, b) => a + b, 0) / used.length) * 10) / 10
}

export function tierOf(score: number | null) {
  if (score === null) return { label: 'Not scored', tone: 'gray' as const }
  if (score >= 8) return { label: 'Preferred', tone: 'green' as const }
  if (score >= 6) return { label: 'Qualified', tone: 'green' as const }
  if (score >= 4) return { label: 'Conditional', tone: 'amber' as const }
  return { label: 'Not qualified', tone: 'rose' as const }
}

const STATUS: Record<RfpSession['status'], { label: string; tone: 'gray' | 'blue' | 'violet' | 'green' }> = {
  draft: { label: 'Draft', tone: 'gray' },
  sent: { label: 'Sent', tone: 'blue' },
  received: { label: 'Received', tone: 'violet' },
  scored: { label: 'Scored', tone: 'green' },
}

/* =============================== 问卷列表（Category Watch → Tools） =============================== */
export function RfpList() {
  const { slug } = useParams()
  const navigate = useNavigate()
  const { data: category } = useCategory(slug)
  const { data: templates = [] } = useRfpTemplates()
  const { data: sessions = [] } = useRfpSessions(category?.id)
  const save = useSaveRfp()
  const [supplier, setSupplier] = useState('')
  const [templateId, setTemplateId] = useState('')

  const template = templates.find((t) => t.id === (templateId || templates[0]?.id)) ?? templates[0]
  const questionCount = template?.sections.reduce((n, s) => n + s.questions.length, 0) ?? 0

  const create = () => {
    if (!category || !template || !supplier.trim()) return
    save.mutate(
      {
        category_id: category.id,
        supplier_name: supplier.trim(),
        template_id: template.id,
        status: 'draft',
        answers: {},
        scores: { ...DEFAULT_SCORES },
      },
      { onSuccess: (s) => navigate(`/category-watch/${slug}/rfp/${s.id}`) },
    )
  }

  const cols: Col<RfpSession>[] = [
    { key: 'supplier', header: 'Supplier', render: (r) => <Link to={`/category-watch/${slug}/rfp/${r.id}`} className="font-medium text-link hover:underline">{r.supplier_name}</Link>, sortValue: (r) => r.supplier_name.toLowerCase() },
    { key: 'status', header: 'Status', render: (r) => <Pill tone={STATUS[r.status].tone}>{STATUS[r.status].label}</Pill>, sortValue: (r) => r.status },
    { key: 'progress', header: 'Answered', render: (r) => <span className="tnum">{Object.keys(r.answers).length} / {questionCount}</span>, sortValue: (r) => Object.keys(r.answers).length },
    { key: 'score', header: 'Score', render: (r) => <span className="tnum">{totalScore(r.scores) ?? '--'} /10</span>, sortValue: (r) => totalScore(r.scores) ?? -1 },
    { key: 'updated', header: 'Last update', render: (r) => <span className="tnum">{r.updated_at}</span>, sortValue: (r) => r.updated_at },
  ]

  return (
    <div>
      <ModuleBar
        icon={<Layers className="size-6" />}
        module="Category Watch"
        crumbs={[
          { label: category?.name ?? '…', strong: true },
          { label: `NAICS Code: ${category?.naics ?? '--'}` },
          { label: `UNSPSC Code: ${category?.unspc ?? '--'}` },
          { label: 'Tools', strong: true },
          { label: 'RFx Questionnaire', strong: true },
        ]}
      />
      <div className="mx-auto grid max-w-[1500px] gap-6 px-6 py-10 lg:grid-cols-[1.1fr_1fr]">
        <Card className="p-8">
          <h1 className="flex items-center gap-3 text-2xl font-semibold tracking-tight">
            <span className="flex size-11 items-center justify-center rounded-xl bg-brand-soft text-brand"><FileText className="size-5" /></span>
            RFx Questionnaire
          </h1>
          <p className="mt-2 text-muted">Send a structured RFP to a supplier, collect the answers and score them against the 5 key procurement criteria that also drive the category benchmarks.</p>

          <div className="mt-6 rounded-xl border border-line bg-slate-50 p-5">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h2 className="text-lg font-semibold">{template?.name}</h2>
                <p className="text-sm text-muted">{template?.sections.length} aspects · {questionCount} questions · Scope: {template?.scope}</p>
              </div>
              <Pill tone="violet">Template</Pill>
            </div>
            <p className="mt-3 text-sm">{template?.intro}</p>
            <p className="mt-2 text-sm"><b>Business need:</b> {template?.business_need}</p>
            <p className="mt-2 text-sm"><b>Geographic scope:</b> {template?.geographic_scope}</p>
            <div className="mt-4 flex flex-wrap gap-2">
              {template?.sections.map((s) => (
                <span key={s.id} className="rounded-full border border-line bg-white px-3 py-1 text-xs text-muted">{s.title}</span>
              ))}
            </div>
          </div>

          <div className="mt-6 flex flex-wrap items-end gap-3">
            <label className="block flex-1 text-sm">
              <span className="text-muted">Supplier name</span>
              <input value={supplier} onChange={(e) => setSupplier(e.target.value)} placeholder="e.g. Cargill" className="mt-1 h-10 w-full rounded-lg border border-line px-3 outline-none focus:border-brand" />
            </label>
            <Button onClick={create} disabled={!supplier.trim() || save.isPending}>
              {save.isPending ? 'Creating…' : 'Create questionnaire'}
            </Button>
          </div>
        </Card>

        <Card>
          <div className="px-6 py-5">
            <h2 className="text-xl font-semibold tracking-tight">Questionnaires in {category?.name ?? 'this category'}</h2>
            <p className="mt-1 text-sm text-muted">{sessions.length} record{sessions.length === 1 ? '' : 's'}</p>
          </div>
          <DataTable columns={cols} rows={sessions} rowKey={(r) => r.id} />
        </Card>
      </div>
    </div>
  )
}

/* =============================== 问卷编辑 / 评分 =============================== */
export function RfpEditor() {
  const { slug, sessionId } = useParams()
  const navigate = useNavigate()
  const { data: category } = useCategory(slug)
  const { data: templates = [] } = useRfpTemplates()
  const { data: sessions = [] } = useRfpSessions(category?.id)
  const save = useSaveRfp()
  const draft = useDraftRfp()
  const [draftingId, setDraftingId] = useState<string | null>(null)
  const session = sessions.find((s) => s.id === sessionId)
  const spendContext = getRfxContext(sessionId ?? '')
  const template = templates.find((t) => t.id === session?.template_id)
  const [section, setSection] = useState(0)
  const [answers, setAnswers] = useState<Record<string, string>>({})
  const [scores, setScores] = useState<RfpScores>({ ...DEFAULT_SCORES })
  const [savedAt, setSavedAt] = useState<string | null>(null)

  useEffect(() => {
    if (session) {
      setAnswers(session.answers)
      setScores(session.scores)
    }
  }, [session?.id])

  const allQuestions = useMemo(() => template?.sections.flatMap((s) => s.questions.map((q) => ({ ...q, section: s.id }))) ?? [], [template])
  const answered = allQuestions.filter((q) => (answers[q.id] ?? '').trim()).length
  const score = totalScore(scores)
  const tier = tierOf(score)

  if (!session || !template) {
    return <div className="p-10 text-sm text-muted">Loading questionnaire…</div>
  }

  const persist = (next: Partial<RfpSession>, after?: () => void) =>
    save.mutate({ ...session, answers, scores, ...next }, { onSuccess: () => { setSavedAt(new Date().toLocaleTimeString()); after?.() } })

  const setStatus = (status: RfpSession['status']) => persist({ status })

  return (
    <div>
      <ModuleBar
        icon={<Layers className="size-6" />}
        module="Category Watch"
        crumbs={[
          { label: category?.name ?? '…', strong: true },
          { label: 'Tools', strong: true },
          { label: 'RFx Questionnaire', strong: true },
          { label: session.supplier_name, strong: true },
        ]}
        right={
          <>
            <Link to={`/category-watch/${slug}/rfp`} className="text-sm font-medium text-link hover:underline">All questionnaires</Link>
            <Button size="sm" onClick={() => persist({})} disabled={save.isPending}>{save.isPending ? 'Saving…' : 'Save draft'}</Button>
          </>
        }
      />

      <div className="mx-auto max-w-[1500px] space-y-6 px-6 py-8">
        {/* 头部 */}
        <Card className="p-8">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <h1 className="text-2xl font-semibold tracking-tight">{template.name}</h1>
              <p className="mt-1 text-muted">Supplier: <b>{session.supplier_name}</b> · Category: {category?.name} · Date: {session.created_at}</p>
              <p className="mt-3 max-w-3xl text-sm">{template.intro}</p>
              <p className="mt-2 text-sm text-muted"><b>Business need:</b> {template.business_need} · <b>Geographic scope:</b> {template.geographic_scope}</p>
            </div>
            <div className="flex items-center gap-3">
              <Pill tone={STATUS[session.status].tone}>{STATUS[session.status].label}</Pill>
              {savedAt && <span className="text-xs text-muted">Saved {savedAt}</span>}
            </div>
          </div>

          {/* 进度 */}
          <div className="mt-6 flex flex-wrap items-center gap-6 text-sm">
            <div className="flex-1 min-w-64">
              <div className="mb-1 flex justify-between text-muted"><span>Answered</span><span className="tnum">{answered} / {allQuestions.length}</span></div>
              <div className="h-2 overflow-hidden rounded-full bg-slate-200"><div className="h-full rounded-full bg-brand transition-all" style={{ width: `${(answered / Math.max(1, allQuestions.length)) * 100}%` }} /></div>
            </div>
            <div className="flex gap-2">
              {session.status === 'draft' && <Button size="sm" onClick={() => setStatus('sent')}><Send className="size-4" /> Mark as sent</Button>}
              {(session.status === 'sent' || session.status === 'received') && <Button size="sm" variant="outline" onClick={() => setStatus('received')}>Mark as received</Button>}
              {session.status !== 'scored' && <Button size="sm" variant="soft" onClick={() => setStatus('scored')} disabled={score === null}><Check className="size-4" /> Finalize score</Button>}
            </div>
          </div>
        </Card>

        {spendContext && (
          <Card className="border-brand-border bg-brand-soft/20 p-6">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <h2 className="flex items-center gap-2 text-lg font-semibold"><FileSpreadsheet className="size-5 text-brand" /> Spend-data pre-fill applied</h2>
                <p className="mt-1 text-sm text-muted">{spendContext.material_description} · {spendContext.material_id}</p>
              </div>
              <Pill tone="violet">{Object.keys(session.answers).length} answer{Object.keys(session.answers).length === 1 ? '' : 's'} drafted</Pill>
            </div>
            <div className="mt-4 grid gap-3 text-sm sm:grid-cols-3">
              <div className="rounded-lg bg-white px-4 py-3"><span className="text-xs text-muted">Target unit price</span><div className="mt-1 font-medium">{spendContext.targetPrice !== null ? `$${spendContext.targetPrice.toFixed(2)}${spendContext.uom ? ` / ${spendContext.uom}` : ''}` : 'Not available'}</div></div>
              <div className="rounded-lg bg-white px-4 py-3"><span className="text-xs text-muted">MOQ range</span><div className="mt-1 font-medium">{spendContext.moqMin !== null ? `${spendContext.moqMin.toLocaleString()} – ${(spendContext.moqMax ?? spendContext.moqMin).toLocaleString()} ${spendContext.uom ?? ''}` : 'Not available'}</div></div>
              <div className="rounded-lg bg-white px-4 py-3"><span className="text-xs text-muted">Lead time range</span><div className="mt-1 font-medium">{spendContext.leadTimeMin !== null ? `${spendContext.leadTimeMin} – ${spendContext.leadTimeMax ?? spendContext.leadTimeMin} days` : 'Not available'}</div></div>
            </div>
            <p className="mt-4 text-xs text-muted">Pre-filled text contains internal benchmarks from your uploaded data, not supplier commitments. Review every answer before marking the questionnaire as sent.</p>
          </Card>
        )}

        <div className="grid gap-6 lg:grid-cols-[1fr_380px]">
          {/* 左：问卷 */}
          <Card>
            <div className="flex flex-wrap gap-2 border-b border-line px-6 py-4">
              {template.sections.map((s, i) => (
                <button key={s.id} onClick={() => setSection(i)} className={cn('rounded-full border px-4 py-1.5 text-sm capitalize transition-colors', i === section ? 'border-brand bg-brand text-white' : 'border-line bg-white text-ink hover:border-slate-300')}>
                  {s.title}
                </button>
              ))}
            </div>
            <div className="p-6">
              <h2 className="text-lg font-semibold capitalize">{template.sections[section].title}</h2>
              <ol className="mt-4 space-y-5">
                {template.sections[section].questions.map((q, qi) => (
                  <li key={q.id}>
                    <label className="flex gap-3 text-sm">
                      <span className="tnum text-muted">{qi + 1}.</span>
                      <span className="flex-1">{q.text}</span>
                    </label>
                    <div className="mt-2 ml-6">
                      <textarea
                        value={answers[q.id] ?? ''}
                        onChange={(e) => setAnswers((a) => ({ ...a, [q.id]: e.target.value }))}
                        rows={3}
                        placeholder="Supplier answer…"
                        className="w-full rounded-lg border border-line px-3 py-2 text-sm outline-none focus:border-brand"
                      />
                      <button
                        type="button"
                        disabled={draft.isPending}
                        onClick={() => {
                          setDraftingId(q.id)
                          draft.mutate(
                            { category: category?.name ?? '', supplier: session.supplier_name, section: template.sections[section].title, question: q.text },
                            {
                              onSuccess: (text) => {
                                setAnswers((a) => ({ ...a, [q.id]: text }))
                                setDraftingId(null)
                              },
                              onError: () => setDraftingId(null),
                            },
                          )
                        }}
                        title="Let Abi draft an example answer you can adapt"
                        className="mt-1.5 inline-flex items-center gap-1 text-xs font-medium text-brand hover:underline disabled:opacity-50"
                      >
                        <Sparkles className="size-3.5" />
                        {draft.isPending && draftingId === q.id ? 'Abi is drafting…' : 'Draft with Abi'}
                      </button>
                      <span className="ml-2 text-xs text-muted">Example only — replace the figures with the supplier's actual answer.</span>
                    </div>
                  </li>
                ))}
              </ol>
            </div>
          </Card>

          {/* 右：评分卡 */}
          <Card className="h-fit p-6 lg:sticky lg:top-24">
            <h2 className="text-lg font-semibold">Key procurement criteria</h2>
            <p className="mt-1 text-sm text-muted">Rate the supplier 1–10 on each criterion. These are the same dimensions used by the category benchmarks.</p>
            <div className="mt-5 space-y-4">
              {CRITERIA.map((c) => (
                <div key={c.key}>
                  <div className="flex items-center justify-between text-sm"><span>{c.label}</span><span className="tnum w-8 rounded-md border border-line py-0.5 text-center">{scores[c.key] || '-'}</span></div>
                  <input type="range" min={0} max={10} step={1} value={scores[c.key]} onChange={(e) => setScores((s) => ({ ...s, [c.key]: Number(e.target.value) }))} className="mt-1 w-full bg-slate-200" />
                  <p className="text-xs text-muted">{c.hint}</p>
                </div>
              ))}
            </div>
            <div className="mt-6 rounded-xl border border-line bg-slate-50 p-4">
              <div className="flex items-center justify-between">
                <span className="text-sm text-muted">Overall score</span>
                <Pill tone={tier.tone}>{tier.label}</Pill>
              </div>
              <div className="tnum mt-1 text-3xl font-semibold text-brand">{score ?? '--'}<span className="text-lg font-normal text-muted">/10</span></div>
              <p className="mt-1 text-xs text-muted">Average of rated criteria (unrated criteria excluded).</p>
            </div>
            <Button className="mt-4 w-full" onClick={() => persist({ status: score === null ? session.status : 'scored' })} disabled={save.isPending}>
              <CircleCheck className="size-4" /> {save.isPending ? 'Saving…' : 'Save answers & score'}
            </Button>
          </Card>
        </div>
      </div>
    </div>
  )
}
