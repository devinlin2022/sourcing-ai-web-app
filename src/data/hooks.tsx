import { createContext, useContext, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { api } from './repo'
import { signOut, useSession } from './session'
import { supabaseApi } from './supabaseRepo'
import type { AiSettings, DiscoveryResponse, PlanTier, Profile, SaveAiSettingsInput, Supplier } from './types'

// ---- 套餐 → 功能放权（后端 RLS 用同一张 plan_features 表再卡一道）----
export const PLAN_FEATURES: Record<PlanTier, string[]> = {
  trial: ['category_watch', 'supplier_watch', 'thought_leadership', 'abi', 'rfp'],
  basic: ['category_watch', 'supplier_watch', 'thought_leadership', 'abi', 'rfp', 'mmd'],
  pro: ['category_watch', 'supplier_watch', 'thought_leadership', 'abi', 'rfp', 'mmd', 'risk_mitigation'],
  enterprise: [
    'category_watch', 'supplier_watch', 'thought_leadership', 'abi', 'rfp', 'mmd', 'risk_mitigation', 'strategy_flexibility',
  ],
}

export const PLAN_LABEL: Record<PlanTier, string> = {
  trial: 'Trial',
  basic: 'Basic',
  pro: 'Pro',
  enterprise: 'Enterprise',
}

export function hasFeature(plan: PlanTier, feature: string) {
  return PLAN_FEATURES[plan]?.includes(feature) ?? false
}

// ---- Profile / 套餐 ----
export function useProfile() {
  return useQuery<Profile, Error>({ queryKey: ['profile'], queryFn: () => api.getProfile(), staleTime: 60_000 })
}

export function useFeature(feature: string) {
  const { data: profile } = useProfile()
  return profile ? hasFeature(profile.plan_tier, feature) : false
}

// ---- 登录状态（version 2：Supabase Auth；未登录可进入 demo 示例库）----
export const useSignedIn = () => useSession().status === 'signed-in'

interface SignUpInput {
  email: string
  password: string
  full_name: string
  company: string
}
export const useSignIn = () =>
  useMutation({ mutationFn: (v: { email: string; password: string }) => supabaseApi.signIn(v.email, v.password) })
export const useSignUp = () => useMutation({ mutationFn: (v: SignUpInput) => supabaseApi.signUp(v.email, v.password, v.full_name, v.company) })
export const useResendConfirmation = () => useMutation({ mutationFn: (email: string) => supabaseApi.resendConfirmation(email) })
export const useSignOut = () => useMutation({ mutationFn: () => signOut() })

export function useAiSettings() {
  const enabled = useSession().status === 'signed-in'
  return useQuery<AiSettings, Error>({
    queryKey: ['ai-settings'],
    queryFn: () => supabaseApi.getAiSettings(),
    enabled,
    retry: false,
  })
}

export function useSaveAiSettings() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (input: SaveAiSettingsInput) => supabaseApi.saveAiSettings(input),
    onSuccess: (settings) => qc.setQueryData(['ai-settings'], settings),
  })
}

// ---- 数据查询 ----
export const useCategories = () =>
  useQuery({ queryKey: ['categories'], queryFn: () => api.getCategories() })

export const useCreateCategory = () => {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (input: Parameters<typeof api.createCategory>[0]) => api.createCategory(input),
    onSuccess: () => Promise.all([
      qc.invalidateQueries({ queryKey: ['categories'] }),
      qc.invalidateQueries({ queryKey: ['total-spend'] }),
    ]),
  })
}

export const useUpdateCategory = () => {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ id, input }: { id: string; input: Parameters<typeof api.updateCategory>[1] }) => api.updateCategory(id, input),
    onSuccess: (updated) => Promise.all([
      qc.invalidateQueries({ queryKey: ['categories'] }),
      qc.invalidateQueries({ queryKey: ['total-spend'] }),
      qc.setQueryData(['category', updated.slug], updated),
    ]),
  })
}

export const useDeleteCategory = () => {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (id: string) => api.deleteCategory(id),
    onSuccess: () => Promise.all([
      qc.invalidateQueries({ queryKey: ['categories'] }),
      qc.invalidateQueries({ queryKey: ['total-spend'] }),
      qc.invalidateQueries({ predicate: (query) => query.queryKey[0] === 'category' }),
    ]),
  })
}

export const useTotalSpend = () =>
  useQuery({ queryKey: ['total-spend'], queryFn: () => api.getTotalSpend() })

