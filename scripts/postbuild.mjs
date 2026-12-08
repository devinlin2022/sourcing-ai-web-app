// 构建后处理：
// 1. 将 dist/ 中的编译产物（index.html、404.html、.nojekyll、assets/）复制到
//    仓库根目录，因为 deploy-github.mjs 上传根目录文件、GitHub Pages 也从根目录提供。
//    缺少这一步会导致线上 index.html 仍引用 /src/main.tsx，页面永远卡在 Loading。
// 2. 复制 index.html 为 404.html，让深链接在 GitHub Pages 上不 404。
// 3. 写入 .nojekyll，避免 Pages 用 Jekyll 处理以下划线开头的资源目录。
// 4. 清理根目录 assets/ 中不再被新构建引用的旧资源（移到备份而非直接删除，避免 Windows 锁问题）。
import { copyFileSync, existsSync, mkdirSync, readdirSync, renameSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = fileURLToPath(new URL('..', import.meta.url))
const dist = join(root, 'dist')
const rootAssets = join(root, 'assets')
const distAssets = join(dist, 'assets')
const backupDir = join(root, '..', '.sai-asset-backup')

// 1. 404.html 与 .nojekyll（在 dist 内生成，供 Pages 使用）
copyFileSync(join(dist, 'index.html'), join(dist, '404.html'))
writeFileSync(join(dist, '.nojekyll'), '')
console.log('postbuild: 404.html 与 .nojekyll 已生成')

// 2. 复制编译产物到仓库根目录
copyFileSync(join(dist, 'index.html'), join(root, 'index.html'))
copyFileSync(join(dist, '404.html'), join(root, '404.html'))
copyFileSync(join(dist, '.nojekyll'), join(root, '.nojekyll'))
console.log('postbuild: index.html / 404.html / .nojekyll 已复制到根目录')

// 3. 同步 assets/ 目录：先备份旧文件，再复制新文件
const newAssetNames = existsSync(distAssets) ? readdirSync(distAssets) : []
const newAssetSet = new Set(newAssetNames)

if (existsSync(rootAssets)) {
  // Windows 上直接 rmSync 有时会 EPERM/ETIMEDOUT，把旧资源移到备份目录更稳妥
  mkdirSync(backupDir, { recursive: true })
  let moved = 0
  for (const name of readdirSync(rootAssets)) {
    if (!newAssetSet.has(name)) {
      try {
        renameSync(join(rootAssets, name), join(backupDir, name))
        moved++
      } catch {
        // 文件被占用等情况下跳过，deploy 脚本会通过 Git tree 的 sha:null 移除
      }
    }
  }
  if (moved) console.log(`postbuild: 移除了 ${moved} 个旧资源（备份到 ${backupDir}）`)
} else {
  mkdirSync(rootAssets, { recursive: true })
}

// 复制新的/变化的资源文件
let copied = 0
for (const name of newAssetNames) {
  copyFileSync(join(distAssets, name), join(rootAssets, name))
  copied++
}
console.log(`postbuild: 复制了 ${copied} 个资源文件到根目录 assets/`)
console.log('postbuild: 根目录已与 dist 同步，可以部署')
