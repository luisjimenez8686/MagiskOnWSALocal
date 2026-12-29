// (L5·91) `npm run steam:kit [carpeta]`: empaqueta `generateSteamKit.ts` y lo ejecuta. Deja las imágenes en `dist-steam-kit/`.
import { mkdtempSync, rmSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

export const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')

/** El generador, ya convertido en un módulo que Node puede cargar. */
export async function loadKit() {
  const { build } = await import('vite')
  const tmp = mkdtempSync(path.join(os.tmpdir(), 'af-kit-'))
  try {
    await build({
      root, configFile: false, logLevel: 'error', publicDir: false,
      define: { __AF_DEMO__: 'false', __AF_STORE__: '"steam"', __AF_DEBUG__: 'false', __AF_TRAILER__: 'false' },
      build: { outDir: tmp, emptyOutDir: true, minify: false, target: 'node20', rollupOptions: { external: /^node:/ }, lib: { entry: path.join(root, 'scripts/generateSteamKit.ts'), formats: ['es'], fileName: () => 'kit.mjs' } },
    })
    return await import(pathToFileURL(path.join(tmp, 'kit.mjs')).href)
  } finally {
    rmSync(tmp, { recursive: true, force: true })
  }
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const out = path.resolve(process.argv[2] ?? path.join(root, 'dist-steam-kit'))
  const t = Date.now()
  const { generateSteamKit } = await loadKit()
  const files = generateSteamKit(out, (line) => console.log(line))
  console.log(`${files.length} archivos, ${(files.reduce((n, f) => n + f.bytes, 0) / 1e6).toFixed(1)} MB en ${out} (${((Date.now() - t) / 1000).toFixed(1)} s)`)
}
