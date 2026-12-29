// (L4·99) Todo lo que debe cumplirse antes de publicar, en una sola orden: `npm run verify:release`.
//   1. los tres typecheck, check:i18n y test:sim, a la vez     2. compilación de la demo (en una carpeta temporal) y la completa (en dist/)
//   3. ninguna de las dos lleva herramientas de prueba ni el Modo Captura     4. la demo se queda en sus islas y sus especies
//   5. las cien mejoras de la Lista 5 (`integrity.mjs`) y la memoria que pide cada fotograma (`frame-heap.mjs`)
//   6. reglas del proyecto: proceso aislado, uiohook sin teclas, sin marcas ajenas y taskbar-hero/ intacto
// Sale con código 1 si algo falla. Al final deja un resumen con las cifras de la versión.
import { execFileSync, spawn } from 'node:child_process'
import { createHash } from 'node:crypto'
import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync, statSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { integrity } from './integrity.mjs'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const repo = path.resolve(root, '..')
const bin = (name) => path.join(root, 'node_modules', '.bin', process.platform === 'win32' ? `${name}.cmd` : name)
const tmp = mkdtempSync(path.join(os.tmpdir(), 'af-release-'))
const results = []
const t0 = performance.now()
const secs = (ms) => `${(ms / 1000).toFixed(1)} s`

function note(name, ok, detail = '') {
  results.push({ name, ok, detail })
  console.log(`${ok ? '  ok    ' : '  FALLA '} ${name}${detail ? ` · ${detail}` : ''}`)
}
/** Ejecuta un paso; si falla, enseña las últimas líneas de lo que dijo. `read` saca de ahí la cifra que se anota. */
function run(name, cmd, args, { env = {}, read = () => '' } = {}) {
  const start = performance.now()
  return new Promise((resolve) => {
    const p = spawn(cmd, args, { cwd: root, env: { ...process.env, ...env }, shell: process.platform === 'win32' })
    let out = ''
    p.stdout.on('data', (d) => { out += d })
    p.stderr.on('data', (d) => { out += d })
    p.on('error', (e) => { out += e.message })
    p.on('close', (code) => {
      note(name, code === 0, [read(out), secs(performance.now() - start)].filter(Boolean).join(' · '))
      if (code !== 0) console.log(out.trim().split('\n').filter((l, i, all) => /FALLA|error/i.test(l) || i >= all.length - 12).slice(-40).map((l) => `          ${l}`).join('\n'))
      resolve(out)
    })
  })
}
const walk = (dir, ext) => (existsSync(dir) ? readdirSync(dir, { recursive: true, withFileTypes: true }).filter((d) => d.isFile() && ext.test(d.name)).map((d) => path.join(d.parentPath, d.name)) : [])
const read = (f) => readFileSync(f, 'utf8')
const kb = (files) => `${Math.round(files.reduce((n, f) => n + statSync(f).size, 0) / 1024).toLocaleString('es-ES')} KB`

// ---------------------------------------------------------------- 1. código, textos y partida
console.log('\nCódigo, textos y simulación')
const [, , , i18n, sim] = await Promise.all([
  ...['tsconfig.json', 'tsconfig.node.json', 'tsconfig.game.json'].map((c) => run(`typecheck · ${c}`, bin('tsc'), ['--noEmit', '-p', c])),
  run('check:i18n', process.execPath, ['scripts/check-i18n.mjs'], { read: (o) => /\d+ claves/.exec(o)?.[0] ?? '' }),
  run('test:sim', process.execPath, ['scripts/test-sim.mjs'], { read: (o) => /\d+ comprobaciones correctas, \d+ fallidas/.exec(o)?.[0] ?? '' }),
])

