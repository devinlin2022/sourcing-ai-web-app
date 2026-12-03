import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { fileURLToPath, URL } from 'node:url'

// GitHub Pages 的项目站点部署在 https://<user>.github.io/<repo>/ 子路径下。
// BASE_PATH 由 workflow 自动注入为 /<仓库名>/，本地开发默认 /sourcing-ai/。
const BASE_PATH = process.env.BASE_PATH || '/sourcing-ai/'

export default defineConfig(({ mode }) => {
  // CI 里未配置的变量会被注入成空字符串，空值会覆盖 .env 文件：这里先清掉
  for (const k of Object.keys(process.env)) {
    if (k.startsWith('VITE_') && process.env[k] === '') delete process.env[k]
  }

  const env = loadEnv(mode, process.cwd(), '')

  // 生产构建必须连上 Supabase，否则会发布一个全是假数据的站点。宁可构建失败，也不要悄悄上线假站。
  if (mode === 'production' && !(env.VITE_SUPABASE_URL && env.VITE_SUPABASE_ANON_KEY)) {
    throw new Error(
      'Build aborted: VITE_SUPABASE_URL / VITE_SUPABASE_ANON_KEY are missing. ' +
        'They should live in .env.production. Refusing to deploy a site that silently shows sample data.',
    )
  }

  return {
    base: BASE_PATH,
    plugins: [react(), tailwindcss()],
    resolve: {
      alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) },
    },
    build: {
      rollupOptions: {
        output: {
          // 第三方库拆成独立文件便于长期缓存；页面按路由懒加载，首屏只下载必要代码
          manualChunks(id) {
            if (!id.includes('node_modules')) return undefined
            if (/node_modules[\\/](@supabase|ws|@realtime|@okto)/.test(id)) return 'supabase'
            return 'vendor'
          },
        },
      },
    },
  }
})