export const useCategory = (slug?: string) =>
  useQuery({ queryKey: ['category', slug], queryFn: () => api.getCategory(slug ?? ''), enabled: Boolean(slug) })

export const useAdvisories = (categoryId?: string) =>
  useQuery({ queryKey: ['advisories', categoryId], queryFn: () => api.getAdvisories(categoryId ?? ''), enabled: Boolean(categoryId) })

export const useReports = (categoryId?: string) =>
  useQuery({ queryKey: ['reports', categoryId], queryFn: () => api.getReports(categoryId ?? ''), enabled: Boolean(categoryId) })

export const useRiskOverview = () =>
  useQuery({ queryKey: ['risk-overview'], queryFn: () => api.getRiskOverview() })

export const useSuppliers = () =>
  useQuery({ queryKey: ['suppliers'], queryFn: () => api.getSuppliers() })

export const useSupplier = (id?: string) =>
  useQuery({ queryKey: ['supplier', id], queryFn: () => api.getSupplier(id ?? ''), enabled: Boolean(id) })

export const useThoughtItems = () =>
  useQuery({ queryKey: ['thought'], queryFn: () => api.getThoughtItems() })

export const useRfpTemplates = () =>
  useQuery({ queryKey: ['rfp-templates'], queryFn: () => api.getRfpTemplates() })

export const useRfpSessions = (categoryId?: string) =>
  useQuery({
    queryKey: ['rfp-sessions', categoryId],
    queryFn: () => api.getRfpSessions(categoryId ?? ''),
    enabled: Boolean(categoryId),
  })

export const useShortlist = () =>
  useQuery({ queryKey: ['shortlist'], queryFn: () => api.getShortlist() })

export const useSaveRfp = () => {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (s: Parameters<typeof api.saveRfpSession>[0]) => api.saveRfpSession(s),
    onSuccess: (saved) => qc.invalidateQueries({ queryKey: ['rfp-sessions', saved.category_id] }),
  })
}

export const useAddToShortlist = () => {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (v: { supplierId: string; categoryId: string | null }) => api.addToShortlist(v.supplierId, v.categoryId),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['shortlist'] }),
  })
}

export const useDiscovery = () =>
  useMutation({ mutationFn: (v: Parameters<typeof api.runDiscovery>[0]) => api.runDiscovery(v) })

export const useBenchmarks = (categoryId?: string) =>
  useQuery({ queryKey: ['benchmarks', categoryId], queryFn: () => api.getBenchmarks(categoryId ?? ''), enabled: Boolean(categoryId) })

export const useCostBreakdown = (categoryId?: string) =>
  useQuery({ queryKey: ['cost-breakdown', categoryId], queryFn: () => api.getCostBreakdown(categoryId ?? ''), enabled: Boolean(categoryId), retry: false })

export const useSaveBenchmark = () => {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (v: Parameters<typeof api.saveBenchmark>) => api.saveBenchmark(...v),
    onSuccess: (_d, v) => qc.invalidateQueries({ queryKey: ['benchmarks', v[0]] }),
  })
}

/** RFx 问卷：Abi 为某一题起草示例答案 */
export const useDraftRfp = () =>
  useMutation({ mutationFn: (input: Parameters<typeof api.draftRfpAnswer>[0]) => api.draftRfpAnswer(input) })

// ---- 轻量全局 UI 状态 ----
interface UiState {
  tocOpen: boolean
  setTocOpen: (v: boolean) => void
  abiOpen: boolean
  setAbiOpen: (v: boolean) => void
  discovery: { req: Parameters<typeof api.runDiscovery>[0]; results: Supplier[]; minutes: number; provider: DiscoveryResponse['provider'] } | null
  setDiscovery: (v: UiState['discovery']) => void
}
const UiCtx = createContext<UiState | null>(null)

export function UiProvider({ children }: { children: React.ReactNode }) {
  const [abiOpen, setAbiOpen] = useState(false)
  const [tocOpen, setTocOpen] = useState(false)
  const [discovery, setDiscovery] = useState<UiState['discovery']>(null)
  return (
    <UiCtx.Provider value={{ abiOpen, setAbiOpen, tocOpen, setTocOpen, discovery, setDiscovery }}>
      {children}
    </UiCtx.Provider>
  )
}

export function useUi() {
  const v = useContext(UiCtx)
  if (!v) throw new Error('useUi 必须在 UiProvider 内使用')
  return v
}
