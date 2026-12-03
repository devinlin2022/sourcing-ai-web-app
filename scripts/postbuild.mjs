// 构建后处理：
// 1. 复制 index.html 为 404.html，让 /category-watch/corn 这类深链接在 GitHub Pages 上不会 404
// 2. 写入 .nojekyll，避免 Pages 用 Jekyll 处理以下划线开头的资源目录
import { copyFileSync, writeFileSync } from 'node:fs'

copyFileSync('dist/index.html', 'dist/404.html')
writeFileSync('dist/.nojekyll', '')
console.log('postbuild: 404.html 与 .nojekyll 已生成')
