// Headless Chrome smoke test for Demo navigation, Category creation and Corn Benchmark.
// Usage: node scripts/e2e-demo.mjs  (Vite dev server must listen on APP_URL)
import { spawn } from 'node:child_process'
import { readFileSync, existsSync, writeFileSync, mkdtempSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'

const appUrl = (process.env.APP_URL ?? 'http://127.0.0.1:4173').replace(/\/$/, '')
const basePath = new URL(appUrl).pathname.replace(/\/$/, '')
const chromePath = process.env.CHROME_PATH ?? 'C:/Program Files/Google/Chrome/Application/chrome.exe'
const profile = mkdtempSync(join(tmpdir(), 'sai-e2e-demo-'))
const chrome = spawn(chromePath, ['--headless=new', '--disable-gpu', '--no-first-run', '--remote-debugging-port=0', `--user-data-dir=${profile}`, '--window-size=1440,1100', 'about:blank'], { stdio: 'ignore', windowsHide: true })
const delay = (ms) => new Promise((resolve) => setTimeout(resolve, ms))
let ws

try {
  const portFile = join(profile, 'DevToolsActivePort')
  let port
  for (let i = 0; i < 100; i++) {
    if (existsSync(portFile)) {
      try {
        port = readFileSync(portFile, 'utf8').split(/\r?\n/)[0]
        if (port) break
      } catch {
        // Chrome can briefly lock DevToolsActivePort on Windows while it is being written.
      }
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
    const result = await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true })
    if (result.exceptionDetails) throw new Error(result.exceptionDetails.text)
    return result.result.value
  }
  const waitFor = async (expression, label) => {
    for (let i = 0; i < 100; i++) {
      if (await evaluate(expression)) return
      await delay(200)
    }
    throw new Error(`Timeout ${label}: ${await evaluate('location.href + " | " + document.body.innerText.slice(0, 700)')}`)
  }
  const clickText = async (selector, text) => {
    const clicked = await evaluate(`(() => { const el = [...document.querySelectorAll(${JSON.stringify(selector)})].find((node) => node.innerText.toLowerCase().includes(${JSON.stringify(text.toLowerCase())})); if (!el) return false; el.click(); return true; })()`)
    if (!clicked) throw new Error(`Not found: ${selector} ${text}`)
  }
  const setInput = async (selector, value, index = 0) => {
    const changed = await evaluate(`(() => { const el = document.querySelectorAll(${JSON.stringify(selector)})[${index}]; if (!el) return false; const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set; setter.call(el, ${JSON.stringify(value)}); el.dispatchEvent(new Event('input', { bubbles: true })); el.dispatchEvent(new Event('change', { bubbles: true })); return true; })()`)
    if (!changed) throw new Error(`Input not found: ${selector}[${index}]`)
  }

  await send('Page.enable')
  await send('Runtime.enable')
  await send('Page.navigate', { url: `${appUrl}/` })
  await waitFor('document.body.innerText.includes("Sign in to your workspace") || document.body.innerText.includes("Welcome to the demo")', 'initial app')
  if (await evaluate('document.body.innerText.includes("Sign in to your workspace")')) await clickText('button', 'No account? Explore the demo')
  await waitFor('document.body.innerText.includes("Welcome to the demo")', 'demo home')
  if (await evaluate('document.body.innerText.includes("Your plan expires")')) throw new Error('Demo still shows a plan-expiry banner')
  console.log('PASS: demo has no fabricated plan-expiry warning')

  for (const [name, path] of [['Category Watch', '/category-watch'], ['Supplier Watch', '/supplier-watch'], ['Thought Leadership', '/thought-leadership']]) {
    await evaluate('document.querySelector("button[aria-label=Products]").click()')
    await waitFor('Boolean(document.querySelector("[role=menu]"))', `${name} menu`)
    await clickText('[role=menuitem]', name)
    await waitFor(`location.pathname === ${JSON.stringify(`${basePath}${path}`)}`, `${name} navigation`)
    await delay(350)
    console.log(`PASS: Products → ${name}`)
  }

  await send('Page.navigate', { url: `${appUrl}/category-watch` })
  await waitFor('document.body.innerText.includes("Total Categories") && document.body.innerText.includes("$5.0m")', 'four-category Category list')
  const initialCount = await evaluate('[...document.querySelectorAll("div")].find((node) => node.textContent.trim() === "Total Categories :")?.nextElementSibling?.textContent')
  if (initialCount !== '4') throw new Error(`Expected 4 Demo categories and $5.0m Spend, received count ${initialCount}`)
  console.log('PASS: Demo starts with 4 categories and dynamically calculated $5.0m Spend')
  await clickText('button', 'Add Category')
  await waitFor('Boolean(document.querySelector("[role=dialog]"))', 'Add Category dialog')
  await setInput('[role=dialog] input', 'Test Cocoa', 0)
  await setInput('[role=dialog] input', '2500000', 1)
  await setInput('[role=dialog] input', 'Agriculture & Food', 2)
  await clickText('[role=dialog] button', 'Add Category')
  await waitFor('document.body.innerText.includes("Test Cocoa") && document.body.innerText.includes("was added") && document.body.innerText.includes("$7.5m")', 'category created and Spend updated')
  const updatedCount = await evaluate('[...document.querySelectorAll("div")].find((node) => node.textContent.trim() === "Total Categories :")?.nextElementSibling?.textContent')
  if (updatedCount !== '5') throw new Error(`Expected 5 categories after adding Test Cocoa, received ${updatedCount}`)
  if (!await evaluate('document.body.innerText.includes("Start benchmark")')) throw new Error('New row lacks Start benchmark')
  console.log('PASS: category insertion increases Demo Spend $5.0m → $7.5m and count 4 → 5')

  // Edit and delete the user-created category through the row actions menu.
  await evaluate(`(() => { const el = [...document.querySelectorAll('button[aria-label]')].find((node) => node.getAttribute('aria-label').includes('Actions for Test Cocoa')); if (!el) return false; el.click(); return true; })()`)
  await waitFor('Boolean(document.querySelector("[role=menu]"))', 'Test Cocoa actions menu')
  await clickText('[role=menuitem]', 'Edit')
  await waitFor('Boolean(document.querySelector("[role=dialog]"))', 'Edit Category dialog')
  await setInput('[role=dialog] input', 'Test Cocoa Edited', 0)
  await setInput('[role=dialog] input', '4000000', 1)
  await setInput('[role=dialog] input', 'QA · Agriculture & Food', 2)
  await clickText('[role=dialog] button', 'Save changes')
  await waitFor('document.body.innerText.includes("Test Cocoa Edited") && document.body.innerText.includes("$9.0m") && document.body.innerText.includes("was updated")', 'category edited and Spend updated')
  console.log('PASS: row menu edit updates name/spend and recalculates Demo Spend $7.5m → $9.0m')

  await evaluate(`(() => { const el = [...document.querySelectorAll('button[aria-label]')].find((node) => node.getAttribute('aria-label').includes('Actions for Test Cocoa Edited')); if (!el) return false; el.click(); return true; })()`)
  await waitFor('Boolean(document.querySelector("[role=menu]"))', 'edited category actions menu')
  await clickText('[role=menuitem]', 'Delete')
  await waitFor('Boolean(document.querySelector("[role=dialog]"))', 'delete confirm dialog')
  await clickText('[role=dialog] button', 'Delete category')
  await waitFor('document.body.innerText.includes("$5.0m") && document.body.innerText.includes("was deleted") && !document.querySelector("table").innerText.includes("Test Cocoa Edited")', 'category deleted and Spend restored')
  console.log('PASS: row menu delete removes the category and restores Demo Spend to $5.0m')

  // Delete a built-in sample category (created_by IS NULL) to verify the
  // 06_category_manage.sql-equivalent mock behaviour: shared rows can be removed.
  await evaluate(`(() => { const el = [...document.querySelectorAll('button[aria-label]')].find((node) => node.getAttribute('aria-label').includes('Actions for Palm Kernel Oil')); if (!el) return false; el.click(); return true; })()`)
  await waitFor('Boolean(document.querySelector("[role=menu]"))', 'Palm Kernel Oil actions menu')
  await clickText('[role=menuitem]', 'Delete')
  await waitFor('Boolean(document.querySelector("[role=dialog]"))', 'delete built-in confirm dialog')
  await clickText('[role=dialog] button', 'Delete category')
  await waitFor('document.body.innerText.includes("$4.0m") && document.body.innerText.includes("was deleted") && !document.querySelector("table").innerText.includes("Palm Kernel Oil")', 'built-in category deleted and Spend recalculated')
  const builtinDeletedCount = await evaluate('[...document.querySelectorAll("div")].find((node) => node.textContent.trim() === "Total Categories :")?.nextElementSibling?.textContent')
  if (builtinDeletedCount !== '3') throw new Error(`Expected 3 categories after deleting Palm Kernel Oil, received ${builtinDeletedCount}`)
  console.log('PASS: row menu delete removes a built-in sample category and recalculates Demo Spend $5.0m → $4.0m (count 4 → 3)')

  await send('Page.navigate', { url: `${appUrl}/category-watch/corn/benchmark/cost-optimization` })
  await waitFor('document.body.innerText.includes("Supplier quotation cost breakdown")', 'Corn cost breakdown')
  for (const text of ['Cargill', 'ADM', 'Bunge', 'Raw material', 'Freight & logistics', 'Duties & tariffs', 'Overhead & supplier margin']) {
    if (!await evaluate(`document.body.innerText.includes(${JSON.stringify(text)})`)) throw new Error(`Missing cost breakdown: ${text}`)
  }
  if (process.env.SCREENSHOT_PATH) {
    await evaluate('[...document.querySelectorAll("h3")].find((el) => el.innerText.includes("Supplier quotation cost breakdown"))?.scrollIntoView({ block: "start" })')
    await delay(300)
    const shot = await send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: false })
    writeFileSync(process.env.SCREENSHOT_PATH, Buffer.from(shot.data, 'base64'))
  }
  console.log('PASS: Corn seven-component cost breakdown rendered')

  await send('Page.navigate', { url: `${appUrl}/category-watch/corn/benchmark/cost-optimization/build` })
  await waitFor('document.body.innerText.includes("How much inventory do you hold")', 'inventory question')
  await setInput('input[type=range]', '6')
  await clickText('button', 'Next')
  await waitFor('document.body.innerText.includes("forecast accuracy")', 'forecast question')
  await setInput('input[type=range]', '80')
  await clickText('button', 'Next')
  await waitFor('document.body.innerText.includes("replenishment model")', 'replenishment question')
  await clickText('button', 'Reorder point')
  await clickText('button', 'Next')
  await waitFor('document.body.innerText.includes("Minimum order quantity")', 'next factor')
  const score = await evaluate('JSON.parse(localStorage.getItem("sourcing-ai:benchmarks"))["cat-corn"].inventory_control.score')
  if (score !== 7.2) throw new Error(`Expected saved inventory score 7.2, received ${score}`)
  const answer = await evaluate('JSON.parse(localStorage.getItem("sourcing-ai:benchmark-answers"))["cat-corn"].inventory_control.q3.value')
  if (answer !== 1) throw new Error(`Expected persisted choice index 1, received ${answer}`)
  console.log('PASS: wizard scoring and answer persistence (inventory score 7.2)')
  console.log(`Runtime exceptions: ${exceptions.length}`)
  if (exceptions.length) throw new Error(exceptions.join('\n'))
  console.log('ALL LOCAL INTERACTION TESTS PASSED')
} finally {
  if (ws) ws.close()
  chrome.kill()
}
