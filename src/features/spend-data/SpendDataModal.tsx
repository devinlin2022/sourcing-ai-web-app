import { useRef, useState } from 'react'
import { CheckCircle2, Download, FileSpreadsheet, LoaderCircle, Trash2, Upload, X } from 'lucide-react'
import { TEMPLATES, downloadTemplate } from '@/data/spendData'
import { useClearSpendData, useSpendData, useUploadSpendData } from '@/data/spendHooks'
import { Button } from '@/shared/ui'

export function SpendDataModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const upload = useUploadSpendData()
  const clearData = useClearSpendData()
  const { data: existing = [] } = useSpendData()
  const fileRef = useRef<HTMLInputElement>(null)
  const [dragOver, setDragOver] = useState(false)
  const [success, setSuccess] = useState<string | null>(null)
  const [fileError, setFileError] = useState<string | null>(null)

  if (!open) return null

  const handleFile = (file: File) => {
    setSuccess(null)
    setFileError(null)
    upload.reset()
    if (!file.name.toLowerCase().endsWith('.csv')) {
      setFileError('Please choose a CSV file.')
      return
    }
    if (file.size > 4_000_000) {
      setFileError('The file is larger than 4 MB. Split it by division or category before uploading.')
      return
    }
    upload.mutate(file, {
      onSuccess: (result) => {
        setSuccess(`${result.total} rows uploaded (${result.merged} total in workspace).`)
      },
    })
  }

  const onDrop = (e: React.DragEvent) => {
    e.preventDefault()
    setDragOver(false)
    const file = e.dataTransfer.files[0]
    if (file && file.name.endsWith('.csv')) handleFile(file)
  }

  return (
    <div className="fixed inset-0 z-[70] flex items-center justify-center bg-slate-950/45 p-4 backdrop-blur-sm" onMouseDown={(e) => e.target === e.currentTarget && !upload.isPending && onClose()}>
      <section role="dialog" aria-modal="true" aria-labelledby="spend-data-title" className="w-full max-w-2xl overflow-hidden rounded-2xl bg-white shadow-[0_24px_80px_rgba(15,23,42,0.28)]">
        <div className="flex items-start justify-between border-b border-line px-7 py-6">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.16em] text-brand">Spend Data</p>
            <h2 id="spend-data-title" className="mt-1 text-2xl font-semibold tracking-tight">Upload spend data</h2>
            <p className="mt-2 text-sm text-muted">Download a template, fill it with your procurement data, then upload it to auto-fill benchmarks, compare suppliers across divisions, and pre-fill RFx questionnaires.</p>
          </div>
          <button onClick={onClose} disabled={upload.isPending} aria-label="Close" className="rounded-lg p-2 text-muted hover:bg-slate-100 hover:text-ink disabled:opacity-40"><X className="size-5" /></button>
        </div>

        <div className="space-y-6 px-7 py-6">
          {/* Template downloads */}
          <div>
            <h3 className="text-sm font-semibold">Step 1: Download a template</h3>
            <p className="mt-1 text-xs text-muted">Choose a template by business theme. Each contains only the columns needed for that analysis.</p>
            <div className="mt-3 grid gap-3 sm:grid-cols-3">
              {TEMPLATES.map((t) => (
                <button
                  key={t.id}
                  onClick={() => downloadTemplate(t)}
                  className="flex flex-col rounded-xl border border-line bg-white p-4 text-left transition-colors hover:border-brand-border hover:bg-brand-soft/30"
                >
                  <div className="flex items-center gap-2">
                    <FileSpreadsheet className="size-4 text-brand" />
                    <span className="text-sm font-medium">{t.name}</span>
                  </div>
                  <p className="mt-2 text-xs leading-snug text-muted">{t.description}</p>
                  <span className="mt-3 inline-flex items-center gap-1 text-xs font-medium text-brand">
                    <Download className="size-3" /> Download CSV
                  </span>
                </button>
              ))}
            </div>
          </div>

          {/* Upload area */}
          <div>
            <h3 className="text-sm font-semibold">Step 2: Upload your filled CSV</h3>
            <p className="mt-1 text-xs text-muted">Data stays in your browser only — it is never sent to any server.</p>
            <div
              onDragOver={(e) => { e.preventDefault(); setDragOver(true) }}
              onDragLeave={() => setDragOver(false)}
              onDrop={onDrop}
              onClick={() => fileRef.current?.click()}
              className={`mt-3 flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed py-10 transition-colors ${dragOver ? 'border-brand bg-brand-soft/30' : 'border-line bg-slate-50 hover:border-brand-border'}`}
            >
              {upload.isPending ? (
                <>
                  <LoaderCircle className="size-8 animate-spin text-brand" />
                  <p className="mt-3 text-sm text-muted">Parsing and uploading…</p>
                </>
              ) : (
                <>
                  <Upload className="size-8 text-muted" />
                  <p className="mt-3 text-sm font-medium">Drag &amp; drop CSV here, or click to browse</p>
                  <p className="mt-1 text-xs text-muted">CSV up to 4 MB · parsed and stored only in this browser</p>
                </>
              )}
              <input
                ref={fileRef}
                type="file"
                accept=".csv,text/csv"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0]
                  if (file) handleFile(file)
                  e.target.value = ''
                }}
              />
            </div>
          </div>

          {/* Error / success messages */}
          {fileError && <div role="alert" className="rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700">{fileError}</div>}
          {upload.isError && (
            <div className="rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700">{upload.error.message}</div>
          )}
          {success && (
            <div className="flex items-center gap-2 rounded-lg bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
              <CheckCircle2 className="size-4 shrink-0 text-emerald-600" />
              {success}
            </div>
          )}

          {/* Existing data summary */}
          {existing.length > 0 && (
            <div className="flex items-center justify-between rounded-lg bg-slate-50 px-4 py-3">
              <div className="text-sm">
                <span className="font-medium">{existing.length}</span> rows in workspace
                <span className="ml-2 text-muted">· {new Set(existing.map((r) => r.material_id)).size} materials</span>
                <span className="ml-2 text-muted">· {new Set(existing.map((r) => r.vendor_name).filter(Boolean)).size} suppliers</span>
              </div>
              <button
                onClick={() => { clearData.mutate(); setSuccess(null) }}
                disabled={clearData.isPending}
                className="inline-flex items-center gap-1 text-xs font-medium text-red-600 hover:text-red-700"
              >
                <Trash2 className="size-3.5" /> Clear all
              </button>
            </div>
          )}
        </div>

        <div className="flex justify-end gap-2 border-t border-line px-7 py-5">
          <Button variant="ghost" onClick={onClose} disabled={upload.isPending}>Done</Button>
        </div>
      </section>
    </div>
  )
}
