import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowLeft, CheckCircle2, Eye, EyeOff, KeyRound, Save, Server, ShieldCheck, Trash2, TriangleAlert } from 'lucide-react'
import { useAiSettings, useSaveAiSettings } from '@/data/hooks'
import { useSession } from '@/data/session'

const DEFAULT_BASE_URL = 'https://api.siliconflow.cn/v1'
const DEFAULT_MODEL = 'deepseek-ai/DeepSeek-V4.1-Flash'

export function Settings() {
  const session = useSession()
  const settings = useAiSettings()
  const save = useSaveAiSettings()
  const [baseUrl, setBaseUrl] = useState(DEFAULT_BASE_URL)
  const [model, setModel] = useState(DEFAULT_MODEL)
  const [apiKey, setApiKey] = useState('')
  const [showKey, setShowKey] = useState(false)
  const [notice, setNotice] = useState<string | null>(null)

  useEffect(() => {
    if (!settings.data) return
    setBaseUrl(settings.data.base_url || DEFAULT_BASE_URL)
    setModel(settings.data.model || DEFAULT_MODEL)
  }, [settings.data])

  if (session.status !== 'signed-in') {
    return (
      <div className="mx-auto max-w-2xl px-6 py-16">
        <div className="rounded-2xl border border-line bg-white p-8 text-center shadow-sm">
          <ShieldCheck className="mx-auto size-8 text-brand" />
          <h1 className="mt-4 text-2xl font-semibold">AI settings require an account</h1>
          <p className="mt-2 text-sm leading-6 text-muted">Demo mode never asks for or stores API keys. Sign in to configure your own server-side provider credentials.</p>
          <Link to="/" className="mt-6 inline-flex rounded-lg bg-brand px-4 py-2 text-sm font-medium text-white">Back to workspace</Link>
        </div>
      </div>
    )
  }

  const submit = (event: React.FormEvent) => {
    event.preventDefault()
    setNotice(null)
    try {
      const url = new URL(baseUrl.trim())
      if (url.protocol !== 'https:') throw new Error('Base URL must use HTTPS.')
    } catch {
      save.reset()
      setNotice('Enter a valid HTTPS Base URL, for example https://api.siliconflow.cn/v1.')
      return
    }
    if (!model.trim()) {
      setNotice('Model is required.')
      return
    }
    save.mutate(
      { base_url: baseUrl.trim(), model: model.trim(), api_key: apiKey.trim() || null },
      {
        onSuccess: () => {
          setApiKey('')
          setNotice('Settings saved. The key status below is the only credential information returned to this browser.')
        },
      },
    )
  }

  const removeKey = () => {
    setNotice(null)
    save.mutate(
      { base_url: baseUrl.trim(), model: model.trim(), api_key: '' },
      {
        onSuccess: () => {
          setApiKey('')
          setNotice('Your personal API key was removed. Workspace defaults, if configured, will be used instead.')
        },
      },
    )
  }

  const hasKey = settings.data?.has_api_key ?? false
  const error = save.error ?? settings.error

  return (
    <div className="mx-auto max-w-5xl px-6 py-10">
      <Link to="/" className="inline-flex items-center gap-2 text-sm text-muted hover:text-ink"><ArrowLeft className="size-4" /> Back to workspace</Link>
      <div className="mt-6 flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-brand">Workspace preferences</p>
          <h1 className="mt-2 text-3xl font-bold tracking-tight">Settings</h1>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-muted">Connect Abi and Supplier Discovery to an OpenAI-compatible provider. SiliconFlow is the default, not a requirement.</p>
        </div>
        <span className={`inline-flex items-center gap-2 rounded-full px-3 py-1.5 text-xs font-medium ring-1 ${hasKey ? 'bg-emerald-50 text-emerald-700 ring-emerald-200' : 'bg-slate-50 text-slate-600 ring-slate-200'}`}>
          <span className={`size-1.5 rounded-full ${hasKey ? 'bg-emerald-500' : 'bg-slate-400'}`} />
          {hasKey ? 'Personal API key saved' : 'Workspace default or no key'}
        </span>
      </div>

      <div className="mt-8 grid gap-6 lg:grid-cols-[1fr_300px]">
        <form onSubmit={submit} className="rounded-2xl border border-line bg-white p-6 shadow-sm" noValidate>
          <div className="flex items-center gap-3 border-b border-line pb-5">
            <span className="flex size-10 items-center justify-center rounded-xl bg-brand-soft text-brand"><Server className="size-5" /></span>
            <div><h2 className="text-lg font-semibold">AI provider</h2><p className="text-sm text-muted">Used by Abi, RFx drafting and Supplier Discovery</p></div>
          </div>

          <div className="mt-6 space-y-5">
            <label className="block">
              <span className="text-sm font-medium">Base URL</span>
              <input value={baseUrl} onChange={(event) => setBaseUrl(event.target.value)} placeholder={DEFAULT_BASE_URL} className="mt-2 h-11 w-full rounded-lg border border-line bg-white px-3 text-sm outline-none focus:border-brand focus:ring-2 focus:ring-brand/15" spellCheck={false} />
              <span className="mt-1.5 block text-xs leading-5 text-muted">Enter the provider base URL or full <code>/chat/completions</code> endpoint. HTTPS is required.</span>
            </label>
            <label className="block">
              <span className="text-sm font-medium">Model</span>
              <input value={model} onChange={(event) => setModel(event.target.value)} placeholder={DEFAULT_MODEL} className="mt-2 h-11 w-full rounded-lg border border-line bg-white px-3 text-sm outline-none focus:border-brand focus:ring-2 focus:ring-brand/15" spellCheck={false} />
              <span className="mt-1.5 block text-xs text-muted">Use the exact model identifier supplied by your provider.</span>
            </label>
            <label className="block">
              <span className="flex items-center justify-between text-sm font-medium"><span>API Key</span>{hasKey && <span className="text-xs font-normal text-emerald-700">Saved · write-only</span>}</span>
              <span className="mt-2 flex h-11 items-center gap-2 rounded-lg border border-line bg-white px-3 focus-within:border-brand focus-within:ring-2 focus-within:ring-brand/15">
                <KeyRound className="size-4 shrink-0 text-muted" />
                <input type={showKey ? 'text' : 'password'} value={apiKey} onChange={(event) => setApiKey(event.target.value)} placeholder={hasKey ? 'Enter a new key to replace the saved key' : 'Paste your provider API key'} className="h-full min-w-0 flex-1 bg-transparent text-sm outline-none" autoComplete="off" spellCheck={false} />
                <button type="button" onClick={() => setShowKey((value) => !value)} className="text-muted hover:text-ink" aria-label={showKey ? 'Hide API key' : 'Show API key'}>{showKey ? <EyeOff className="size-4" /> : <Eye className="size-4" />}</button>
              </span>
              <span className="mt-1.5 block text-xs leading-5 text-muted">Leave blank to keep the current key. The saved key is never displayed or returned to browser code.</span>
            </label>
          </div>

          {notice && <p className={`mt-5 flex items-start gap-2 rounded-lg px-3 py-2.5 text-sm ${notice.startsWith('Enter') || notice === 'Model is required.' ? 'bg-amber-50 text-amber-900' : 'bg-emerald-50 text-emerald-800'}`}><CheckCircle2 className="mt-0.5 size-4 shrink-0" />{notice}</p>}
          {error && <p className="mt-5 flex items-start gap-2 rounded-lg bg-red-50 px-3 py-2.5 text-sm leading-5 text-red-700"><TriangleAlert className="mt-0.5 size-4 shrink-0" />{error.message}</p>}

          <div className="mt-6 flex flex-wrap items-center gap-3 border-t border-line pt-5">
            <button type="submit" disabled={save.isPending || settings.isLoading} className="inline-flex h-10 items-center gap-2 rounded-lg bg-brand px-4 text-sm font-semibold text-white hover:bg-brand-dark disabled:opacity-60"><Save className="size-4" />{save.isPending ? 'Saving…' : 'Save settings'}</button>
            {hasKey && <button type="button" onClick={removeKey} disabled={save.isPending} className="inline-flex h-10 items-center gap-2 rounded-lg border border-red-200 px-4 text-sm font-medium text-red-700 hover:bg-red-50 disabled:opacity-60"><Trash2 className="size-4" />Remove my key</button>}
          </div>
        </form>

        <aside className="space-y-4">
          <div className="rounded-2xl border border-line bg-white p-5 shadow-sm">
            <ShieldCheck className="size-6 text-brand" />
            <h2 className="mt-3 font-semibold">Key protection</h2>
            <ul className="mt-3 space-y-3 text-xs leading-5 text-muted">
              <li>Keys are submitted through an authenticated RPC, not a client-accessible table.</li>
              <li>The browser receives only <code>has_api_key</code>, never the key itself.</li>
              <li>Only Supabase Edge Functions can read the key after verifying your JWT.</li>
              <li>No key is written to localStorage, GitHub, Markdown or application logs.</li>
            </ul>
          </div>
          <div className="rounded-2xl bg-brand-soft p-5 text-xs leading-5 text-slate-700">
            <h2 className="text-sm font-semibold text-ink">Safe provider fallback</h2>
            <p className="mt-2">Without a personal key, the optional workspace server default is used. A workspace key is never forwarded to a custom endpoint that you enter.</p>
          </div>
        </aside>
      </div>
    </div>
  )
}
