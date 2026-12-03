// GitHub Pages 的 main 根目录存放编译后的 index.html。
// Vite 开发/构建前，从独立模板恢复源码入口，避免把编译产物当作构建输入。
import { copyFileSync } from 'node:fs'

copyFileSync(
  new URL('../index.source.html', import.meta.url),
  new URL('../index.html', import.meta.url),
)
console.log('prebuild: Vite source index restored from index.source.html')
