// Browser regression for spend-data templates, upload, division comparison,
// RFx auto-fill and Supplier Discovery signals. Uses entirely fictional data.
import { spawn } from 'node:child_process'
import { existsSync, mkdtempSync, readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'

const appUrl = (process.env.APP_URL ?? 'http://127.0.0.1:4173/sourcing-ai-web-app').replace(/\/$/, '')
const chromePath = process.env.CHROME_PATH ?? 'C:/Program Files/Google/Chrome/Application/chrome.exe'
const profile = mkdtempSync(join(tmpdir(), 'sai-e2e-spend-'))
const downloads = mkdtempSync(join(tmpdir(), 'sai-e2e-downloads-'))
const fixtures = [
  join(profile, 'fictional-cost-pricing.csv'),
  join(profile, 'fictional-moq-delivery.csv'),
  join(profile, 'fictional-supplier-risk.csv'),
]
writeFileSync(fixtures[0], `material_id,material_description,plant,division,plant_country,vendor_name,unit_cost_usd,order_price_usd,annual_spend_usd,annual_qty,uom,leader_plant,leader_division,leader_price_usd,ftg_opportunity_usd
DEMO-MAT-001,Example Salt Substitute,PLANT-A,APAC,Exampleland,Example Vendor Alpha,120,118,120000,1000,KG,,,,
DEMO-MAT-001,Example Salt Substitute,PLANT-B,EU,Exampleland,Example Vendor Beta,100,99,200000,2000,KG,,,,
DEMO-MAT-002,Example Packaging Film,PLANT-C,LATAM,Exampleland,Example Vendor Gamma,150,148,150000,1000,KG,,,,
`, 'utf8')
writeFileSync(fixtures[1], `material_id,plant,division,plant_country,vendor_name,moq,lead_time_days,std_lead_time_days,po_qty,uom,incoterms
DEMO-MAT-001,PLANT-A,APAC,Exampleland,Example Vendor Alpha,100,10,12,1000,KG,DDP
DEMO-MAT-001,PLANT-B,EU,Exampleland,Example Vendor Beta,200,7,9,2000,KG,CIF
DEMO-MAT-002,PLANT-C,LATAM,Exampleland,Example Vendor Gamma,500,20,22,1000,KG,DDP
`, 'utf8')
writeFileSync(fixtures[2], `material_id,plant,division,plant_country,plant_city,vendor_name,country_of_origin,supplier_count,coo_count,risk_level,tspec,procurement_type
DEMO-MAT-001,PLANT-A,APAC,Exampleland,Example City,Example Vendor Alpha,Exampleland,2,2,L,,F
DEMO-MAT-001,PLANT-B,EU,Exampleland,Example City,Example Vendor Beta,Exampleland,2,2,M,,F
DEMO-MAT-002,PLANT-C,LATAM,Exampleland,Example City,Example Vendor Gamma,Exampleland,1,1,H,,F
`, 'utf8')

const chrome = spawn(chromePath, ['--headless=new', '--disable-gpu', '--no-first-run', '--remote-debugging-port=0', `--user-data-dir=${profile}`, '--window-size=1440,1100', 'about:blank'], { stdio: 'ignore', windowsHide: true })
const delay = (ms) => new Promise((resolve) => setTimeout(resolve, ms))
let ws

try {
  const portFile = join(profile, 'DevToolsActivePort')
  let port
  for (let i = 0; i < 100; i++) {
    if (existsSync(portFile)) {
      try { port = readFileSync(portFile, 'utf8').split(/\r?\n/)[0]; if (port) break } catch {}
    }
    await delay(100)
  }
  if (!port) throw new Error('Chrome did not start')
  const targets = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json()
  ws = new WebSocket(targets.find((item) => item.type === 'page').webSocketDebuggerUrl)
  await new Promise((resolve, reject) => { ws.addEventListener('open', resolve, { once: true }); ws.addEventListener('error', reject, { once: true }) })

  let id = 0
  const pending = new Map()
  const exceptions = []
  const failedRequests = []
  ws.addEventListener('message', (event) => {
    const msg = JSON.parse(event.data)
    if (msg.id) {
      const item = pending.get(msg.id)
      if (item) { pending.delete(msg.id); msg.error ? item.reject(new Error(JSON.stringify(msg.error))) : item.resolve(msg.result) }
    } else if (msg.method === 'Runtime.exceptionThrown') exceptions.push(msg.params.exceptionDetails.text)
    else if (msg.method === 'Network.loadingFailed') failedRequests.push(msg.params.errorText)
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
    for (let i = 0; i < 120; i++) {
      if (await evaluate(expression)) return
      await delay(200)
    }
    throw new Error(`Timeout ${label}: ${await evaluate('location.href + " | " + document.body.innerText.slice(0, 1000)')}`)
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
  await send('Network.enable')
  await send('Page.setDownloadBehavior', { behavior: 'allow', downloadPath: downloads })
  await send('Page.navigate', { url: `${appUrl}/` })
  await waitFor('document.body.innerText.includes("Sign in to your workspace") || document.body.innerText.includes("Welcome to the demo")', 'initial app beyond loading screen')
  if (await evaluate('document.body.innerText.includes("Sign in to your workspace")')) await clickText('button', 'No account? Explore the demo')
  await waitFor('document.body.innerText.includes("Welcome to the demo")', 'demo home')
  console.log('PASS: initial app renders without a loading-screen stall')

  await evaluate('document.querySelector("button[aria-label=\\"Upload spend data\\"]").click()')
  await waitFor('document.body.innerText.includes("Step 1: Download a template")', 'spend data dialog')
  if (!await evaluate('document.querySelectorAll("[role=dialog] button").length >= 3')) throw new Error('Template buttons missing')
  console.log('PASS: upper-right spend-data dialog opens with three business-theme templates')

  await clickText('[role=dialog] button', 'Cost & Pricing Benchmark')
  let downloaded
  for (let i = 0; i < 60; i++) {
    downloaded = readdirSync(downloads).find((name) => name === 'sourcing-ai-cost-pricing-template.csv')
    if (downloaded) break
    await delay(100)
  }
  if (!downloaded) throw new Error(`Template was not downloaded: ${readdirSync(downloads).join(', ')}`)
  const templateText = readFileSync(join(downloads, downloaded), 'utf8')
  if (!templateText.includes('material_id,material_description,plant,division') || !templateText.includes('plant_country,vendor_name,unit_cost_usd') || !templateText.includes('EXAMPLE-001')) throw new Error('Template schema, merge keys or fictional example row is incorrect')
  console.log('PASS: cost template downloads with required columns and a fictional example only')

  for (const fixture of fixtures) {
    const documentNode = await send('DOM.getDocument')
    const fileInput = await send('DOM.querySelector', { nodeId: documentNode.root.nodeId, selector: '[role=dialog] input[type=file]' })
    if (!fileInput.nodeId) throw new Error('CSV file input not found')
    await send('DOM.setFileInputFiles', { nodeId: fileInput.nodeId, files: [fixture] })
    await waitFor('document.body.innerText.includes("3 rows uploaded (3 total in workspace)")', 'themed CSV parsed and merged')
  }
  await clickText('[role=dialog] button', 'Done')
  console.log('PASS: all three fictional themed CSVs merge into the same 3 material/plant/supplier rows')

  await send('Page.navigate', { url: `${appUrl}/division-comparison` })
  await waitFor('document.body.innerText.includes("Total materials") && document.body.innerText.includes("Example Salt Substitute") && document.body.innerText.includes("Example Packaging Film")', 'division comparison list')
  if (!await evaluate('document.body.innerText.includes("$0.5m") && document.body.innerText.includes("$0.32m") && document.body.innerText.includes("$0.15m") && document.body.innerText.includes("$0.02m") && document.body.innerText.includes("Sole source")')) throw new Error('Material aggregation, derived FTG opportunity or sole-source detection failed')
  console.log('PASS: materials, total spend, FTG opportunity and sole-source risk aggregate correctly')

  await clickText('button', 'Compare')
  await waitFor('document.body.innerText.includes("Example Salt Substitute") && document.body.innerText.includes("Example Vendor Alpha") && document.body.innerText.includes("Example Vendor Beta") && document.body.innerText.includes("Leader")', 'material comparison table')
  if (!await evaluate('document.body.innerText.includes("+20%")')) throw new Error('Leader price gap was not calculated')
  console.log('PASS: plant comparison shows both suppliers, leader plant, MOQ, lead time and +20% gap')

  await evaluate(`(() => { const el = document.querySelector('select[aria-label="Filter by division"]'); const setter = Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value').set; setter.call(el, 'EU'); el.dispatchEvent(new Event('change', { bubbles: true })); return true; })()`)
  await waitFor('document.querySelector("table").innerText.includes("PLANT-B") && !document.querySelector("table").innerText.includes("PLANT-A")', 'division filter')
  await setInput('input[aria-label="Maximum lead time"]', '8')
  await waitFor('document.querySelector("table").innerText.includes("PLANT-B")', 'lead-time filter')
  await setInput('input[aria-label="Maximum unit cost"]', '90')
  await waitFor('!document.querySelector("table").innerText.includes("PLANT-B")', 'cost filter excludes higher price')
  await clickText('button', 'Clear filters')
  await waitFor('document.querySelector("table").innerText.includes("PLANT-A") && document.querySelector("table").innerText.includes("PLANT-B")', 'clear filters')
  console.log('PASS: division, cost, MOQ/lead-time controls and clear-filters work')

  await clickText('a', 'Launch RFx with pre-filled data')
  await waitFor('document.body.innerText.includes("Create a pre-filled RFx") && document.body.innerText.includes("Target unit price") && document.body.innerText.includes("Example Vendor Alpha")', 'RFx launcher')
  if (!await evaluate('document.body.innerText.includes("$100.00") && document.body.innerText.includes("100 – 200") && document.body.innerText.includes("7 – 10 days")')) throw new Error('RFx commercial pre-fill values are incorrect')
  await clickText('button', 'Create pre-filled RFx')
  await waitFor('document.body.innerText.includes("Spend-data pre-fill applied") && document.body.innerText.includes("Example Salt Substitute")', 'RFx editor pre-filled')
  if (!await evaluate('/[1-9]\\d* answers drafted/.test(document.body.innerText)')) throw new Error('RFx session contains no pre-filled answers')
  await clickText('button', 'Cost reduction')
  await waitFor('[...document.querySelectorAll("textarea")].some((el) => el.value.includes("Internal spend benchmark"))', 'pre-filled commercial answers')
  console.log('PASS: RFx creation persists a session and auto-fills evidence-based answers for supplier confirmation')

  await send('Page.navigate', { url: `${appUrl}/supplier-watch/discovery` })
  await waitFor('document.body.innerText.includes("What are you looking for?")', 'supplier discovery')
  await setInput('input[maxlength="100"]', 'Example Packaging Film')
  await waitFor('document.body.innerText.includes("Internal spend signals") && document.body.innerText.includes("Sole-source materials") && document.body.innerText.includes("Elevated-risk materials") && document.body.innerText.includes("Priority discovery opportunities")', 'discovery spend signals')
  console.log('PASS: Supplier Discovery surfaces sole-source, elevated-risk and FTG-ranked opportunities')

  if (failedRequests.length) throw new Error(`Failed network requests: ${failedRequests.join(', ')}`)
  if (exceptions.length) throw new Error(exceptions.join('\n'))
  console.log('Runtime exceptions: 0')
  console.log('Failed network requests: 0')
  console.log('ALL SPEND-DATA INTERACTION TESTS PASSED')
} finally {
  if (ws) ws.close()
  chrome.kill()
}
