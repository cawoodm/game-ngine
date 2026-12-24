import { cpSync } from 'node:fs'
import { join } from 'node:path'
import { defineConfig, type Plugin } from 'vite'
import { loadContent } from './tools/content.ts'

const ROOT = join(import.meta.dirname, 'content')

/** Serves content/ as data: scripts and definitions as one module, images and maps as files. */
function content(): Plugin {
  const id = 'virtual:content'
  let out = 'dist'
  return {
    name: 'game-content',
    configResolved(c) { out = c.build.outDir },
    resolveId: (s) => (s === id ? '\0' + id : null),
    load: (s) => (s === '\0' + id ? `export default ${JSON.stringify(loadContent(ROOT))}` : null),
    configureServer(server) {
      server.watcher.add(ROOT)
      server.watcher.on('all', (_e, file) => {
        if (!file.startsWith(ROOT)) return
        const m = server.moduleGraph.getModuleById('\0' + id)
        if (m) server.moduleGraph.invalidateModule(m)
        server.ws.send({ type: 'full-reload' })
      })
    },
    closeBundle() {
      cpSync(ROOT, join(out, 'content'), { recursive: true, filter: (p) => !/\.(ink|md)$|entity\.json$|game\.json$/.test(p) })
    },
  }
}

export default defineConfig({
  base: './',
  plugins: [content()],
  build: { target: 'es2022', chunkSizeWarningLimit: 2000 },
  define: { 'process.env.FL_DEVTOOLS': '"false"' },
})