// ---------------------------------------------------------------- 2. compilaciones
console.log('\nCompilaciones')
const demoDir = path.join(tmp, 'demo')
// Limpias aunque la consola tenga puestas las banderas de desarrollo. La completa va la última: es la que queda en dist/.
// La medida de memoria se hace mientras tanto: no depende de lo rápido que vaya.
const frames = run('dibujar no pide memoria nueva', process.execPath, ['scripts/frame-heap.mjs'], { read: (o) => /\d+ escenas, .*/.exec(o)?.[0] ?? '' })
const plain = { AF_DEBUG: '', AF_TRAILER: '', AF_STORE: process.env.AF_STORE ?? 'steam' }
await run('build:demo', bin('vite'), ['build', '--outDir', demoDir, '--emptyOutDir', '--logLevel', 'warn'], { env: { ...plain, AF_DEMO: '1' } })
await run('build', bin('vite'), ['build', '--logLevel', 'warn'], { env: { ...plain, AF_DEMO: '' } })
const fullDir = path.join(root, 'dist')

// ---------------------------------------------------------------- 3. nada de desarrollo dentro
console.log('\nLo que se publica')
const LEAKS = ['amberDebug', 'amberSetSettings', 'amberBattery', 'trailer-panel', 'trailer-clean', 'trailer-tablet', '__AF_DEMO__', '__AF_DEBUG__', '__AF_STORE__']
/** Textos que solo usa la sección de depuración: en el paquete están una vez por idioma y ninguna más. */
const DEV_KEYS = ['ui.set.debug', 'ui.set.hitboxes', 'ui.set.testPomodoro']
const locales = walk(path.join(root, 'src/i18n/locales'), /\.ts$/).length
for (const [name, dir] of [['completa', fullDir], ['demo', demoDir]]) {
  const files = walk(dir, /\.(js|css|html)$/)
  const code = files.map(read).join('\n')
  const found = LEAKS.filter((s) => code.includes(s))
  const used = DEV_KEYS.filter((k) => code.split(k).length - 1 !== locales)
  note(`versión ${name}: sin herramientas de prueba ni Modo Captura`, files.length > 0 && found.length === 0 && used.length === 0, [...found, ...used].join(', ') || `${files.length} archivos, ${kb(walk(dir, /./))}`)
  note(`versión ${name}: sin mapas de código`, walk(dir, /\.map$/).length === 0)
}
const shell = walk(path.join(root, 'dist-electron'), /\.(c|m)?js$/).map(read).join('\n')
note('instalado, solo se abren los archivos del juego', /isPackaged\s*\?\s*(void 0|undefined)\s*:\s*process\.env(\.VITE_DEV_SERVER_URL|\[["'`]VITE_DEV_SERVER_URL["'`]\])/.test(shell))
note('ventana aislada (contextIsolation, sandbox, sin Node)', /contextIsolation:\s*(true|!0)/.test(shell) && /sandbox:\s*(true|!0)/.test(shell) && /nodeIntegration:\s*(false|!1)/.test(shell) && !/nodeIntegration:\s*(true|!0)|contextIsolation:\s*(false|!1)|sandbox:\s*(false|!1)/.test(shell))

// ---------------------------------------------------------------- 4. la demo por dentro
{
  const { build } = await import('vite')
  const ENTRY = '\0demo-entry'
  const mods = ['src/game/GameWorld', 'src/game/config', 'src/game/ExpeditionSystem', 'src/game/world/biomes', 'src/game/speciesCatalog', 'src/game/demo']
  await build({
    root, configFile: false, logLevel: 'error', define: { __AF_DEMO__: 'true', __AF_STORE__: '"steam"', __AF_DEBUG__: 'false' },
    plugins: [{ name: 'demo-entry', resolveId: (id) => (id.endsWith('demo-entry') ? ENTRY : null), load: (id) => (id === ENTRY ? mods.map((m) => `export * from ${JSON.stringify(path.join(root, `${m}.ts`))}`).join('\n') : null) }],
    build: { outDir: path.join(tmp, 'lib'), emptyOutDir: true, minify: false, target: 'node20', lib: { entry: 'demo-entry', formats: ['es'], fileName: () => 'demo.mjs' } },
  })
  const m = await import(pathToFileURL(path.join(tmp, 'lib', 'demo.mjs')).href)
  let seed = 7
  const w = new m.GameWorld({ rng: () => { seed = (Math.imul(seed, 1_103_515_245) + 12_345) >>> 0; return seed / 4_294_967_296 }, hourNow: () => 12 })
  w.skipOnboarding()
  // Una partida con todo lo que en la versión completa abriría cada puerta.
  const s = w.expedition.state
  s.riftOpen = s.permianOpen = true
  s.opened = [...m.BIOME_IDS]
  for (const b of m.BIOME_IDS) s.completed[b] = 500
  const open = m.BIOME_IDS.filter((b) => m.isBiomeUnlocked(s, b, 5))
  note('demo: solo se abren sus islas', m.DEMO_MODE === true && open.join() === m.BIOME_IDS.filter((b) => m.DEMO.biomes.includes(b)).join(), open.join(', '))
  note('demo: las demás no se pueden elegir', m.BIOME_IDS.filter((b) => !m.DEMO.biomes.includes(b)).every((b) => !w.setBiome(b)))
  note('demo: sin Simulacro, Sin Fin, Semanal ni Travesía', !w.startRush() && !w.startEndless() && !w.startWeekly() && !w.startTraverse())
  let now = Date.UTC(2026, 5, 10, 9)
  for (let i = 1; i <= 72_000; i++) { now += 100; w.update(0.1, now); if (i % 50 === 0) w.activityPulse(); if (i % 9_000 === 0) for (const b of open) if (b !== s.biome && w.setBiome(b)) break; if (i % 20_000 === 0) w.orderMine(); if (i % 27_000 === 0) w.orderSky() }
  const lives = Object.keys(w.toSaveData(now).park.enclosures)
  const seen = m.SPECIES_IDS.filter((id) => w.album.state.entries[id].seen)
  note('demo: 2 h de juego, solo con sus especies', lives.length > 0 && [...lives, ...seen].every((id) => m.DEMO.species.includes(id)), `${lives.length} de ${m.DEMO.species.length}${seen.filter((id) => !m.DEMO.species.includes(id)).map((id) => `, se cuela ${id}`).join('')}`)
  note('demo: la partida queda marcada para pasarla a la completa', w.toSaveData(now).demo === true)
}

// ---------------------------------------------------------------- 5. las cien mejoras
console.log('\nLas 100 mejoras')
for (const n of await integrity(root, sim)) note(n.name, n.ok, n.detail)
{
  const said = /(\d+) idiomas .* (\d+) claves cada uno · 0 problemas/.exec(i18n)
  note('5 idiomas sin claves huérfanas', said?.[1] === '5', said ? `${said[2]} claves` : '')
}
await frames

// ---------------------------------------------------------------- 6. reglas del proyecto
console.log('\nReglas del proyecto')
const own = ['src', 'shared', 'electron', 'scripts', 'docs'].flatMap((d) => walk(path.join(root, d), /\.(ts|mts|mjs|css|html|md|json|vdf)$/)).concat(['index.html', 'package.json'].map((f) => path.join(root, f)))
{
  // De la pulsación solo se cuenta que la hubo: nada del código mira qué tecla fue.
  const hook = walk(path.join(root, 'electron'), /\.ts$/).filter((f) => /uiohook/i.test(read(f)))
  const peeks = hook.filter((f) => /\.(keycode|rawcode|keychar)\b|UiohookKey\b/.test(read(f).replace(/\/\*[\s\S]*?\*\/|(^|[^:])\/\/.*$/gm, '$1')))
  note('la actividad no mira qué tecla se pulsa', hook.length > 0 && peeks.length === 0, peeks.map((f) => path.relative(root, f)).join(', '))
  // Nombres ajenos, guardados como huella para que tampoco estén escritos aquí. Se miran las palabras sueltas y de dos en dos.
  const BANNED = new Set(['c9c5e6dbc91b13c8', 'c0a4942143e872cd', '9970626666560a32', '6cf398553353d5e9', '8d01416611a03b7c', 'eaa2bded32cc585d', 'afdccb2044ff1f0b', 'b62f604599bb137a', '885ccdcc9119306a', 'b6800811c4e42799', '61c220d696ce5502', 'b7b3f51f63dde539', '77bce7f90aa7a6ce'])
  const seen = new Map()
  const print = (word) => { let h = seen.get(word); if (h === undefined) seen.set(word, h = BANNED.has(createHash('sha256').update(word).digest('hex').slice(0, 16))); return h }
  const hits = []
  for (const f of own) read(f).split('\n').forEach((line, i) => {
    const words = line.toLowerCase().match(/\p{L}+/gu) ?? []
    words.forEach((word, k) => { if (print(word) || (k > 0 && print(words[k - 1] + word))) hits.push(`${path.relative(root, f)}:${i + 1}`) })
  })
  note('sin marcas ajenas en código, textos ni documentos', hits.length === 0, hits.slice(0, 6).join(', ') || `${own.length} archivos`)
  const anys = walk(path.join(root, 'src'), /\.ts$/).concat(walk(path.join(root, 'electron'), /\.ts$/), walk(path.join(root, 'shared'), /\.ts$/)).filter((f) => /(:|<|\bas)\s*any\b(?!\w)/.test(read(f).replace(/\/\*[\s\S]*?\*\/|(^|[^:])\/\/.*$/gm, '$1').replace(/'(?:[^'\\\n]|\\.)*'|"(?:[^"\\\n]|\\.)*"|`(?:[^`\\]|\\.)*`/g, "''")))
  note('cero «any»', anys.length === 0, anys.map((f) => path.relative(root, f)).slice(0, 5).join(', '))
}
const git = (...args) => execFileSync('git', ['-C', repo, ...args], { encoding: 'utf8' }).trim()
try {
  const dirty = git('status', '--porcelain', '--', 'taskbar-hero')
  note('taskbar-hero/ sin cambios', dirty === '', dirty.split('\n')[0] || `último cambio: ${git('log', '-1', '--format=%h %cs', '--', 'taskbar-hero')}`)
} catch (e) {
  note('taskbar-hero/ sin cambios', false, String(e.message).split('\n')[0])
}

// ---------------------------------------------------------------- resumen
rmSync(tmp, { recursive: true, force: true })
const bad = results.filter((r) => !r.ok)
const lines = own.filter((f) => /\/(src|electron|shared)\//.test(f.replaceAll('\\', '/')) && /\.(ts|css)$/.test(f)).reduce((n, f) => n + read(f).split('\n').length, 0)
console.log(`
Resumen
  Versión      ${JSON.parse(read(path.join(root, 'package.json'))).version} · commit ${git('rev-parse', '--short', 'HEAD')}${git('status', '--porcelain', '--', 'amber-frontier') ? ' con cambios sin guardar' : ''}
  Código       ${lines.toLocaleString('es-ES')} líneas
  Textos       ${/\d+ claves/.exec(i18n)?.[0] ?? '?'} en ${locales} idiomas
  Pruebas      ${/\d+ comprobaciones correctas, \d+ fallidas/.exec(sim)?.[0] ?? '?'}
  Paquete      ${existsSync(fullDir) ? kb(walk(fullDir, /./)) : '?'}
  Tiempo       ${secs(performance.now() - t0)}

${bad.length === 0 ? `Lista para publicar: ${results.length} controles correctos.` : `No publicar: ${bad.length} de ${results.length} controles fallan.\n${bad.map((r) => `  - ${r.name}`).join('\n')}`}`)
process.exit(bad.length === 0 ? 0 : 1)
