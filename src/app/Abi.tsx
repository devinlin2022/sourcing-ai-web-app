import { useEffect, useRef, useState } from 'react'
import { useLocation } from 'react-router-dom'
import { ChevronLeft, EllipsisVertical, Minus, Plus, Send, Sparkles } from 'lucide-react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { abiGreeting, api, mockAbiAnswer } from '@/data/repo'
import { useSession } from '@/data/session'
import { useProfile, useSupplier, useUi } from '@/data/hooks'
import type { AbiContext, ChatMessage } from '@/data/types'
import { cn } from '@/shared/lib'
import { renderMarkdown } from '@/shared/markdown'
import { initialsOf } from '@/data/types'

// 右下角黄色浮动按钮
export function AbiFab() {
  const { abiOpen, setAbiOpen } = useUi()
  return (
    <button
      onClick={() => setAbiOpen(!abiOpen)}
      className="fixed bottom-6 right-6 z-50 flex h-14 items-center rounded-2xl bg-accent px-7 text-2xl font-semibold tracking-tight text-ink shadow-[0_6px_20px_rgba(251,234,27,0.45)] transition-transform hover:scale-105"
      aria-label="Open Abi"
    >
      abi
    </button>
  )
}

// 根据当前路由推断上下文：品类页带品类名，供应商页带供应商名
function useAbiContext(): AbiContext {
  const { pathname } = useLocation()
  const parts = pathname.split('/').filter(Boolean)
  const categorySlug = parts[0] === 'category-watch' ? parts[1] ?? null : null
  const supplierId = parts[0] === 'supplier-watch' && parts[1] === 'suppliers' ? parts[2] ?? null : null
  const { data: supplier } = useSupplier(supplierId ?? undefined)
  return {
    route: pathname,
    categoryName: categorySlug ? categorySlug.replace(/-/g, ' ') : null,
    supplierName: supplier?.name ?? null,
  }
}

const DISCLAIMER =
  'Important Disclaimer: Abi uses AI. Responses may be inaccurate or from public sources. Verify information.'

const titleCase = (s: string) => s.replace(/\b\w/g, (c) => c.toUpperCase())

// 根据当前页面给出推荐问题
function suggestions(ctx: AbiContext): string[] {
  if (ctx.supplierName) {
    return [`Assess the risk of ${ctx.supplierName}`, 'Who are the closest alternatives?', `What should I ask ${ctx.supplierName} in an RFP?`]
  }
  if (ctx.categoryName) {
    const cat = titleCase(ctx.categoryName)
    return [`Summarize the key risks in ${cat}`, 'Suggest 3 negotiation levers', 'Which suppliers are most exposed?']
  }
  return ['Which categories need attention?', 'How do I find alternative suppliers?', 'What is an RFx questionnaire used for?']
}

