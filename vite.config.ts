import { cpSync, readFileSync, readdirSync, writeFileSync } from 'node:fs'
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
      cpSync(ROOT, join(out, 'content'), { recursive: true, filter: (p) => !/\.(ink|md|tmj|tsj)$|entity\.json$|game\.json$|scene\.json$/.test(p) })
      // Many static hosts refuse Tiled's own extensions, so the built site carries the same data as .json.
      for (const map of readdirSync(join(ROOT, 'maps'))) for (const f of readdirSync(join(ROOT, 'maps', map))) {
        if (!/\.t[ms]j$/.test(f)) continue
        const data = JSON.parse(readFileSync(join(ROOT, 'maps', map, f), 'utf8'))
        for (const t of data.tilesets ?? []) if (t.source) t.source = t.source.replace(/\.tsj$/, '.json')
        writeFileSync(join(out, 'content/maps', map, f.replace(/\.t[ms]j$/, '.json')), JSON.stringify(data))
      }
    },
  }
}

export default defineConfig({
  base: './',
  plugins: [content()],
  build: { target: 'es2022', chunkSizeWarningLimit: 2000 },
  define: { 'process.env.FL_DEVTOOLS': '"false"' },
})
