// Authenticated production regression for Category Spend and server-only AI settings.
// Required: TEST_EMAIL and TEST_PASSWORD. Optional: APP_URL, CHROME_PATH.
// No credentials are printed or persisted by this script.
import { spawn } from 'node:child_process'
import { readFileSync, existsSync, mkdtempSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { createRequire } from 'node:module'
import { fileURLToPath } from 'node:url'

const root = fileURLToPath(new URL('..', import.meta.url))
const require = createRequire(join(root, 'package.json'))
const { createClient } = require('@supabase/supabase-js')
const envFile = readFileSync(join(root, '.env.production'), 'utf8')
const envValue = (key) => envFile.match(new RegExp(`^${key}=(.*)$`, 'm'))?.[1]?.trim()
const email = process.env.TEST_EMAIL
const password = process.env.TEST_PASSWORD
if (!email || !password) throw new Error('Set TEST_EMAIL and TEST_PASSWORD before running this test.')

const appUrl = (process.env.APP_URL ?? 'https://devinlin2022.github.io/sourcing-ai-web-app').replace(/\/$/, '')
const basePath = new URL(appUrl).pathname.replace(/\/$/, '')
const supabase = createClient(envValue('VITE_SUPABASE_URL'), envValue('VITE_SUPABASE_ANON_KEY'), { auth: { persistSession: false, autoRefreshToken: false } })
const { error: authError } = await supabase.auth.signInWithPassword({ email, password })
if (authError) throw new Error(`Supabase sign-in failed: ${authError.message}`)

const chromePath = process.env.CHROME_PATH ?? 'C:/Program Files/Google/Chrome/Application/chrome.exe'
const profile = mkdtempSync(join(tmpdir(), 'sai-e2e-production-'))
const chrome = spawn(chromePath, ['--headless=new', '--disable-gpu', '--no-first-run', '--remote-debugging-port=0', `--user-data-dir=${profile}`, '--window-size=1440,1100', 'about:blank'], { stdio: 'ignore', windowsHide: true })
const delay = (ms) => new Promise((resolve) => setTimeout(resolve, ms))
const categoryName = `QA Spend ${Date.now().toString(36)}`
const categorySpend = 2_500_000
let createdId = null
let ws

async function cleanup() {
  if (!createdId) return
  const { error } = await supabase.from('categories').delete().eq('id', createdId)
  if (error) console.error(`QA Category cleanup failed: ${error.message}`)
  else console.log('PASS: QA Category cleaned up')
}

try {
  const portFile = join(profile, 'DevToolsActivePort')
  let port
  for (let i = 0; i < 100; i++) {
    if (existsSync(portFile)) {
      try {
        port = readFileSync(portFile, 'utf8').split(/\r?\n/)[0]
        if (port) break
      } catch { /* Windows can briefly lock this file. */ }
    }
    await delay(100)
  }
  if (!port) throw new Error('Chrome did not start')
  const targets = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json()
  ws = new WebSocket(targets.find((item) => item.type === 'page').webSocketDebuggerUrl)
  await new Promise((resolve, reject) => {
    ws.addEventListener('open', resolve, { once: true })
    ws.addEventListener('error', reject, { once: true })
  })
  let id = 0
  const pending = new Map()
  const exceptions = []
  ws.addEventListener('message', (event) => {
    const msg = JSON.parse(event.data)
    if (msg.id) {
      const item = pending.get(msg.id)
      if (item) {
        pending.delete(msg.id)
        msg.error ? item.reject(new Error(JSON.stringify(msg.error))) : item.resolve(msg.result)
      }
    } else if (msg.method === 'Runtime.exceptionThrown') exceptions.push(msg.params.exceptionDetails.text)
  })
  const send = (method, params = {}) => new Promise((resolve, reject) => {
    const next = ++id
    pending.set(next, { resolve, reject })
    ws.send(JSON.stringify({ id: next, method, params }))
  })
  const evaluate = async (expression) => {
    let result
    try {
      result = await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true })
    } catch (error) {
      throw new Error(`Evaluation failed for ${expression.slice(0, 160)}: ${error.message}`)
    }
    if (result.exceptionDetails) throw new Error(`${result.exceptionDetails.text}: ${expression.slice(0, 160)}`)
    return result.result.value
  }
  const waitFor = async (expression, label) => {
    for (let i = 0; i < 120; i++) {
      if (await evaluate(expression)) return
      await delay(200)
    }
    throw new Error(`Timeout ${label}: ${await evaluate('location.href + " | " + document.body.innerText.slice(0, 900)')}`)
  }
  const clickText = async (selector, text) => {
    const clicked = await evaluate(`(() => { const el = [...document.querySelectorAll(${JSON.stringify(selector)})].find((node) => node.innerText.toLowerCase().includes(${JSON.stringify(text.toLowerCase())})); if (!el) return false; el.click(); return true; })()`)
    if (!clicked) throw new Error(`Not found: ${selector} ${text}`)
  }
  const setInput = async (selector, value, index = 0) => {
    const changed = await evaluate(`(() => { const el = document.querySelectorAll(${JSON.stringify(selector)})[${index}]; if (!el) return false; const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set; setter.call(el, ${JSON.stringify(value)}); el.dispatchEvent(new Event('input', { bubbles: true })); el.dispatchEvent(new Event('change', { bubbles: true })); return true; })()`)
    if (!changed) throw new Error(`Input not found: ${selector}[${index}]`)
  }
  const kpi = (label) => `[...document.querySelectorAll("div")].find((node) => node.textContent.trim() === ${JSON.stringify(label)})?.nextElementSibling?.textContent`

  await send('Page.enable')
  await send('Runtime.enable')
  await send('Page.navigate', { url: `${appUrl}/category-watch` })
  await waitFor('Boolean(document.body) && (document.body.innerText.includes("Sign in to your workspace") || document.body.innerText.includes("Total Categories"))', 'application')
  if (await evaluate('document.body.innerText.includes("Sign in to your workspace")')) {
    await setInput('input[type=email]', email)
    await setInput('input[type=password]', password)
    await clickText('button', 'Sign in')
  }
  await waitFor(`location.pathname === ${JSON.stringify(`${basePath}/category-watch`)} && document.body.innerText.includes("Total Categories") && !document.body.innerText.includes("Sign in to your workspace")`, 'signed-in Category list')
  await waitFor('Boolean(document.querySelector("button[aria-label=\\"User menu\\"]"))', 'real user identity')
  await waitFor(`Number.isFinite(Number((${kpi('Total Spend :')})?.replace(/[$m]/g, ""))) && Number.isFinite(Number((${kpi('Total Categories :')})))`, 'loaded KPI values')
  const beforeSpend = Number(await evaluate(kpi('Total Spend :')).then((value) => value?.replace(/[$m]/g, '')))
  const beforeCount = Number(await evaluate(kpi('Total Categories :')))
  if (!Number.isFinite(beforeSpend) || !Number.isFinite(beforeCount)) throw new Error('Could not read baseline KPI values')
  console.log(`Baseline: ${beforeCount} categories, $${beforeSpend.toFixed(1)}m Spend`)

  await clickText('button', 'Add Category')
  await waitFor('Boolean(document.querySelector("[role=dialog]"))', 'Add Category dialog')
  await setInput('[role=dialog] input', categoryName, 0)
  await setInput('[role=dialog] input', String(categorySpend), 1)
  await setInput('[role=dialog] input', 'QA · Agriculture & Food', 2)
  await clickText('[role=dialog] button', 'Add Category')
  const expectedSpend = (beforeSpend + categorySpend / 1_000_000).toFixed(1)
  await waitFor(`document.body.innerText.includes(${JSON.stringify(categoryName)}) && document.body.innerText.includes("was added") && document.body.innerText.includes("$${expectedSpend}m")`, 'production Spend update')
  const afterCount = Number(await evaluate(kpi('Total Categories :')))
  if (afterCount !== beforeCount + 1) throw new Error(`Expected Category count ${beforeCount + 1}, received ${afterCount}`)
  const { data: createdRows, error: createdError } = await supabase.from('categories').select('id,spend,created_by').eq('name', categoryName).limit(1)
  if (createdError || !createdRows?.length) throw new Error(`Created Category was not persisted: ${createdError?.message ?? 'row missing'}`)
  createdId = createdRows[0].id
  if (Number(createdRows[0].spend) !== 2.5) throw new Error(`Expected persisted spend 2.5, received ${createdRows[0].spend}`)
  console.log(`PASS: production UI increased Spend $${beforeSpend.toFixed(1)}m → $${expectedSpend}m and count ${beforeCount} → ${afterCount}`)

  const editedSpend = 1_500_000
  const editedName = `${categoryName} Edited`
  const editedExpected = (beforeSpend + editedSpend / 1_000_000).toFixed(1)
  await evaluate(`(() => { const el = [...document.querySelectorAll('button[aria-label]')].find((node) => node.getAttribute('aria-label').includes(${JSON.stringify(`Actions for ${categoryName}`)})); if (!el) return false; el.click(); return true; })()`)
  await waitFor('Boolean(document.querySelector("[role=menu]"))', 'production category actions menu')
  await clickText('[role=menuitem]', 'Edit')
  await waitFor('Boolean(document.querySelector("[role=dialog]"))', 'production edit dialog')
  await setInput('[role=dialog] input', editedName, 0)
  await setInput('[role=dialog] input', String(editedSpend), 1)
  await setInput('[role=dialog] input', 'QA · Agriculture & Food', 2)
  await clickText('[role=dialog] button', 'Save changes')
  await waitFor(`document.querySelector("table").innerText.includes(${JSON.stringify(editedName)}) && document.body.innerText.includes("$${editedExpected}m")`, 'production edit Spend update')
  console.log(`PASS: production row menu edit updates name/spend and Spend $${expectedSpend}m → $${editedExpected}m`)

  await evaluate(`(() => { const el = [...document.querySelectorAll('button[aria-label]')].find((node) => node.getAttribute('aria-label').includes(${JSON.stringify(`Actions for ${editedName}`)})); if (!el) return false; el.click(); return true; })()`)
  await waitFor('Boolean(document.querySelector("[role=menu]"))', 'production edited actions menu')
  await clickText('[role=menuitem]', 'Delete')
  await waitFor('Boolean(document.querySelector("[role=dialog]"))', 'production delete dialog')
  await clickText('[role=dialog] button', 'Delete category')
  await waitFor(`document.body.innerText.includes("$${beforeSpend.toFixed(1)}m") && !document.querySelector("table").innerText.includes(${JSON.stringify(editedName)})`, 'production delete restores Spend')
  createdId = null
  console.log(`PASS: production row menu delete removes the category and restores Spend to $${beforeSpend.toFixed(1)}m`)

  await evaluate('document.querySelector("button[aria-label=\\"User menu\\"]").click()')
  await clickText('a', 'Settings')
  await waitFor('document.body.innerText.includes("AI provider") && document.body.innerText.includes("Key protection")', 'Settings page')
  await waitFor('[...document.querySelectorAll("button")].some((node) => node.innerText.includes("Save settings") && !node.disabled)', 'enabled Settings save button')
  await clickText('button', 'Save settings')
  await waitFor('document.body.innerText.includes("Settings saved") || document.body.innerText.includes("AI settings storage is not installed")', 'settings save result')
  if (await evaluate('document.body.innerText.includes("AI settings storage is not installed")')) throw new Error('Run supabase/05_ai_settings.sql before this regression')
  const { data: safeSettings, error: settingsError } = await supabase.rpc('get_user_ai_settings')
  if (settingsError) throw new Error(settingsError.message)
  const safeRows = Array.isArray(safeSettings) ? safeSettings : [safeSettings]
  if (safeRows.some((row) => row && Object.hasOwn(row, 'api_key'))) throw new Error('Safe RPC leaked an api_key field')
  const { error: directReadError } = await supabase.from('user_ai_settings').select('api_key').limit(1)
  if (!directReadError) throw new Error('Direct authenticated table read unexpectedly exposed API keys')
  console.log('PASS: Settings saves safely; RPC omits api_key and direct table reads are denied')

  if (exceptions.length) throw new Error(exceptions.join('\n'))
  console.log('ALL AUTHENTICATED PRODUCTION TESTS PASSED')
} finally {
  if (ws) ws.close()
  chrome.kill()
  await cleanup()
  await supabase.auth.signOut()
}
