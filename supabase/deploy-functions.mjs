// 部署 Edge Functions 到 Supabase（不需要 Docker / Supabase CLI）。
//
//   node supabase/deploy-functions.mjs --bundle-only        只打包（不需要 token），产物在 supabase/build/
//   node supabase/deploy-functions.mjs                        打包 + 部署 + 写入 secrets
//
// 需要的东西：
//   - project ref：自动从 .env.local 的 VITE_SUPABASE_URL 读取，或用 --project <ref>
//   - Supabase 个人访问令牌（Supabase → Account → Access Tokens）：
//       环境变量 SUPABASE_ACCESS_TOKEN，或参数 --token <token>，或文件 supabase/.access-token
//   - secrets：supabase/.secrets.json（已 gitignore），键名即 Edge Function 里的环境变量名
//
// 两种用法二选一：
//   A) 运行本脚本自动部署；
//   B) 只运行 --bundle-only，然后在 Supabase 控制台 → Edge Functions → Create a new function，
//      把 supabase/build/abi.bundle.js 的内容粘贴进去，再在该函数的 Secrets 里手动添加 .secrets.json 的键值。

import { readFileSync, writeFileSync, existsSync, mkdirSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { createRequire } from 'node:module'

const here = dirname(fileURLToPath(import.meta.url))
const root = resolve(here, '..')
const require = createRequire(join(root, 'package.json'))
const { build } = require('esbuild')

// [源码目录, Supabase 里的函数名]；函数名与 .env.production 里的 VITE_*_FUNCTION 保持一致
const FN_NAMES = {
  abi: (readFileSync(join(root, '.env.production'), 'utf8').match(/^VITE_ABI_FUNCTION=(.*)$/m)?.[1]?.trim() || 'abi'),
  discovery: (readFileSync(join(root, '.env.production'), 'utf8').match(/^VITE_DISCOVERY_FUNCTION=(.*)$/m)?.[1]?.trim() || 'discovery'),
}
const FUNCTIONS = Object.keys(FN_NAMES)
const args = process.argv.slice(2)
const flag = (name) => {
  const i = args.indexOf(name)
  return i >= 0 ? args[i + 1] : null
}
const bundleOnly = args.includes('--bundle-only')

function projectRef() {
  const explicit = flag('--project')
  if (explicit) return explicit
  const envFile = join(root, '.env.local')
  if (existsSync(envFile)) {
    const line = readFileSync(envFile, 'utf8').split(/\r?\n/).find((l) => l.startsWith('VITE_SUPABASE_URL='))
    const m = line?.match(/https:\/\/([a-z0-9]+)\.supabase\.co/)
    if (m) return m[1]
  }
  throw new Error('找不到 project ref：请设置 .env.local 的 VITE_SUPABASE_URL，或传 --project <ref>')
}
function accessToken() {
  const explicit = flag('--token')
  if (explicit) return explicit
  if (process.env.SUPABASE_ACCESS_TOKEN) return process.env.SUPABASE_ACCESS_TOKEN
  const file = join(here, '.access-token')
  if (existsSync(file)) return readFileSync(file, 'utf8').trim()
  return null
}

async function bundleAll() {
  const outDir = join(here, 'build')
  mkdirSync(outDir, { recursive: true })
  const outputs = {}
  for (const fn of FUNCTIONS) {
    const outfile = join(outDir, `${fn}.bundle.js`)
    await build({
      entryPoints: [join(here, 'functions', fn, 'index.ts')],
      outfile,
      bundle: true,
      format: 'esm',
      platform: 'neutral',
      target: 'esnext',
      mainFields: ['module', 'main'],
      conditions: ['workerd', 'worker', 'browser', 'import'],
      // jsr:/npm:/https: 的裸导入保持原样，由 Supabase 运行时解析（与 Supabase CLI 行为一致）
      plugins: [
        {
          name: 'keep-runtime-imports',
          setup(b) {
            b.onResolve({ filter: /^(jsr|npm|https?):/ }, (a) => ({ path: a.path, external: true }))
          },
        },
      ],
      legalComments: 'none',
      logLevel: 'error',
    })
    outputs[fn] = readFileSync(outfile, 'utf8')
    console.log(`bundled ${fn} -> ${outfile} (${(outputs[fn].length / 1024).toFixed(1)} KB)`)
  }
  return outputs
}

async function api(token, method, path, body) {
  const res = await fetch(`https://api.supabase.com/v1${path}`, {
    method,
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: body ? JSON.stringify(body) : undefined,
  })
  const text = await res.text()
  if (!res.ok) throw new Error(`${method} ${path} -> ${res.status}: ${text.slice(0, 300)}`)
  return text ? JSON.parse(text) : null
}

async function deployAll(ref, token, bundles) {
  const existing = new Set(((await api(token, 'GET', `/projects/${ref}/functions`)) ?? []).map((f) => f.slug ?? f.id))
  for (const fn of FUNCTIONS) {
    const slug = FN_NAMES[fn]
    if (existing.has(slug)) {
      await api(token, 'PATCH', `/projects/${ref}/functions/${slug}`, { body: bundles[fn], verify_jwt: true })
      console.log(`updated function ${fn}`)
    } else {
      await api(token, 'POST', `/projects/${ref}/functions`, { slug, name: slug, body: bundles[fn], verify_jwt: true })
      console.log(`created function ${fn}`)
    }
  }
}

async function setSecrets(ref, token) {
  const file = join(here, '.secrets.json')
  if (!existsSync(file)) {
    console.log('没有 supabase/.secrets.json，跳过 secrets')
    return
  }
  const raw = JSON.parse(readFileSync(file, 'utf8'))
  const entries = Object.entries(raw).filter(([k]) => !k.startsWith('_'))
  if (!entries.length) return
  await api(token, 'POST', `/projects/${ref}/secrets`, entries.map(([name, value]) => ({ name, value: String(value) })))
  console.log(`secrets set: ${entries.map(([k]) => k).join(', ')}`)
}

async function smokeTest(ref) {
  const url = `https://${ref}.supabase.co/functions/v1`
  for (const fn of FUNCTIONS) {
    const res = await fetch(`${url}/${FN_NAMES[fn]}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}' })
    // 没带登录信息时，期望 401；404 说明没部署成功
    console.log(`${fn}: HTTP ${res.status} ${res.status === 401 ? '(deployed, JWT check active)' : res.status === 404 ? '(NOT deployed)' : '(check verify_jwt setting)'}`)
  }
}

const ref = projectRef()
const bundles = await bundleAll()
console.log(`project: ${ref}`)
if (bundleOnly) {
  console.log('仅打包模式：没有部署。粘贴到控制台用 supabase/build/*.bundle.js')
} else {
  const token = accessToken()
  if (!token) {
    console.log('\n没有找到 Supabase access token，未部署。三种方式任选：')
    console.log('  1) 环境变量 SUPABASE_ACCESS_TOKEN')
    console.log('  2) 参数 --token <token>')
    console.log('  3) 文件 supabase/.access-token')
    process.exit(1)
  }
  await deployAll(ref, token, bundles)
  await setSecrets(ref, token)
  // 新函数第一次冷启动需要几秒
  await new Promise((r) => setTimeout(r, 4000))
  await smokeTest(ref)
  writeFileSync(join(here, 'build', '.deployed'), new Date().toISOString())
}