export function AbiPanel() {
  const { abiOpen, setAbiOpen } = useUi()
  const { data: profile } = useProfile()
  const demo = useSession().status === 'demo'
  const ctx = useAbiContext()
  const [messages, setMessages] = useState<ChatMessage[]>([abiGreeting(demo ? null : profile?.full_name)])
  const [input, setInput] = useState('')
  const [historyLoaded, setHistoryLoaded] = useState(false)
  const listRef = useRef<HTMLDivElement>(null)
  const qc = useQueryClient()

  // 切换账号 / 进入 demo 后，用新用户的名字重置开场白
  useEffect(() => {
    setMessages([abiGreeting(demo ? null : profile?.full_name)])
  }, [profile?.full_name, demo])

  // 当前页面相关的推荐问题（登录态由真实模型回答；demo 用本地规则）
  const chips = suggestions(ctx)

  const ask = useMutation({
    // 最近 6 轮对话一起发给模型，追问才能接上前文
    mutationFn: async (question: string) => {
      if (api.mode === 'supabase') {
        const history = messages.filter((m) => m.role === 'user' || m.role === 'assistant').map((m) => ({ role: m.role, content: m.text }))
        return api.askAbi(question, ctx, history.slice(-6))
      }
      return mockAbiAnswer(question, ctx)
    },
  })

  useEffect(() => {
    listRef.current?.scrollTo({ top: listRef.current.scrollHeight })
  }, [messages, ask.isPending])

  if (!abiOpen) return null

  const send = (text = input) => {
    const q = text.trim()
    if (!q || ask.isPending) return
    setInput('')
    if (q.toLowerCase() === 'home') {
      setMessages([abiGreeting(demo ? null : profile?.full_name)])
      return
    }
    setMessages((m) => [...m, { id: `u-${Date.now()}`, role: 'user', text: q }])
    ask.mutate(q, {
      onSuccess: (answer) => {
        setMessages((m) => [...m, { id: `a-${Date.now()}`, role: 'assistant', text: answer }])
        qc.invalidateQueries({ queryKey: ['shortlist'] })
      },
      onError: (e) => {
        setMessages((m) => [...m, { id: `a-err-${Date.now()}`, role: 'assistant', text: `Sorry, I could not answer: ${(e as Error).message}` }])
      },
    })
  }

  return (
    <aside className="fixed inset-y-0 right-0 z-50 flex w-full max-w-[600px] flex-col border-l border-line bg-white shadow-[-12px_0_40px_rgba(15,23,42,0.12)]">
      {/* 标题栏 */}
      <div className="flex items-center justify-between px-6 py-4">
        <h2 className="text-xl font-semibold tracking-tight">This is Abi, your digital assistant</h2>
        <div className="flex items-center gap-2 text-muted">
          <button onClick={() => setAbiOpen(false)} aria-label="Collapse"><ChevronLeft className="size-5" /></button>
          <EllipsisVertical className="size-5" />
          <button onClick={() => setAbiOpen(false)} aria-label="Close"><Minus className="size-5" /></button>
        </div>
      </div>

      <div className="flex flex-1 flex-col overflow-hidden">
        {!historyLoaded && (
          <button onClick={() => setHistoryLoaded(true)} className="mx-auto mt-4 text-sm text-link hover:underline">
            Load previous messages...
          </button>
        )}

        <div ref={listRef} className="thin-scroll flex-1 space-y-5 overflow-y-auto px-6 py-6">
          {messages.map((m) => (
            <div key={m.id} className={cn('flex gap-3', m.role === 'user' && 'flex-row-reverse')}>
              <span className={cn('mt-1 flex size-7 shrink-0 items-center justify-center rounded-full', m.role === 'user' ? 'bg-brand text-white' : 'bg-brand-soft text-brand')}>
                {m.role === 'user' ? initialsOf(profile?.full_name ?? '') : <Sparkles className="size-4" />}
              </span>
              <div className={cn('max-w-[86%] space-y-2 rounded-2xl px-5 py-4 text-[15px] leading-relaxed [&_ul]:my-1 [&_ol]:my-1 [&_li]:leading-relaxed', m.role === 'user' ? 'bg-brand text-white' : 'bg-slate-100 text-ink')}>
                {renderMarkdown(m.text)}
              </div>
            </div>
          ))}
          {ask.isPending && (
            <div className="flex gap-3">
              <span className="mt-1 flex size-7 items-center justify-center rounded-full bg-brand-soft text-brand"><Sparkles className="size-4" /></span>
              <div className="flex items-center gap-2 rounded-2xl bg-slate-100 px-5 py-4 text-sm text-muted">
                Abi is thinking
                {[0, 1, 2].map((i) => (
                  <span key={i} className="size-1.5 animate-pulse rounded-full bg-slate-400" style={{ animationDelay: `${i * 150}ms` }} />
                ))}
              </div>
            </div>
          )}
          {messages.length <= 1 && chips.length > 0 && (
            <div className="flex flex-wrap gap-2 pl-10">
              {chips.map((c) => (
                <button
                  key={c}
                  onClick={() => send(c)}
                  disabled={ask.isPending}
                  className="rounded-full border border-brand-border bg-brand-soft/60 px-3 py-1.5 text-sm text-brand transition-colors hover:bg-brand-border disabled:opacity-50"
                >
                  {c}
                </button>
              ))}
            </div>
          )}
          {messages.length <= 2 && (
            <p className="pl-10 text-sm italic text-muted">
              {DISCLAIMER} <span className="not-italic text-link">Learn More</span> / <span className="not-italic text-link">Terms</span> / <span className="not-italic text-link">Privacy</span>
            </p>
          )}
        </div>

        <div className="border-t border-line p-4">
          <div className="flex items-center gap-3 rounded-2xl border border-line px-3 py-2 shadow-[0_2px_10px_rgba(15,23,42,0.06)] focus-within:border-brand">
            <button className="flex size-8 items-center justify-center rounded-full bg-brand text-white" aria-label="Attach"><Plus className="size-4" /></button>
            <input
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && send()}
              placeholder="Type your message or Type home to restart the conversation"
              className="flex-1 bg-transparent text-[15px] outline-none placeholder:text-muted"
            />
            <button onClick={() => send()} disabled={!input.trim() || ask.isPending} className="text-ink disabled:opacity-40" aria-label="Send"><Send className="size-5" /></button>
          </div>
        </div>
      </div>
    </aside>
  )
}
