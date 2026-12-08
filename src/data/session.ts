import { useSyncExternalStore } from 'react'
import type { QueryClient } from '@tanstack/react-query'
import { getSupabase, supabaseConfigured } from './supabase'

// ---- 会话与模式：demo（本地模拟数据） / supabase（登录后的真实数据）----
// 判定优先级：已登录 > demo 标记 > 未登录（显示登录页）
export const DEMO_KEY = 'sourcing-ai:demo'
const SHORTLIST_KEY = 'sourcing-ai:shortlist'

export type SessionStatus = 'loading' | 'demo' | 'anon' | 'signed-in'
export type ApiMode = 'mock' | 'supabase'
export interface SessionSnapshot {
  status: SessionStatus
  mode: ApiMode
}

const readDemoFlag = () => {
  try {
    return localStorage.getItem(DEMO_KEY) === '1'
  } catch {
    return false
  }
}
const writeDemoFlag = (on: boolean) => {
  try {
    if (on) localStorage.setItem(DEMO_KEY, '1')
    else localStorage.removeItem(DEMO_KEY)
  } catch {
    /* ignore */
  }
}

let session: boolean | null = null // null = 尚未读取到 Supabase 会话
let demo = false
let snapshot: SessionSnapshot | null = null
let inited = false
let qc: QueryClient | null = null
const listeners = new Set<() => void>()

function compute(): SessionSnapshot {
  // 没有配置 Supabase（纯静态预览）：直接进入示例工作区
  if (!supabaseConfigured) return { status: 'demo', mode: 'mock' }
  if (session) return { status: 'signed-in', mode: 'supabase' }
  if (demo) return { status: 'demo', mode: 'mock' }
  if (session === null) return { status: 'loading', mode: 'supabase' }
  return { status: 'anon', mode: 'supabase' }
}

function emit(resetCache = false) {
  const next = compute()
  const changed = !snapshot || snapshot.status !== next.status || snapshot.mode !== next.mode
  snapshot = next
  if (resetCache || changed) qc?.clear()
  if (changed || resetCache) listeners.forEach((l) => l())
}

export function registerQueryClient(client: QueryClient) {
  qc = client
}

export function initSession() {
  if (inited) return
  inited = true
  demo = readDemoFlag()
  if (demo) seedDemo() // 刷新页面仍停留在 demo 时，保证预置数据存在
  if (!supabaseConfigured) {
    emit()
    return
  }
  const sb = getSupabase()
  sb.auth.onAuthStateChange((_event, s) => {
    session = Boolean(s)
    if (session) writeDemoFlag(false)
    demo = readDemoFlag()
    emit(true)
  })
  sb.auth.getSession().then(({ data }) => {
    if (session === null) {
      session = Boolean(data.session)
      emit(true)
    }
  })
  window.addEventListener('storage', (e) => {
    if (e.key === DEMO_KEY || e.key === null) {
      demo = readDemoFlag()
      emit(true)
    }
  })
}

function subscribe(l: () => void) {
  listeners.add(l)
  return () => {
    listeners.delete(l)
  }
}
function getSnapshot() {
  // useSyncExternalStore requires a referentially stable snapshot. Returning
  // compute() directly while session is null creates a new object on every
  // React read and can trigger minified React error #185 (maximum update depth).
  if (!snapshot) snapshot = compute()
  return snapshot
}
const SERVER_SNAPSHOT: SessionSnapshot = supabaseConfigured
  ? { status: 'loading', mode: 'supabase' }
  : { status: 'demo', mode: 'mock' }
function getServerSnapshot(): SessionSnapshot {
  return SERVER_SNAPSHOT
}

export function useSession(): SessionSnapshot {
  return useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot)
}

/** 当前应使用哪套数据实现（demo → mock；登录 → supabase） */
export function getMode(): ApiMode {
  return snapshot?.mode ?? (supabaseConfigured ? 'supabase' : 'mock')
}

// Demo 预置一份 shortlist，让 Shortlist 页面有内容可看；用户之后可在页面里继续增删
const DEMO_SHORTLIST = [
  { id: 'sl-demo-bunge', supplier_id: 'sup-bunge', category_id: 'cat-corn' },
  { id: 'sl-demo-cargill', supplier_id: 'sup-cargill', category_id: 'cat-corn' },
  { id: 'sl-demo-adm', supplier_id: 'sup-adm', category_id: 'cat-corn' },
]
function seedDemo() {
  try {
    if (localStorage.getItem(SHORTLIST_KEY) === null) localStorage.setItem(SHORTLIST_KEY, JSON.stringify(DEMO_SHORTLIST))
  } catch {
    /* ignore */
  }
}

export function enterDemo() {
  seedDemo()
  writeDemoFlag(true)
  demo = true
  emit(true)
}

export function exitDemo() {
  writeDemoFlag(false)
  demo = false
  emit(true)
}

export async function signOut() {
  writeDemoFlag(false)
  demo = false
  if (supabaseConfigured) await getSupabase().auth.signOut()
  session = false
  emit(true)
}
