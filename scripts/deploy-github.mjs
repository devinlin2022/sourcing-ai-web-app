// Deploy the current source and repository-root Pages build through GitHub's
// Git Data API. The PAT is read only from the ignored .github-token file.
import { readFileSync, readdirSync } from 'node:fs'
import { join, relative } from 'node:path'
import { fileURLToPath } from 'node:url'
import { createHash } from 'node:crypto'

const root = fileURLToPath(new URL('..', import.meta.url))
const token = readFileSync(join(root, '.github-token'), 'utf8').trim()
const owner = 'devinlin2022'
const repo = 'sourcing-ai-web-app'
const branch = 'main'
const base = `/repos/${owner}/${repo}`

async function api(path, method = 'GET', body) {
  const response = await fetch(`https://api.github.com${path}`, {
    method,
    headers: {
      Authorization: `Bearer ${token}`,
      Accept: 'application/vnd.github+json',
      'X-GitHub-Api-Version': '2022-11-28',
      'User-Agent': 'sourcing-ai-deploy',
      'Content-Type': 'application/json',
    },
    body: body ? JSON.stringify(body) : undefined,
  })
  const text = await response.text()
  if (!response.ok) throw new Error(`${method} ${path} failed (${response.status}): ${text.slice(0, 500)}`)
  return text ? JSON.parse(text) : null
}

const excludedDirectories = new Set(['node_modules', 'dist', '.git', '.workbuddy'])
const excludedFiles = new Set(['.env', '.env.local', '.github-token', '.DS_Store'])
const excludedPaths = new Set(['supabase/.secrets.json', 'supabase/.access-token', 'supabase/.seed-bundle.mjs', 'supabase/build/.deployed'])

function projectFiles(directory = root) {
  const files = []
  for (const entry of readdirSync(directory, { withFileTypes: true })) {
    if (entry.isDirectory() && excludedDirectories.has(entry.name)) continue
    const absolute = join(directory, entry.name)
    const path = relative(root, absolute).replace(/\\/g, '/')
    if (entry.isDirectory()) files.push(...projectFiles(absolute))
    else if (!excludedFiles.has(entry.name) && !excludedPaths.has(path) && !entry.name.endsWith('.log')) files.push(path)
  }
  return files
}

const ref = await api(`${base}/git/ref/heads/${branch}`)
const parent = ref.object.sha
const parentCommit = await api(`${base}/git/commits/${parent}`)
const remote = await api(`${base}/git/trees/${parentCommit.tree.sha}?recursive=1`)
if (remote.truncated) throw new Error('Remote tree is truncated; refusing an incomplete deployment.')
const remoteByPath = new Map(remote.tree.filter((item) => item.type === 'blob').map((item) => [item.path, item.sha]))
const localFiles = projectFiles()
const localSet = new Set(localFiles)
const changes = []
let uploads = 0

for (const path of localFiles) {
  // Workflow edits require a separate GitHub Workflows permission. Leave the
  // existing remote workflow untouched; this project deploys from main /(root).
  if (path.startsWith('.github/workflows/')) continue
  const data = readFileSync(join(root, path))
  const localSha = createHash('sha1').update(`blob ${data.length}\0`).update(data).digest('hex')
  if (remoteByPath.get(path) === localSha) continue
  const blob = await api(`${base}/git/blobs`, 'POST', { content: data.toString('base64'), encoding: 'base64' })
  changes.push({ path, mode: '100644', type: 'blob', sha: blob.sha })
  uploads++
}

let staleAssets = 0
for (const path of remoteByPath.keys()) {
  if (path.startsWith('assets/') && !localSet.has(path)) {
    changes.push({ path, mode: '100644', type: 'blob', sha: null })
    staleAssets++
  }
}

if (!changes.length) {
  console.log(`No changes; ${branch} is already current at ${parent}`)
  process.exit(0)
}

const tree = await api(`${base}/git/trees`, 'POST', { base_tree: parentCommit.tree.sha, tree: changes })
const message = process.env.COMMIT_MESSAGE ?? 'Add secure AI settings and streamline Demo registration'
const commit = await api(`${base}/git/commits`, 'POST', { message, tree: tree.sha, parents: [parent] })
await api(`${base}/git/refs/heads/${branch}`, 'PATCH', { sha: commit.sha, force: false })
console.log(`Deployed ${commit.sha} to ${owner}/${repo}:${branch}`)
console.log(`Changed files: ${changes.length}; uploaded blobs: ${uploads}; removed stale assets: ${staleAssets}`)
