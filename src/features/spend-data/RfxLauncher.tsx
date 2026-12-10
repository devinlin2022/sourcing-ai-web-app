import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { ArrowRight, CheckCircle2, FileText, Upload } from 'lucide-react'
import { useCategories, useRfpTemplates, useSaveRfp } from '@/data/hooks'
import { useSpendData } from '@/data/spendHooks'
import { DEFAULT_SCORES } from '@/data/repo'
import { buildRfxAnswers, buildRfxPreFill, groupByMaterial, saveRfxContext, type RfxSpendContext } from '@/data/spendData'
import { Button, Card, EmptyState, Pill } from '@/shared/ui'
import { ModuleBar } from '@/shared/ModuleBar'

export function RfxLauncher() {
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const { data: spendRows = [] } = useSpendData()
  const { data: categories = [] } = useCategories()
  const { data: templates = [] } = useRfpTemplates()
  const save = useSaveRfp()
  const materials = useMemo(() => groupByMaterial(spendRows), [spendRows])
  const requestedId = params.get('material') ?? ''
  const material = materials.find((m) => m.material_id === requestedId) ?? materials[0]
  const [materialId, setMaterialId] = useState(requestedId)
  const selected = materials.find((m) => m.material_id === materialId) ?? material
  const preFill = useMemo(() => buildRfxPreFill(selected?.rows ?? []), [selected])
  const [categorySlug, setCategorySlug] = useState('')
  const [supplier, setSupplier] = useState('')
  const [templateId, setTemplateId] = useState('')

  useEffect(() => {
    if (!categorySlug && categories[0]) setCategorySlug(categories[0].slug)
  }, [categories, categorySlug])
  useEffect(() => {
    if (!templateId && templates[0]) setTemplateId(templates[0].id)
  }, [templates, templateId])
  useEffect(() => {
    setSupplier(preFill.existingSuppliers[0] ?? '')
  }, [selected?.material_id])

  const category = categories.find((c) => c.slug === categorySlug)
  const template = templates.find((t) => t.id === templateId) ?? templates[0]
  const previewAnswers = template && selected
    ? buildRfxAnswers(template, {
        ...preFill,
        material_id: selected.material_id,
        material_description: selected.material_description,
      })
    : {}
  const prefilledCount = Object.keys(previewAnswers).length

  const create = () => {
    if (!selected || !category || !template || !supplier.trim()) return
    const context: RfxSpendContext = {
      ...preFill,
      material_id: selected.material_id,
      material_description: selected.material_description,
    }
    save.mutate(
      {
        category_id: category.id,
        supplier_name: supplier.trim(),
        template_id: template.id,
        status: 'draft',
        answers: buildRfxAnswers(template, context),
        scores: { ...DEFAULT_SCORES },
      },
      {
        onSuccess: (session) => {
          saveRfxContext(session.id, context)
          navigate(`/category-watch/${category.slug}/rfp/${session.id}`)
        },
      },
    )
  }

  return (
    <div>
      <ModuleBar icon={<FileText className="size-6" />} module="RFx Questionnaire" crumbs={[{ label: 'New from spend data', strong: true }]} />
      <div className="mx-auto max-w-[1200px] px-6 py-10">
        {!spendRows.length ? (
          <Card>
            <EmptyState title="Upload spend data first" subtitle="Your uploaded materials provide the target price, MOQ, lead time and existing supplier list for the questionnaire." />
            <div className="flex justify-center pb-8"><Link to="/division-comparison"><Button><Upload className="size-4" /> Go to spend data</Button></Link></div>
          </Card>
        ) : (
          <div className="grid gap-6 lg:grid-cols-[1.1fr_1fr]">
            <Card className="p-8">
              <h1 className="text-2xl font-semibold tracking-tight">Create a pre-filled RFx</h1>
              <p className="mt-2 text-sm text-muted">Select the material, category and supplier. Available commercial answers are pre-filled from your uploaded data and clearly marked for supplier confirmation.</p>

              <div className="mt-6 space-y-5">
                <label className="block text-sm font-medium">
                  Material
                  <select value={selected?.material_id ?? ''} onChange={(e) => setMaterialId(e.target.value)} className="mt-2 h-11 w-full rounded-lg border border-line bg-white px-3">
                    {materials.map((m) => <option key={m.material_id} value={m.material_id}>{m.material_description || m.material_id}</option>)}
                  </select>
                </label>
                <label className="block text-sm font-medium">
                  Category workspace
                  <select value={categorySlug} onChange={(e) => setCategorySlug(e.target.value)} className="mt-2 h-11 w-full rounded-lg border border-line bg-white px-3">
                    {categories.map((c) => <option key={c.id} value={c.slug}>{c.name}</option>)}
                  </select>
                </label>
                <label className="block text-sm font-medium">
                  Questionnaire template
                  <select value={template?.id ?? ''} onChange={(e) => setTemplateId(e.target.value)} className="mt-2 h-11 w-full rounded-lg border border-line bg-white px-3">
                    {templates.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
                  </select>
                </label>
                <label className="block text-sm font-medium">
                  Supplier
                  <input value={supplier} onChange={(e) => setSupplier(e.target.value)} list="rfx-existing-suppliers" placeholder="Choose an existing supplier or type a new one" className="mt-2 h-11 w-full rounded-lg border border-line bg-white px-3" />
                  <datalist id="rfx-existing-suppliers">{preFill.existingSuppliers.map((name) => <option key={name} value={name} />)}</datalist>
                </label>
              </div>

              {save.isError && <div role="alert" className="mt-5 rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700">{save.error.message}</div>}
              <div className="mt-7 flex items-center justify-between gap-4 border-t border-line pt-5">
                <span className="text-xs text-muted">{prefilledCount} question{prefilledCount === 1 ? '' : 's'} can be pre-filled from available fields</span>
                <Button onClick={create} disabled={!selected || !category || !template || !supplier.trim() || save.isPending}>
                  {save.isPending ? 'Creating…' : 'Create pre-filled RFx'} <ArrowRight className="size-4" />
                </Button>
              </div>
            </Card>

            <Card className="p-8">
              <div className="flex items-center justify-between">
                <h2 className="text-xl font-semibold tracking-tight">Spend-data brief</h2>
                <Pill tone="violet">Auto-fill</Pill>
              </div>
              <p className="mt-2 text-sm text-muted">{selected?.material_description}</p>
              <div className="mt-6 grid grid-cols-2 gap-4 text-sm">
                <Metric label="Target unit price" value={preFill.targetPrice !== null ? `$${preFill.targetPrice.toFixed(2)}${preFill.uom ? ` / ${preFill.uom}` : ''}` : 'Not available'} />
                <Metric label="Current price range" value={preFill.currentPriceMin !== null ? `$${preFill.currentPriceMin.toFixed(2)} – $${(preFill.currentPriceMax ?? preFill.currentPriceMin).toFixed(2)}` : 'Not available'} />
                <Metric label="MOQ range" value={preFill.moqMin !== null ? `${preFill.moqMin.toLocaleString()} – ${(preFill.moqMax ?? preFill.moqMin).toLocaleString()} ${preFill.uom ?? ''}` : 'Not available'} />
                <Metric label="Lead time range" value={preFill.leadTimeMin !== null ? `${preFill.leadTimeMin} – ${preFill.leadTimeMax ?? preFill.leadTimeMin} days` : 'Not available'} />
                <Metric label="Annual quantity" value={preFill.annualQtyMin !== null ? `${preFill.annualQtyMin.toLocaleString()} – ${(preFill.annualQtyMax ?? preFill.annualQtyMin).toLocaleString()} ${preFill.uom ?? ''}` : 'Not available'} />
                <Metric label="Delivery terms" value={preFill.incoterms.join(', ') || 'Not available'} />
              </div>
              <div className="mt-6 rounded-xl bg-slate-50 p-4">
                <div className="text-sm font-medium">Existing suppliers in uploaded data</div>
                <div className="mt-2 flex flex-wrap gap-2">
                  {preFill.existingSuppliers.length ? preFill.existingSuppliers.map((name) => <span key={name} className="rounded-full border border-line bg-white px-3 py-1 text-xs">{name}</span>) : <span className="text-sm text-muted">No supplier column supplied</span>}
                </div>
              </div>
              <div className="mt-5 flex items-start gap-2 text-xs text-muted"><CheckCircle2 className="mt-0.5 size-4 shrink-0 text-emerald-600" />Uploaded values are internal benchmarks, not fabricated supplier commitments. Suppliers must confirm them before award.</div>
            </Card>
          </div>
        )}
      </div>
    </div>
  )
}

function Metric({ label, value }: { label: string; value: string }) {
  return <div className="rounded-xl bg-slate-50 p-4"><div className="text-xs text-muted">{label}</div><div className="mt-1 font-medium">{value}</div></div>
}
