import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { Gate } from './app/Shell'
import { AppRoutes } from './app/router'
import { UiProvider } from './data/hooks'
import { initSession, registerQueryClient } from './data/session'
import './styles/index.css'

// GitHub Pages 项目站点部署在 /<repo>/ 子路径下，路由 basename 必须与 Vite base 一致
const basename = import.meta.env.BASE_URL.replace(/\/$/, '')

const queryClient = new QueryClient({ defaultOptions: { queries: { retry: 1, refetchOnWindowFocus: false } } })
registerQueryClient(queryClient)
initSession()

createRoot(document.getElementById('root')!).render(
  <QueryClientProvider client={queryClient}>
    <BrowserRouter basename={basename}>
      <UiProvider>
        <AppRoutes />
      </UiProvider>
    </BrowserRouter>
  </QueryClientProvider>,
)
