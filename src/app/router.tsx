import { lazy, Suspense } from 'react'
import { Route, Routes } from 'react-router-dom'
import { Gate } from './Shell'

// 页面按路由懒加载：首屏只下载首页需要的代码，其余页面点进去时再加载
const Home = lazy(() => import('@/features/home/Home').then((m) => ({ default: m.Home })))
const CategoryList = lazy(() => import('@/features/category-watch/CategoryWatch').then((m) => ({ default: m.CategoryList })))
const CategoryDetail = lazy(() => import('@/features/category-watch/CategoryWatch').then((m) => ({ default: m.CategoryDetail })))
const BenchmarkDetail = lazy(() => import('@/features/category-watch/Benchmark').then((m) => ({ default: m.BenchmarkDetail })))
const BenchmarkWizard = lazy(() => import('@/features/category-watch/Benchmark').then((m) => ({ default: m.BenchmarkWizard })))
const RfpList = lazy(() => import('@/features/category-watch/Rfp').then((m) => ({ default: m.RfpList })))
const RfpEditor = lazy(() => import('@/features/category-watch/Rfp').then((m) => ({ default: m.RfpEditor })))
const SupplierWatch = lazy(() => import('@/features/supplier-watch/SupplierWatch').then((m) => ({ default: m.SupplierWatch })))
const DiscoveryWizard = lazy(() => import('@/features/supplier-watch/SupplierWatch').then((m) => ({ default: m.DiscoveryWizard })))
const DiscoveryResults = lazy(() => import('@/features/supplier-watch/SupplierWatch').then((m) => ({ default: m.DiscoveryResults })))
const Shortlist = lazy(() => import('@/features/supplier-watch/SupplierWatch').then((m) => ({ default: m.Shortlist })))
const SupplierProfile = lazy(() => import('@/features/supplier-watch/SupplierProfile').then((m) => ({ default: m.SupplierProfile })))
const ThoughtLeadership = lazy(() => import('@/features/thought-leadership/ThoughtLeadership').then((m) => ({ default: m.ThoughtLeadership })))
const Settings = lazy(() => import('./Settings').then((m) => ({ default: m.Settings })))
const DivisionComparison = lazy(() => import('@/features/spend-data/DivisionComparison').then((m) => ({ default: m.DivisionComparison })))
const RfxLauncher = lazy(() => import('@/features/spend-data/RfxLauncher').then((m) => ({ default: m.RfxLauncher })))

function RouteLoading() {
  return (
    <div className="flex min-h-[50vh] items-center justify-center text-sm text-muted" role="status">
      Loading…
    </div>
  )
}

export function AppRoutes() {
  return (
    <Suspense fallback={<RouteLoading />}>
      <Routes>
        <Route element={<Gate />}>
          <Route index element={<Home />} />

          <Route path="category-watch">
            <Route index element={<CategoryList />} />
            <Route path=":slug">
              <Route index element={<CategoryDetail />} />
              <Route path="benchmark/:group" element={<BenchmarkDetail />} />
              <Route path="benchmark/:group/build" element={<BenchmarkWizard />} />
              <Route path="rfp" element={<RfpList />} />
              <Route path="rfp/:sessionId" element={<RfpEditor />} />
            </Route>
          </Route>

          <Route path="supplier-watch">
            <Route index element={<SupplierWatch />} />
            <Route path="discovery" element={<DiscoveryWizard />} />
            <Route path="discovery/results" element={<DiscoveryResults />} />
            <Route path="shortlist" element={<Shortlist />} />
            <Route path="suppliers/:id" element={<SupplierProfile />} />
          </Route>

          <Route path="thought-leadership" element={<ThoughtLeadership />} />
          <Route path="settings" element={<Settings />} />
          <Route path="division-comparison" element={<DivisionComparison />} />
          <Route path="rfx/new" element={<RfxLauncher />} />
          <Route path="*" element={<Home />} />
        </Route>
      </Routes>
    </Suspense>
  )
}
