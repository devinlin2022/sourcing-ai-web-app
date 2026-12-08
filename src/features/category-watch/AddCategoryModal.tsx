import { useEffect, useRef, useState } from 'react'
import { ArrowRight, LoaderCircle, Pencil, Plus, X } from 'lucide-react'
import { useCreateCategory, useUpdateCategory } from '@/data/hooks'
import type { CategoryRow } from '@/data/types'
import { Button } from '@/shared/ui'

const INDUSTRIES = ['Agriculture & Food', 'Chemicals', 'Packaging', 'Personal Care', 'Manufacturing', 'Energy & Utilities', 'Logistics', 'Other']

export function CategoryFormModal({
  open,
  category,
  onClose,
  onSaved,
}: {
  open: boolean
  category?: CategoryRow | null
  onClose: () => void
  onSaved: (category: CategoryRow) => void
}) {
  const create = useCreateCategory()
  const update = useUpdateCategory()
  const [name, setName] = useState('')
  const [spend, setSpend] = useState('')
  const [industry, setIndustry] = useState('')
  const nameRef = useRef<HTMLInputElement>(null)
  const editing = Boolean(category)
  const mutation = editing ? update : create
  const busy = mutation.isPending

  useEffect(() => {
    if (!open) return
    setName(category?.name ?? '')
    setSpend(category?.annual_spend ? String(category.annual_spend) : '')
    setIndustry(category?.industry ?? '')
    create.reset()
    update.reset()
    const timer = window.setTimeout(() => nameRef.current?.focus(), 50)
    const onKey = (event: KeyboardEvent) => event.key === 'Escape' && !busy && onClose()
    window.addEventListener('keydown', onKey)
    return () => {
      window.clearTimeout(timer)
      window.removeEventListener('keydown', onKey)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, category])

  if (!open) return null
  const valid = name.trim().length >= 2 && Number(spend) > 0 && industry.trim().length > 0

  const submit = (event: React.FormEvent) => {
    event.preventDefault()
    if (!valid || busy) return
    const input = { name: name.trim(), annual_spend: Number(spend), industry: industry.trim() }
    if (category) {
      update.mutate(
        { id: category.id, input },
        {
          onSuccess: (saved) => {
            onSaved(saved)
            onClose()
          },
        },
      )
    } else {
      create.mutate(input, {
        onSuccess: (saved) => {
          onSaved(saved)
          setName('')
          setSpend('')
          setIndustry('')
          create.reset()
          onClose()
        },
      })
    }
  }

  return (
    <div className="fixed inset-0 z-[70] flex items-center justify-center bg-slate-950/45 p-4 backdrop-blur-sm" onMouseDown={(event) => event.target === event.currentTarget && !busy && onClose()}>
      <section role="dialog" aria-modal="true" aria-labelledby="category-form-title" className="w-full max-w-xl overflow-hidden rounded-2xl bg-white shadow-[0_24px_80px_rgba(15,23,42,0.28)]">
        <div className="flex items-start justify-between border-b border-line px-7 py-6">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.16em] text-brand">Category Watch</p>
            <h2 id="category-form-title" className="mt-1 text-2xl font-semibold tracking-tight">{editing ? 'Edit category' : 'Add a commodity'}</h2>
            <p className="mt-2 text-sm text-muted">{editing ? 'Update the name, annual spend or industry. The slug stays stable so existing benchmarks and RFx sessions remain linked.' : 'Create the category record first. Build its benchmark only when you are ready.'}</p>
          </div>
          <button onClick={onClose} disabled={busy} aria-label="Close" className="rounded-lg p-2 text-muted hover:bg-slate-100 hover:text-ink disabled:opacity-40"><X className="size-5" /></button>
        </div>

        <form onSubmit={submit} noValidate className="space-y-5 px-7 py-6">
          <label className="block">
            <span className="text-sm font-medium">Commodity / material <span className="text-red-500">*</span></span>
            <input ref={nameRef} value={name} onChange={(event) => setName(event.target.value)} maxLength={100} placeholder="e.g. Corn, Glycerin, Recycled PET" className="mt-2 h-11 w-full rounded-lg border border-line px-3 outline-none focus:border-brand focus:ring-2 focus:ring-brand/15" />
          </label>
          <label className="block">
            <span className="text-sm font-medium">Annual spend (USD) <span className="text-red-500">*</span></span>
            <div className="relative mt-2">
              <span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted">$</span>
              <input type="number" min="1" max="1000000000000" step="1000" inputMode="decimal" value={spend} onChange={(event) => setSpend(event.target.value)} placeholder="2,000,000" className="h-11 w-full rounded-lg border border-line pl-8 pr-3 outline-none focus:border-brand focus:ring-2 focus:ring-brand/15" />
            </div>
            <span className="mt-1.5 block text-xs text-muted">Used in Total Spend. Stored as your annual category spend.</span>
          </label>
          <label className="block">
            <span className="text-sm font-medium">Used in which industry? <span className="text-red-500">*</span></span>
            <input value={industry} onChange={(event) => setIndustry(event.target.value)} maxLength={100} list="category-industries" placeholder="Select or type an industry" className="mt-2 h-11 w-full rounded-lg border border-line px-3 outline-none focus:border-brand focus:ring-2 focus:ring-brand/15" />
            <datalist id="category-industries">{INDUSTRIES.map((item) => <option key={item} value={item} />)}</datalist>
          </label>

          {mutation.isError && <p role="alert" className="rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700">{mutation.error.message}</p>}

          <div className="flex items-center justify-between gap-3 border-t border-line pt-5">
            <p className="max-w-[260px] text-xs text-muted">{editing ? 'Updates name, annual spend and industry. The slug stays stable so existing benchmarks and RFx sessions remain linked.' : 'No benchmark is created automatically. You can start it from the new row.'}</p>
            <div className="flex gap-2">
              <Button type="button" variant="ghost" onClick={onClose} disabled={busy}>Cancel</Button>
              <Button type="submit" disabled={!valid || busy}>
                {busy ? <LoaderCircle className="size-4 animate-spin" /> : editing ? <Pencil className="size-4" /> : <Plus className="size-4" />}
                {busy ? (editing ? 'Saving…' : 'Adding…') : editing ? 'Save changes' : 'Add Category'}
                {!busy && <ArrowRight className="size-4" />}
              </Button>
            </div>
          </div>
        </form>
      </section>
    </div>
  )
}

/** Back-compat wrapper for existing call sites that only add categories. */
export function AddCategoryModal({ open, onClose, onCreated }: { open: boolean; onClose: () => void; onCreated: (category: CategoryRow) => void }) {
  return <CategoryFormModal open={open} onClose={onClose} onSaved={onCreated} />
}
