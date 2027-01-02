// (L3·49) Pruebas sin DOM: `npm run test:sim`. Empaqueta la lógica pura con Vite y la ejecuta en Node.
//   1. migración de guardados v1 → versión actual   2. rechazo de partidas ajenas (Taskbar Hero) o rotas
//   3. simulación acelerada de 24 h sin NaN ni desbordamientos   4. 0 emojis en la interfaz
//   5. 0 fugas de DOM en src/game/   6. Steamworks: 65 logros únicos, 16 estadísticas y Rich Presence en todos los idiomas
//   7. lógica de la Fase 6 (búsqueda, vista previa, marcos, música)
//   8. textos con clave numérica o de catálogo: las que TypeScript no puede comprobar
//   Balance 1–6: los bloques de `balance-suite.mjs`, con su tabla de números al final. `npm run test:balance` ejecuta solo esos.
import { mkdtempSync, readdirSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { isMainThread, parentPort, Worker, workerData } from 'node:worker_threads'
import { BALANCE, summary, tally } from './balance-suite.mjs'
import { codesPrint, expandedBundle, fnv, islePrint, worldPrint } from './world-print.mjs'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const HOURS = Number(process.env.SIM_HOURS ?? 24)
/** Solo los bloques de balance (rápido). */
const BALANCE_ONLY = process.argv.includes('--balance') || workerData?.balance === true
/** Para trabajar en una parte: `SIM_ONLY=vehículos npm run test:sim` ejecuta solo las secciones que contengan ese texto. */
const ONLY = process.env.SIM_ONLY ?? ''
/** Las secciones se reparten entre varios hilos: cada uno coge la primera libre. Ninguna depende de otra. */
const THREADS = Math.max(2, Math.min(4, os.availableParallelism()))
let index = -1
let lines = []
let failed = 0
let passed = 0
let rows = []
let since = 0
const flush = () => {
  if (lines.length > 0) parentPort.postMessage({ index, lines, passed, failed, rows, ms: performance.now() - since })
  lines = []
  rows = []
  passed = failed = 0
}
/** Una fila para las tablas de números del final. */
const row = (table, cells) => rows.push({ table, cells })
const say = (text) => lines.push(text)
const check = (name, cond, detail = '') => {
  if (cond) passed++
  else {
    failed++
    say(`  FALLA  ${name}${detail ? `: ${detail}` : ''}`)
  }
}
/** Empieza una sección y dice si le toca a este hilo. */
let turn = -1
const section = (name) => {
  turn++
  if (BALANCE_ONLY && !name.startsWith('Balance')) return false
  if (!name.includes(ONLY)) return false
  if (Atomics.compareExchange(workerData.taken, turn, 0, 1) !== 0) return false
  flush()
  index = turn
  since = performance.now()
  say(`\n${name}`)
  return true
}
const files = (dir, ext = /\.(ts|css|html)$/) =>
  readdirSync(path.join(root, dir), { recursive: true, withFileTypes: true })
    .filter((d) => d.isFile() && ext.test(d.name))
    .map((d) => path.join(d.parentPath, d.name))

// ---------------------------------------------------------------- empaquetado
const ENTRY = '\0sim-entry'
const MODULES = [
  'src/game/GameWorld', 'src/game/SaveSystem', 'src/game/config', 'src/game/speciesCatalog', 'src/game/speciesQuery', 'src/game/SavePreview',
  'src/game/PhotoFrames', 'src/game/progression/AchievementSystem', 'src/platform/steamAchievements', 'src/platform/steamStats', 'src/platform/steamPresence', 'src/game/Settings', 'src/game/audio/Themes', 'src/game/audio/Score', 'src/game/audio/MusicSystem', 'src/audio/instruments', 'src/audio/nature', 'src/audio/effects', 'src/audio/AmbientSoundscape', 'shared/ipc',
  'src/game/combat/Affinity', 'src/game/combat/Status', 'src/game/combat/WaveEvents', 'src/game/combat/TacticalLog', 'src/game/combat/Combat', 'src/game/ContainmentEmergencySystem', 'src/engine/GameLoop',
  'src/i18n/index', 'src/game/progression/Wardrobe', 'src/game/progression/Livery', 'src/game/progression/UniqueSystem', 'src/game/sanctuary/Lab', 'src/game/world/AtlasSystem', 'src/game/SpecialistSystem',
  'src/game/crew/FieldCrew', 'src/game/ParkSystem', 'src/game/park/ParkMap', 'src/game/ExpeditionSystem', 'src/game/OfflineSystem', 'src/game/progression/Synergy', 'src/game/combat/FieldSupplies',
  'src/game/demo', 'src/game/world/biomes', 'src/game/world/TerrainSystem', 'src/game/world/WeatherSystem', 'src/game/world/Traverse', 'src/game/world/Journey', 'src/game/world/Landmarks',
  'src/game/park/SafariSystem', 'src/game/sanctuary/Genome', 'src/game/IncubatorSystem', 'src/game/progression/Cladogram', 'src/game/AlbumSystem',
  'src/game/paleoFacts', 'src/game/sanctuary/Reputation', 'src/game/progression/Calibration', 'src/game/worldMap', 'src/game/park/Care', 'src/game/progression/Routine', 'src/game/progression/NextSteps', 'src/game/world/Crossroads', 'src/game/world/Island', 'src/game/world/Scape', 'src/render/scape/biomes/index', 'src/render/scape/flora/index', 'src/game/world/IslandView', 'src/game/world/Levels', 'src/game/world/Mine', 'src/game/world/Minerals', 'src/game/world/MineVisit', 'src/game/world/Sky', 'src/game/world/SkyVisit',
  'src/game/park/Habitat', 'src/game/park/Inspection', 'src/game/park/Nursery', 'src/game/park/Survey', 'src/game/park/Sanctuary', 'src/game/park/Exhibition', 'src/game/park/Stores', 'src/game/park/MealShow', 'src/game/park/GuidedTour',
  'src/game/sanctuary/TechTree', 'src/game/sanctuary/Barter', 'src/game/sanctuary/Recycle', 'src/game/sanctuary/Boons', 'src/game/sanctuary/Works', 'src/game/progression/Budget', 'src/game/endgame/Grants', 'src/game/endgame/Challenge', 'src/game/Presence', 'src/game/progression/Workday', 'shared/ipc', 'src/game/endgame/WeeklyMods', 'src/game/endgame/Endgame', 'src/render/sprites/HdDinosaurs',
  'src/render/sprites/SheetCache', 'src/game/HudQuick', 'src/game/wellbeing/DayLog', 'src/game/wellbeing/FocusLog', 'src/game/wellbeing/BreakCare', 'src/game/progression/StreakSystem', 'src/game/progression/Novelty', 'src/game/world/BreakTeam', 'src/ui/placeTip', 'src/ui/tabIds',
  'shared/ipc', 'src/render/screen', 'src/render/FieldVehicles', 'src/render/SceneLight', 'src/render/people/sheets', 'src/render/people/seals', 'src/render/people/SpecialistSheets', 'src/render/Emissive', 'src/render/people/drivers',
  'src/game/ProgressionGates', 'src/game/world/SeaVoyage', 'src/game/park/Lineage', 'src/game/PhenomenaSystem', 'src/game/CampVisitor', 'src/game/ReserveLogSystem', 'src/game/ParkVisitCodec', 'src/game/ParkVisit',
  'src/game/audio/StudyMix', 'src/audio/StudyMixer', 'src/game/park/Pedestals', 'src/game/park/Life', 'src/game/park/Social', 'src/game/park/Shoals', 'src/game/park/Meadow', 'src/render/NightHalo', 'src/game/packs/PackSchema', 'src/game/packs/PackRegistry', 'src/game/packs/packKey', 'src/game/packs/samplePack',
  'src/game/world/Depths', 'src/game/world/Heights', 'src/game/world/RailLine', 'src/game/StalkSystem', 'src/game/Standoff', 'src/game/RescuePair', 'src/game/ContainmentRig', 'src/game/world/Scatter', 'src/game/nocturnal', 'src/game/SideFork', 'src/game/world/SeaRoutes', 'src/game/FieldRisk', 'src/game/Spill', 'src/game/StudyActs', 'src/game/world/CrewStage', 'src/game/HerdScene',
  'src/game/text', 'src/game/paleoFlora', 'src/game/paleoTime', 'src/game/DailyQuizSystem', 'src/game/continents', 'src/game/SafariStrip', 'src/game/sanctuary/pieceGuide',
  'src/game/crew/SquadLife', 'src/game/crew/PetStroll', 'src/render/people/emotes', 'src/ui/livePortrait', 'src/render/people/kits',
  'shared/csv', 'src/game/PomodoroSystem', 'src/game/FocusReportSystem', 'src/game/wellbeing/QuietHours', 'src/game/wellbeing/focusRows', 'src/game/MiniWalk', 'src/render/softLight', 'src/render/LevelSign', 'src/ui/quietBlock',
  'src/audio/Limiter', 'src/audio/places', 'src/audio/effects', 'src/audio/SoundSystem', 'src/audio/AmbientSoundscape', 'src/game/audio/FarVoices', 'src/game/park/ParkChoir', 'src/ui/NowPlaying',
  'electron/saveSlots', 'src/render/HelixArt', 'src/platform/SaveStore', 'src/platform/slotCarry', 'src/game/progression/Pioneer', 'src/game/world/curatedSeeds', 'src/ui/tabGuide', 'shared/scrub', 'src/platform/diagnostics', 'src/engine/FpsMeter', 'src/game/progression/Career', 'src/game/world/Expansion', 'src/game/progression/crestIds',
  'src/game/Command', 'src/ui/commandKeys', 'src/render/groundRow', 'src/input/ClickThroughController',
]
if (isMainThread) {
  const { build } = await import('vite')
  const out = mkdtempSync(path.join(os.tmpdir(), 'af-sim-'))
  await build({
    root,
    configFile: false,
    logLevel: 'error',
    define: { __AF_DEMO__: 'false', __AF_STORE__: '"steam"' },
    plugins: [{
      name: 'sim-entry',
      resolveId: (id) => (id.endsWith('sim-entry') ? ENTRY : null),
      load: (id) => (id === ENTRY ? MODULES.map((m, i) => `export * as m${i} from ${JSON.stringify(path.join(root, `${m}.ts`))}`).join('\n') : null),
    }],
    build: { outDir: out, emptyOutDir: true, minify: false, target: 'node20', rollupOptions: { external: /^node:/ }, lib: { entry: 'sim-entry', formats: ['es'], fileName: () => 'sim.mjs' } },
  })
  const taken = new Int32Array(new SharedArrayBuffer(4 * 256))
  const done = []
  const crashes = []
  await Promise.all(Array.from({ length: THREADS }, () => new Promise((resolve) => {
    const w = new Worker(fileURLToPath(import.meta.url), { workerData: { bundle: path.join(out, 'sim.mjs'), taken, balance: BALANCE_ONLY } })
    w.on('message', (msg) => done.push(msg))
    w.on('error', (e) => crashes.push(e))
    w.on('exit', resolve)
  })))
  rmSync(out, { recursive: true, force: true })
  done.sort((x, y) => x.index - y.index)
  for (const d of done) console.log(d.lines.join('\n'))
  console.log(summary(done.flatMap((d) => d.rows)))
  for (const e of crashes) console.error(`\n  FALLA  una sección se interrumpió: ${e.stack ?? e}`)
  const bad = done.reduce((n, d) => n + d.failed, crashes.length)
  const blocks = done.filter((d) => /^\n?Balance/.test(d.lines[0]))
  if (blocks.length === 0) console.log(`\n${done.reduce((n, d) => n + d.passed, 0)} comprobaciones correctas, ${bad} fallidas`)
  else console.log(`\n${done.reduce((n, d) => n + d.passed, 0)} comprobaciones correctas, ${bad} fallidas · bloques de balance: ${(Math.max(...blocks.map((d) => d.ms)) / 1000).toFixed(1)} s el más largo, ${(blocks.reduce((n, d) => n + d.ms, 0) / 1000).toFixed(1)} s en total`)
  process.exit(bad === 0 ? 0 : 1)
}
const bundle = await import(pathToFileURL(workerData.bundle).href)
const m = Object.assign({}, ...MODULES.map((_, i) => bundle[`m${i}`]))
const { GameWorld, parseSaveText, SAVE } = m

/** Generador determinista (mulberry32): un fallo se puede repetir. */
const near4 = (a, b) => Math.abs(a - b) < 1e-9
const rngOf = (seed) => () => {
  seed = (seed + 0x6d2b79f5) | 0
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296
}
/** Rutas con números rotos (NaN, infinito, fuera de lo que un JSON conserva exacto) dentro de un valor. */
const broken = (v, at = 'save', acc = []) => {
  if (typeof v === 'number') {
    if (!Number.isFinite(v) || Math.abs(v) > Number.MAX_SAFE_INTEGER) acc.push(`${at}=${v}`)
  } else if (Array.isArray(v)) v.forEach((x, i) => broken(x, `${at}[${i}]`, acc))
  else if (v !== null && typeof v === 'object') for (const [k, x] of Object.entries(v)) broken(x, `${at}.${k}`, acc)
  else if (v === undefined) acc.push(`${at}=undefined`)
  return acc
}
const NOW = Date.UTC(2026, 5, 10, 9)
const newWorld = (seed = 7) => new GameWorld({ rng: rngOf(seed), hourNow: () => 12 })
const saveText = (w, now = NOW) => JSON.stringify(w.toSaveData(now))

// ---------------------------------------------------------------- 1. migración
/** Lo que ya existía en cada versión; de una a otra solo se añadían secciones. */
const base = { game: 'amber-frontier', lastSavedTimestamp: NOW - 3_600_000, mode: 'park', funds: 1234, totalFunds: 9999, pomodoros: 3 }
const enclosures = { triceratops: { count: 2, rare: 0, fence: 1, welfare: 80 }, velociraptor: { count: 1, rare: 1, fence: 2, welfare: 60 } }
const album = { entries: { triceratops: { seen: true, photos: 4, rescued: 2 }, velociraptor: { seen: true, photos: 1, rescued: 1 } }, totalPhotos: 5 }
const layers = [
  { team: { members: { tracker: { level: 7 } } }, expedition: { biome: 'fern_valley', stage: 3, level: { fern_valley: 4 } }, park: { level: 3, enclosures }, album, achievements: ['first_rescue'], wardrobe: { tracker: { palette: 1 } } },
  { contracts: {}, prestige: { patents: 2 } },
  { weather: {}, settings: { volume: 0.2, locale: 'en' } },
  { streak: { current: 5, best: 9 } },
  { supplies: {} },
  { genome: {}, uniques: {} },
  { lab: {} },
  { endgame: {}, focusLog: [] },
]
if (section(`1. Migración v1 → v${SAVE.version}`)) for (let v = 1; v <= SAVE.version; v++) {
  const raw = Object.assign({ ...base, version: v }, ...layers.slice(0, v))
  const g = parseSaveText(JSON.stringify(raw))
  check(`v${v} se acepta`, g !== null)
  if (!g) continue
  check(`v${v} conserva los fondos y el parque`, g.funds === 1234 && g.pomodoros === 3 && g.park.level === 3 && g.park.enclosures.triceratops?.count === 2, JSON.stringify([g.funds, g.park.level]))
  check(`v${v} conserva álbum y expedición`, g.album.entries.triceratops.seen && g.expedition.level.fern_valley === 4)
  const w = newWorld(v)
  w.load(g, NOW)
  for (let i = 0; i < 300; i++) w.update(0.1, NOW + i * 100)
  const data = w.toSaveData(NOW + 30_000)
  check(`v${v} se guarda como v${SAVE.version}`, data.version === SAVE.version)
  const bad = broken(data)
  check(`v${v} sin números rotos tras jugar`, bad.length === 0, bad.slice(0, 5).join(', '))
  check(`v${v} no pierde especies`, Boolean(data.park.enclosures.triceratops && data.park.enclosures.velociraptor))
}

// (L4·97) Una partida de la primera versión con todo lo que hoy existe: ninguna especie, isla ni número se pierde por el camino.
if (section('1 bis. Una partida v1 completa llega entera a la versión actual')) {
  const all = Object.fromEntries(m.SPECIES_IDS.map((id, i) => [id, { count: 1 + (i % 4), rare: i % 5 === 0 ? 1 : 0, fence: 1 + (i % 3), welfare: 50 + (i % 50) }]))
  const v1 = {
    ...base, version: 1, ...layers[0],
    expedition: { biome: 'fern_valley', stage: 1, level: Object.fromEntries(m.BIOME_IDS.map((b, i) => [b, 3 + i])) },
    park: { level: 5, enclosures: all },
    album: { entries: Object.fromEntries(m.SPECIES_IDS.map((id, i) => [id, { seen: true, photos: i, rescued: 1 }])), totalPhotos: 99 },
  }
  const w = newWorld(97)
  w.load(parseSaveText(JSON.stringify(v1)), NOW)
  check('las 108 especies siguen en su recinto', m.SPECIES_IDS.length === 108 && m.SPECIES_IDS.every((id, i) => w.park.enclosure(id)?.count >= 1 + (i % 4)), m.SPECIES_IDS.filter((id) => !w.park.enclosure(id)).slice(0, 5).join(' '))
  check('las 108 especies siguen en el Álbum', m.SPECIES_IDS.every((id) => w.album.state.entries[id].seen))
  check('el nivel de las 14 islas se conserva', m.BIOME_IDS.length === 14 && m.BIOME_IDS.every((b, i) => w.expedition.state.level[b] >= 3 + i), JSON.stringify(w.expedition.state.level))
  // Se juega un rato en cada isla y se guarda y se vuelve a abrir: todo sigue igual.
  let now = NOW
  const s = w.expedition.state
  s.riftOpen = s.permianOpen = true
  s.opened = [...m.BIOME_IDS]
  for (const b of m.BIOME_IDS) {
    check(`${b}: se puede ir`, s.biome === b || w.setBiome(b))
    for (let i = 0; i < 1_200; i++) { now += 100; w.update(0.1, now); if (i % 50 === 0) w.activityPulse() }
    const bad = broken(w.toSaveData(now))
    check(`${b}: 2 min sin números rotos`, bad.length === 0, bad.slice(0, 4).join(', '))
  }
  const text = saveText(w, now)
  const again = newWorld(98)
  again.load(parseSaveText(text), now)
  const strip = (g) => { const { lastSavedTimestamp, ...rest } = JSON.parse(saveText(g, now)); return rest }
  const [a, b] = [strip(w), strip(again)]
  // Los relojes en marcha (huevos, crías) pueden moverse menos de un segundo entre guardar y abrir.
  const same = (x, y) => (typeof x === 'number' && typeof y === 'number' ? Math.abs(x - y) < 1 : x !== null && y !== null && typeof x === 'object' && typeof y === 'object' ? [...new Set([...Object.keys(x), ...Object.keys(y)])].every((k) => same(x[k], y[k])) : x === y)
  const differ = Object.keys(a).filter((k) => !same(a[k], b[k]))
  for (const k of ['park', 'album', 'team', 'achievements', 'genome', 'uniques']) check(`guardar y abrir no cambia «${k}»`, !differ.includes(k), JSON.stringify(b[k])?.slice(0, 160))
  // Un número roto dentro del archivo (edición a mano, disco dañado) no contamina la partida.
  const dirty = JSON.parse(text)
  dirty.funds = 'NaN'; dirty.park.level = -7; dirty.expedition.stage = 1e99; dirty.team = null
  const g = parseSaveText(JSON.stringify(dirty))
  const w3 = newWorld(99)
  if (g) w3.load(g, now)
  for (let i = 0; i < 300; i++) w3.update(0.1, now + i * 100)
  check('un archivo con valores imposibles se sanea', broken(w3.toSaveData(now)).length === 0 && w3.funds >= 0 && w3.park.state.level >= 1)
}

// ---------------------------------------------------------------- 2. rechazo
if (section('El reloj del juego va al paso del real, sea cual sea la pantalla')) {
  const raf = globalThis.requestAnimationFrame, cancel = globalThis.cancelAnimationFrame, perf = performance.now
  let next = null
  let now = 0
  globalThis.requestAnimationFrame = (fn) => { next = fn; return 1 }
  globalThis.cancelAnimationFrame = () => { next = null }
  performance.now = () => now
  for (const hz of [20, 30, 50, 59.94, 60, 75, 90, 120, 144, 165, 240]) {
    for (const fps of [30, 15]) {
      const rng = rngOf(Math.round(hz) + fps)
      let sum = 0
      let steps = 0
      now = 0
      const loop = new m.GameLoop({ update: (dt) => { sum += dt; steps++ }, render: () => undefined })
      loop.setFps(fps)
      loop.start()
      // 60 s de pantalla, con ±1 ms de temblor en cada refresco.
      for (let i = 1; i <= hz * 60; i++) { now = i * 1000 / hz + (rng() - 0.5) * 2; next?.(now) }
      loop.stop()
      check(`${hz} Hz a ${fps} FPS: 60 s de pantalla son 60 s de juego`, Math.abs(sum - 60) < 0.15 && steps / 60 <= fps * 1.02, `${sum.toFixed(2)} s, ${(steps / 60).toFixed(1)} FPS`)
    }
  }
  globalThis.requestAnimationFrame = raf
  globalThis.cancelAnimationFrame = cancel
  performance.now = perf
}

if (section('2. Partidas ajenas o dañadas')) {
for (const [name, text] of [
  ['Taskbar Hero (sin marca)', JSON.stringify({ version: 3, hero: { level: 10 }, gold: 99 })],
  ['Taskbar Hero (con marca)', JSON.stringify({ game: 'taskbar-hero', version: 1, hero: {} })],
  ['versión futura', JSON.stringify({ ...base, version: SAVE.version + 1 })],
  ['versión 0', JSON.stringify({ ...base, version: 0 })],
  ['JSON cortado', '{"game":"amber-frontier","version":1,'],
  ['vacío', ''],
  ['lista', '[]'],
  ['null', 'null'],
]) {
  let r = 'lanzó'
  try { r = parseSaveText(text) } catch { /* se comprueba abajo */ }
  check(`se rechaza: ${name}`, r === null, String(r))
}
// Basura con la marca correcta: se sanea sin lanzar.
{
  const junk = { game: 'amber-frontier', version: SAVE.version, lastSavedTimestamp: 'x', funds: 'NaN', pomodoros: -5, park: { level: 1e99, enclosures: { triceratops: { count: 'a', welfare: null }, dragon: {} } }, expedition: 7, album: [], endgame: { archive: { kills: 'mil' } }, settings: { theme: 'neon', photoFrame: 4, uiScale: 9 } }
  let g = null
  try { g = parseSaveText(JSON.stringify(junk)) } catch (e) { check('la basura no lanza', false, String(e)) }
  check('la basura se sanea', g !== null && broken(g).length === 0, g ? broken(g).slice(0, 5).join(', ') : '')
  check('ajustes desconocidos vuelven al valor por defecto', g?.settings.theme === 'slate' && g?.settings.photoFrame === 'amber')
}
}

// ---------------------------------------------------------------- 3. simulación
if (section(`3. Simulación de ${HOURS} h`)) {
  const w = newWorld(2026)
  w.skipOnboarding()
  w.settings = { ...w.settings, parkView: 'safari' }
  let now = NOW
  const t0 = performance.now()
  let bad = []
  let maxEvents = 0
  let maxToasts = 0
  const hours = []
  const count = {}
  const stop = tally(w, count)
  const steps = HOURS * 36_000
  for (let i = 1; i <= steps && bad.length === 0; i++) {
    now += 100
    w.update(0.1, now)
    if (i % 10 === 0) {
      maxEvents = Math.max(maxEvents, w.events.drain().length)
      maxToasts = Math.max(maxToasts, w.toasts.items.length)
    }
    // Un jugador real: actividad, cambios de vista, compras, Pomodoros e islas nuevas.
    if (i % 50 === 0) w.activityPulse()
    if (i % 3_000 === 0) w.toggleMode()
    if (i % 6_000 === 0) { w.upgradePark(); w.upgradeAllGear(w.funds * 0.5); for (const id of m.SPECIES_IDS) { w.incubator.prepare(id); w.upgradeFence(id) } }
    if (i % 18_000 === 0) w.startPomodoro(now)
    if (i % 36_000 === 0) {
      for (const b of Object.keys(w.expedition.state.level)) if (w.setBiome(b)) break
      const text = saveText(w, now)
      bad = broken(JSON.parse(text))
      if (/:null/.test(text)) for (const p of broken(w.toSaveData(now))) bad.push(p)
      const again = parseSaveText(text)
      check(`hora ${i / 36_000}: el guardado se vuelve a leer`, again !== null && Math.abs(again.funds - w.funds) < 1)
      hours.push({ dna: count.dna, funds: w.totalFunds, species: w.park.speciesCount, park: w.park.state.level, best: Object.values(w.expedition.state.best).reduce((n, x) => n + x, 0), top: Math.max(...Object.values(w.expedition.state.best)), emergencies: w.emergency.state.contained + w.emergency.state.backup })
      const h = hours.at(-1)
      const kinds = Object.values(count.done)
      if ([1, 4, 8, 12, HOURS].includes(i / 36_000)) row('campo', [`${i / 36_000} h reales, con compras`, String(kinds.reduce((n, x) => n + x, 0)), kinds.join(' / '), `Nv. ${h.top}`, Math.round(count.dna).toLocaleString('es-ES'), Math.round(h.funds).toLocaleString('es-ES'), `${h.species} especies · Parque Nv. ${h.park} · ${h.emergencies} emergencias`])
    }
  }
  const s = w.toSaveData(now)
  check('sin NaN, infinitos ni desbordamientos', bad.length === 0 && broken(s).length === 0, bad.slice(0, 8).join(', '))
  check('hubo progreso', w.totalFunds > 0 && s.endgame.archive.kills > 0, `fondos ${w.totalFunds}, bajas ${s.endgame.archive.kills}`)
  check('las colas no crecen sin fin', maxEvents < 500 && maxToasts < 20 && w.floats.items.length < 100, `eventos ${maxEvents}, avisos ${maxToasts}`)
  check('las estadísticas son finitas', broken(w.stats).length === 0)
  stop()
  check('se pasa por las 4 modalidades de estación', Object.values(count.done).every((n) => n >= 20 * HOURS / 12), JSON.stringify(count.done))
  check('ADN y Fondos crecen cada hora, sin estancarse', hours.every((h, i) => i === 0 || (h.dna > hours[i - 1].dna && h.funds > hours[i - 1].funds)), JSON.stringify(hours))
  if (HOURS >= 12) {
    const third = (k) => [hours[3][k], hours[7][k], hours[11][k]]
    for (const k of ['species', 'best']) { const [a, b, c] = third(k); check(`12 h: ${k === 'species' ? 'las especies' : 'los niveles'} crecen en cada tercio`, a > hours[0][k] && b > a && c > b, [hours[0][k], a, b, c].join(' → ')) }
    check('12 h: el Parque sube de nivel', hours[11].park > hours[0].park && hours[11].park >= 3, hours.map((h) => h.park).join(' '))
    check('12 h: el progreso no se dispara', hours[11].top <= 30 && hours[11].species < 60, `Nv. ${hours[11].top}, ${hours[11].species} especies`)
  }
  if (HOURS >= 24) {
    // (L4·94) La curva larga: sigue subiendo en la segunda mitad del día y cada hora rinde más, sin dispararse.
    const [half, full] = [hours[11], hours[23]]
    check('24 h: niveles, especies y Fondos siguen creciendo', full.best > half.best && full.species > half.species && full.funds > half.funds * 2, JSON.stringify([half, full]))
    check('24 h: el progreso no se dispara', full.top <= 40 && full.species < 80 && full.funds < 1e10 && full.funds / half.funds < 60, JSON.stringify(full))
    check('24 h: ninguna hora se queda en blanco', hours.every((h, i) => i === 0 || h.funds - hours[i - 1].funds > (hours[i - 1].funds / i) * 0.2))
  }
  say(`  ${steps} pasos en ${((performance.now() - t0) / 1000).toFixed(1)} s · fondos ${Math.round(w.totalFunds)} · bajas ${s.endgame.archive.kills} · parque Nv. ${s.park.level} · guardado ${(JSON.stringify(s).length / 1024).toFixed(0)} KB`)
  // Ausencia de 12 h y ventana oculta.
  const g = parseSaveText(saveText(w, now))
  const w2 = newWorld(3)
  w2.load(g, now + HOURS * 3_600_000)
  check('ausencia larga sin números rotos', broken(w2.toSaveData(now + HOURS * 3_600_000)).length === 0)
  w2.hiddenTick(60, now + HOURS * 3_600_000 + 60_000)
  check('pulso oculto sin números rotos', broken(w2.toSaveData(now + HOURS * 3_600_000 + 60_000)).length === 0)
}

// ---------------------------------------------------------------- 4. emojis
if (section('4. Interfaz sin emojis')) {
  // Los símbolos tipográficos de texto (flechas, estrella, aspa) no son emojis; se veta la presentación emoji.
  const emoji = /\p{Emoji_Presentation}|\uFE0F|[\u{1F000}-\u{1FAFF}]/u
  const hits = []
  for (const f of [...files('src/ui'), ...files('src/i18n'), path.join(root, 'index.html')]) {
    const text = readFileSync(f, 'utf8')
    // También los escritos como \u{1F...} o \u2B50.
    const plain = text.replace(/\\u\{([0-9a-fA-F]+)\}|\\u([0-9a-fA-F]{4})/g, (all, a, b) => {
      try { return String.fromCodePoint(parseInt(a ?? b, 16)) } catch { return all }
    })
    plain.split('\n').forEach((line, i) => { if (emoji.test(line)) hits.push(`${path.relative(root, f)}:${i + 1}`) })
  }
  check('0 emojis en src/ui y los textos', hits.length === 0, hits.slice(0, 8).join(', '))
}

// ---------------------------------------------------------------- 5. DOM
if (section('5. Lógica sin DOM')) {
  const dom = /\b(document|window|navigator|localStorage|sessionStorage|HTML\w*Element|CanvasRenderingContext2D|AudioContext|requestAnimationFrame|XMLHttpRequest)\b\s*(\.|\(|\[|;|,|\)|>)/
  const outside = /from '(\.\.\/)+(render|ui|audio|input|platform|engine|trailer)\//
  const hits = []
  for (const f of files('src/game', /\.ts$/)) {
    const code = readFileSync(f, 'utf8').replace(/\/\*[\s\S]*?\*\//g, (c) => c.replace(/[^\n]/g, ' ')).replace(/(^|[^:])\/\/.*$/gm, '$1')
    code.split('\n').forEach((line, i) => { if (dom.test(line) || outside.test(line)) hits.push(`${path.relative(root, f)}:${i + 1}`) })
  }
  check('0 fugas de DOM en src/game', hits.length === 0, hits.slice(0, 8).join(', '))
}

// (L4·95) Memoria de las hojas de dinosaurio y reglas del motor de dibujo.
if (section('5 bis. Hojas con tope de memoria y reglas de dibujo')) {
  const c = new m.SheetCache(100, (v) => v)
  for (let k = 0; k < 10; k++) c.set(k, 10)
  check('caben justo diez hojas de 10 en 100', c.size === 10 && c.bytes === 100)
  c.get(0)
  c.set(10, 10)
  check('sale la que lleva más tiempo sin usarse, no la más antigua', c.get(0) === 10 && c.get(1) === undefined && c.bytes === 100)
  c.set(11, 95)
  check('una hoja grande desaloja las que hagan falta', c.get(11) === 95 && c.bytes <= 100 && c.size === 1, `${c.size} ${c.bytes}`)
  c.set(12, 500)
  check('la recién pedida se queda aunque sola pase del tope', c.get(12) === 500 && c.size === 1)
  // Las que crecen después de guardarse (se hornean por partes) también cuentan al repasar.
  const grow = [{ n: 40 }, { n: 40 }]
  const g = new m.SheetCache(100, (v) => v.n)
  g.set(0, grow[0]); g.set(1, grow[1])
  grow[1].n = 80
  g.trim()
  check('una hoja que crece también se cuenta', g.size === 1 && g.get(1) === grow[1])
  const rng = rngOf(95)
  const r = new m.SheetCache(1_000, (v) => v)
  let over = 0
  for (let i = 0; i < 20_000; i++) { const k = Math.floor(rng() * 400); if (r.get(k) === undefined) r.set(k, 1 + Math.floor(rng() * 90)); if (r.bytes > 1_000) over++ }
  check('20 000 usos al azar: nunca se pasa del tope', over === 0 && r.size > 5)
  // La escena se mide con `viewWidth`: el lienzo es más grande que ella según el tamaño de la franja.
  const code = (f) => readFileSync(f, 'utf8').replace(/\/\*[\s\S]*?\*\//g, (x) => x.replace(/[^\n]/g, ' ')).replace(/(^|[^:])\/\/.*$/gm, '$1')
  const wide = []
  for (const f of files('src/render', /\.ts$/)) if (!f.endsWith('screen.ts')) code(f).split('\n').forEach((line, i) => { if (/\bctx\.canvas\.(width|height)\b/.test(line)) wide.push(`${path.relative(root, f)}:${i + 1}`) })
  check('nadie dibuja con el ancho del lienzo', wide.length === 0, wide.slice(0, 6).join(', '))
  // La postal del parque cambia los ajustes y la cámara mientras se pinta y los devuelve al acabar: es la única excepción.
  const card = /Renderer\.ts$/, lends = /\bw\.(settings|park\.camera\.x) = /
  const writes = []
  for (const f of files('src/render', /\.ts$/)) code(f).split('\n').forEach((line, i) => { if (/\b(world|w)\.[\w.]+\s*(\+|-|\*)?=[^=>]/.test(line) && !(card.test(f) && lends.test(line))) writes.push(`${path.relative(root, f)}:${i + 1}`) })
  check('el dibujo no cambia la partida', writes.length === 0, writes.slice(0, 6).join(', '))
}

// (L4·100) Cada control de la interfaz se marca para que el clic no lo atraviese.
if (section('5 ter. Ningún control se queda sin marcar')) {
  const loose = []
  for (const f of files('src/ui', /\.ts$/)) {
    const lines = readFileSync(f, 'utf8').split('\n')
    lines.forEach((line, i) => {
      const v = /(?:const|let)?\s*(\w+)\s*=\s*(?:el|document\.createElement)\('(button|input|select|textarea)'/.exec(line)
      if (!v) return
      // La marca va en las líneas siguientes, sobre la misma variable (el campo oculto de copiar no se pulsa).
      const near = lines.slice(i, i + 14).join('\n')
      const marked = new RegExp(`\\b${v[1]}\\.(setAttribute\\('data-interactive'|dataset\\['?interactive|dataset\\.interactive)`).test(near)
      const offscreen = v[2] === 'textarea' && /execCommand/.test(near)
      // Casillas y deslizadores van dentro de una etiqueta que ya está marcada.
      const inLabel = /el\('label'[\s\S]*setAttribute\('data-interactive'/.test(lines.slice(Math.max(0, i - 4), i).join('\n'))
      if (!marked && !offscreen && !inLabel) loose.push(`${path.relative(root, f)}:${i + 1}`)
    })
  }
  check('botones y campos con data-interactive', loose.length === 0, loose.join(', '))
}

// ---------------------------------------------------------------- 6. Steam
if (section('6. Steamworks')) {
  const names = m.ACHIEVEMENT_IDS.map((id) => m.steamApiName(id))
  check('65 logros', m.ACHIEVEMENT_IDS.length === 65, String(m.ACHIEVEMENT_IDS.length))
  check('nombres de API únicos y válidos', new Set(names).size === 65 && names.every((n) => typeof n === 'string' && m.STEAM_API_NAME_RE.test(n)), names.filter((n, i) => names.indexOf(n) !== i).join(', '))
  const w = newWorld()
  const v = m.steamStatValues(w.stats)
  check('estadísticas enteras de 32 bits', Object.keys(v).length === m.STEAM_STAT_NAMES.length && Object.entries(v).every(([k, n]) => m.STEAM_API_NAME_RE.test(k) && Number.isInteger(n) && n >= 0))
  const huge = m.steamStatValues({ ...w.stats, fundsEarned: 1e300, kills: NaN })
  check('estadísticas saturan sin romperse', huge.STAT_FUNDS_EARNED === 2_147_483_647 && huge.STAT_DEFEATS === 0)
  check('16 estadísticas con las cinco de la Fase 10', m.STEAM_STAT_NAMES.length === 16 && ['STAT_ENDLESS_MAX', 'STAT_BOSSRUSH_WINS', 'STAT_INSPECTIONS_S', 'STAT_INCLUSIONS', 'STAT_BRANCHES_DONE'].every((k) => m.STEAM_STAT_NAMES.includes(k)))
  // Una partida nueva no tiene nada hecho; una con todo hecho los tiene todos.
  check('una partida nueva empieza sin logros', m.ACHIEVEMENT_IDS.every((id) => m.achievementProgress(id, w.stats) < m.achievementNeed(id)), m.ACHIEVEMENT_IDS.filter((id) => m.achievementProgress(id, w.stats) >= m.achievementNeed(id)).join())
  const all = Object.fromEntries(Object.entries(w.stats).map(([k, x]) => [k, typeof x === 'boolean' ? true : 1e9]))
  check('con todo hecho, los 65', new m.AchievementSystem().check(all, []).length === 65 && m.ACHIEVEMENT_IDS.every((id) => m.achievementProgress(id, all) === m.achievementNeed(id)))
  const nan = Object.fromEntries(Object.entries(w.stats).map(([k, x]) => [k, typeof x === 'boolean' ? false : NaN]))
  check('un número roto no regala un logro', new m.AchievementSystem().check(nan, []).length === 0 && m.ACHIEVEMENT_IDS.every((id) => m.achievementProgress(id, nan) === 0))

  // (L4·92) Los nuevos leen lo que de verdad ha pasado en la partida.
  {
    const g = newWorld(11)
    const has = (id) => g.achievements.unlocked.has(id)
    const tick = () => { for (let i = 0; i < 45; i++) g.update(1 / 30) }
    const NEW = ['engineer_max', 'biomes_10', 'bossrush_clear', 'endless_25', 'inspector_s', 'park_lv8', 'relics_all', 'rd_complete', 'mine_deep', 'sky_top', 'wonders_all', 'epilogue', 'mascot_bond']
    tick()
    check('ninguno de los nuevos sale solo', !NEW.some(has), NEW.filter(has).join())
    const eng = g.team.member('engineer')
    eng.spec = [1, 2, 1]
    for (const k of m.GEAR_SLOTS) eng.gear[k] = m.SPECIALIST.maxGearTier - 1
    m.BIOME_IDS.slice(0, 9).forEach((b) => { g.atlas.state.explored[b] = m.ATLAS.sectorMeters[0] })
    g.works.raids.depth = 24
    g.inspection.state.wins[2] = 4
    g.park.state.level = 7
    g.crew.relics.push(...m.RELIC_IDS.slice(1))
    g.works.tech.push(...m.TECH_IDS.slice(1))
    g.mine.islands.fern_valley = { ...(g.mine.islands.fern_valley ?? {}), deep: m.MINE.galleries - 1 }
    tick()
    check('a falta de un paso, tampoco', !NEW.some(has), NEW.filter(has).join())
    for (const k of m.GEAR_SLOTS) eng.gear[k] = m.SPECIALIST.maxGearTier
    g.atlas.state.explored[m.BIOME_IDS[9]] = m.ATLAS.sectorMeters[0]
    g.works.raids.depth = 25
    g.works.raids.wins = 1
    g.inspection.state.wins[3] = 1
    g.park.state.level = 8
    g.crew.relics.push(m.RELIC_IDS[0])
    g.works.tech.push(m.TECH_IDS[0])
    tick()
    const want = ['engineer_max', 'biomes_10', 'endless_25', 'bossrush_clear', 'inspector_s', 'park_lv8', 'relics_all', 'rd_complete']
    check('y al darlo, sí', want.every(has), want.filter((id) => !has(id)).join())
  }

  // (L4·93) Rich Presence.
  {
    const vdf = readFileSync(path.join(root, 'docs/steam_rich_presence_loc.vdf'), 'utf8')
    const langs = Object.fromEntries([...vdf.matchAll(/\n\t"(\w+)"\n\t\{\n\t\t"Tokens"\n\t\t\{\n([\s\S]*?)\n\t\t\}/g)].map((x) => [x[1], Object.fromEntries([...x[2].matchAll(/"(#\w+)"\t"([^"]*)"/g)].map((y) => [y[1], y[2]]))]))
    const LOCALE = { english: 'en', spanish: 'es', latam: 'es', brazilian: 'pt', portuguese: 'pt', french: 'fr', german: 'de' }
    check('siete idiomas de Steam', Object.keys(langs).sort().join() === Object.keys(LOCALE).sort().join(), Object.keys(langs).join())
    const odd = []
    for (const [l, tk] of Object.entries(langs)) {
      for (const k of m.PRESENCE_KINDS) if (!tk[m.PRESENCE_TOKEN[k]]) odd.push(`${l}:${k}`)
      for (const b of m.BIOME_IDS) if (tk[`#Biome_${b}`] !== m.tIn(LOCALE[l], `biome.${b}.name`)) odd.push(`${l}:${b}`)
      if (Object.keys(tk).length !== m.PRESENCE_KINDS.length + m.BIOME_IDS.length) odd.push(`${l} sobra algo`)
    }
    check('cada idioma tiene todos los estados y las catorce islas con su nombre del juego', odd.length === 0, odd.slice(0, 6).join())
    const g = newWorld(12)
    const seen = []
    const say1 = (kind) => {
      const p = m.steamPresence(g), used = [...vdf.matchAll(/%(\w+)%/g)].map((x) => x[1])
      seen.push(m.presenceKind(g) === kind && p.details.steam_display === m.PRESENCE_TOKEN[kind] && !/[{}]|undefined|NaN/.test(p.statusText) && used.every((k) => k in p.details) && Object.keys(p.details).length <= 12 ? '' : `${kind}: ${m.presenceKind(g)} «${p.statusText}»`)
    }
    g.setMode('expedition'); g.update(1 / 30); say1('expedition')
    g.setMode('park'); say1('park')
    Object.defineProperty(g.inspection, 'active', { value: true, configurable: true }); say1('inspection'); delete g.inspection.active
    g.setMode('expedition'); g.update(1 / 30)
    for (const [visit, lv, kind] of [['mineVisit', -4, 'mine'], ['skyVisit', 3, 'sky']]) {
      Object.defineProperty(g[visit], 'on', { value: true, configurable: true }); Object.defineProperty(g[visit], 'level', { value: lv, configurable: true })
      say1(kind)
      if (!m.steamPresence(g).statusText.includes(String(Math.abs(lv)))) seen.push(`${kind} sin nivel`)
      delete g[visit].on; delete g[visit].level
    }
    for (const kind of ['rush', 'endless']) { g.expedition.raid = { kind, foes: [], wave: 3, cleared: 2, time: 0, outro: 0, won: false }; say1(kind) }
    g.expedition.raid = null
    g.resting = true; say1('rest'); g.resting = false
    check('la presencia dice lo que está pasando', seen.every((x) => x === ''), seen.filter(Boolean).join(' | '))
  }
}

// ---------------------------------------------------------------- 6b. Crónica completa
if (section('Fase 10: la Crónica llega al epílogo y las catorce islas tienen notas')) {
  const S = m.ATLAS.sectorMeters
  const map = (a, biomes, n) => biomes.forEach((b) => { a.state.explored[b] = n > 0 ? S[n - 1] : 0 })
  const ctx = { species: 40, parkLevel: 8 }
  const a = new m.AtlasSystem(m.newAtlasState())
  const camp = (x) => { x.state.camps.fern_valley = x.state.camps.amber_canyon = true }
  map(a, m.BIOME_IDS, 4); camp(a)
  check('sin decisión, la Crónica espera en el capítulo 6', a.advanceChronicle(ctx) === 6 && a.advanceChronicle(ctx) === 0 && a.canDecide && !a.closeBook())
  a.decide('outreach')
  check('después, un capítulo cada vez', [0, 1, 2, 3].map(() => a.advanceChronicle(ctx)).join() === '7,8,9,0')
  check('el cuaderno se cierra una sola vez', a.closeBook() && !a.closeBook() && a.state.epilogue)

  const b = new m.AtlasSystem(m.newAtlasState())
  map(b, m.BASE_BIOMES, 1); camp(b)
  b.advanceChronicle(ctx); b.decide('conservation')
  const steps = []
  for (const isle of m.LATE_CHAPTERS) { map(b, [isle], 1); steps.push(b.advanceChronicle(ctx)); map(b, [isle], 2); steps.push(b.advanceChronicle({ species: 0, parkLevel: 1 })) }
  check('los capítulos 7–9 piden 2 sectores en su isla y no dependen del Parque', steps.join() === '0,7,0,8,0,9', steps.join())
  check('el epílogo pide 2 sectores en las catorce', !b.closeBook() && b.epilogueIsles() === 3)
  map(b, m.BIOME_IDS, 2)
  check('y entonces llega', b.epilogueIsles() === 14 && b.closeBook())

  const c = new m.AtlasSystem(m.newAtlasState())
  const outer = m.BIOME_IDS.slice(6)
  check('28 notas, dos por isla', m.NOTES === 28 && c.noteCount() === 0 && !m.BIOME_IDS.some((x) => c.studied(x)))
  const grow = outer.map((x) => { const n = []; for (let k = 1; k <= 4; k++) { map(c, [x], k); n.push([0, 1].filter((j) => c.noteOpen(m.BIOME_IDS.indexOf(x) * 2 + j)).length + (c.studied(x) ? 'e' : '')) } map(c, [x], 0); return n.join() })
  check('las de fuera salen de su propia cartografía: a los 2 y a los 3 sectores', grow.every((x) => x === '0,1,2e,2e'), grow.join(' | '))
  check('las seis primeras, como siempre', (() => { const d = new m.AtlasSystem(m.newAtlasState()); d.state.notes = 5; return d.noteCount() === 5 && d.studied('fern_valley') && d.studied('amber_canyon') && !d.studied('tar_marsh') })())

  // En la partida: +5 % de ADN en la isla estudiada, el aviso, el premio y el guardado.
  const w = newWorld(21)
  w.expedition.state.opened.push('ochre_dunes')
  w.setMode('expedition')
  const dna = (isle, n) => { w.atlas.state.explored[isle] = n > 0 ? S[n - 1] : 0; w.expedition.setBiome(isle); for (let i = 0; i < 40; i++) w.update(1 / 30); return w.expedition.biome === isle ? w.fx.dna : NaN }
  const gain = dna('ochre_dunes', 3) - dna('ochre_dunes', 2)
  check('las dos notas dan +5 % de ADN también en las islas de fuera', Math.abs(gain - m.ATLAS.noteDna) < 1e-9, String(gain))
  map(w.atlas, m.BIOME_IDS, 2)
  w.atlas.state.chapters = 9; w.atlas.state.decision = 'genomics'
  const amber = w.lab.state.pureAmber
  for (let i = 0; i < 30 * 12; i++) w.update(1 / 30)
  check('al cerrar el cuaderno: Ámbar Puro y logro', w.atlas.state.epilogue && w.lab.state.pureAmber - amber >= m.ATLAS.epilogueAmber && w.achievements.unlocked.has('epilogue'), String(w.lab.state.pureAmber - amber))
  const back = parseSaveText(saveText(w))
  check('se guarda y vuelve', back?.atlas?.epilogue === true && back.atlas.chapters === 9)
  const old = JSON.parse(saveText(w)); delete old.atlas.epilogue; old.atlas.chapters = 6
  const o = parseSaveText(JSON.stringify(old))
  check('una partida anterior a la Fase 10 sigue donde estaba', o?.atlas?.epilogue === false && o.atlas.chapters === 6 && o.atlas.decision === 'genomics')
  old.atlas.epilogue = true
  check('un epílogo sin sus capítulos no vale', parseSaveText(JSON.stringify(old))?.atlas?.epilogue === false)
}

// ---------------------------------------------------------------- 7. Fase 6
if (section('7. Búsqueda, vista previa, marcos y música')) {
  const ids = m.SPECIES_IDS
  check('búsqueda sin tildes ni mayúsculas', m.matchesQuery('TRICERÁ', 'Triceratops') && m.matchesQuery('', 'x') && !m.matchesQuery('zzz', 'Triceratops'))
  const facts = { welfare: (id) => (id === ids[5] ? 10 : id === ids[2] ? 90 : null), defeats: (id) => ids.indexOf(id), genome: () => 0 }
  for (const s of m.SPECIES_SORTS) check(`orden ${s}: no pierde ni repite especies`, new Set(m.sortSpecies(ids, s, facts)).size === ids.length)
  const byW = m.sortSpecies(ids, 'welfare', facts)
  check('bienestar: el peor primero, sin recinto al final', byW[0] === ids[5] && byW[1] === ids[2])
  check('bajas: de más a menos', m.sortSpecies(ids, 'defeats', facts)[0] === ids.at(-1))
  check('empates en orden de catálogo', m.sortSpecies(ids, 'genome', facts).every((id, i) => id === ids[i]))
  const w = newWorld()
  const text = saveText(w)
  const p = m.previewOf(parseSaveText(text), m.saveVersionOf(text))
  check('vista previa coherente', p.version === SAVE.version && p.savedAt === NOW && broken(p).length === 0, JSON.stringify(p))
  check('avisa si el archivo es más antiguo o tiene menos', m.previewWarnings({ ...p, species: 9 }, { ...p, savedAt: NOW - 1e7 }).join() === 'older,lessProgress')
  check('vista previa no lanza con basura', m.saveVersionOf('{') === 0)
  const none = { maxCrit: 0, deepest: 0, focusSeconds: 0, bestStreak: 0, skeletons: 0, kills: 0, ancestralKills: 0, photos: 0, grants: 0, pioneer: 0 }
  const all = { ...Object.fromEntries(Object.keys(none).map((k) => [k, 1e6])), grants: 2 ** m.GRANT_IDS.length - 1 }
  check('marcos: uno al empezar, todos al final', m.PHOTO_FRAME_IDS.filter((f) => m.frameUnlocked(f, none)).join() === 'amber' && m.PHOTO_FRAME_IDS.every((f) => m.frameUnlocked(f, all)))
  // (L4·46–48) Pinturas, emblema y pegatinas.
  check('pinturas: solo la clásica al empezar, las seis al final', m.PAINT_IDS.filter((k) => m.paintUnlocked(k, none)).join() === 'classic' && m.PAINT_IDS.every((k) => m.paintUnlocked(k, all)))
  check('cosméticos: 6 pinturas, 18 marcos y 4 estilos, un bit por cada uno', m.cosmeticMask(all) === 2 ** (m.PAINT_IDS.length + m.PHOTO_FRAME_IDS.length + m.STYLE_IDS.length) - 1 && m.PAINT_IDS.length === 6 && m.PHOTO_FRAME_IDS.length === 18)
  const junk = [undefined, null, 7, 'x', [], { paint: 'neon', crest: { shield: 9, icon: null, field: 99, mark: -4 } }, { crest: { field: 3, mark: 3 } }, { crest: { field: 1, mark: 1 } }, { crest: { field: 0, mark: 0 } }].map(m.parseLivery)
  check('emblema: con basura da siempre uno legible', junk.every((l) => m.PAINT_IDS.includes(l.paint) && m.SHIELD_IDS.includes(l.crest.shield) && m.CREST_ICONS.includes(l.crest.icon) && m.CREST_COLORS[l.crest.field] && m.CREST_COLORS[l.crest.mark] && l.crest.field !== l.crest.mark))
  const wl = newWorld()
  wl.setPaint('gold')
  check('una pintura sin ganar no se puede poner', wl.livery.paint === 'classic')
  wl.endgame.archive.skeletons = 3
  wl.setPaint('gold')
  wl.setCrest({ shield: 'hex', icon: 'claw', field: 4 })
  wl.setCrest({ mark: 4 })
  check('fondo y figura nunca del mismo color', wl.livery.crest.field !== wl.livery.crest.mark && wl.livery.crest.mark === 4)
  const back = newWorld()
  back.load(parseSaveText(saveText(wl)), NOW)
  check('pintura y emblema se guardan', JSON.stringify(back.livery) === JSON.stringify(wl.livery) && back.livery.paint === 'gold')
  check('pegatinas: lista cerrada y en orden', m.parseStickers(['tag', 'x', 'stamp', 3], ['crest']).join() === 'stamp,tag' && m.parseStickers('no', ['crest']).join() === 'crest')
}

// ---------------------------------------------------------------- banda sonora
if (section('Banda sonora y paisaje sonoro')) {
  /** Espectro de potencia (FFT radix 2 con ventana de Hann). */
  const power = (x, n, from = 0) => {
    const re = new Float64Array(n), im = new Float64Array(n)
    for (let i = 0; i < n; i++) re[i] = (x[from + i] ?? 0) * (0.5 - 0.5 * Math.cos((2 * Math.PI * i) / n))
    for (let i = 1, j = 0; i < n; i++) {
      let bit = n >> 1
      for (; j & bit; bit >>= 1) j ^= bit
      j ^= bit
      if (i < j) [re[i], re[j]] = [re[j], re[i]]
    }
    for (let len = 2; len <= n; len <<= 1) for (let i = 0; i < n; i += len) for (let k = 0; k < len / 2; k++) {
      const w = (-2 * Math.PI * k) / len, a = i + k, b = a + len / 2
      const xr = re[b] * Math.cos(w) - im[b] * Math.sin(w), xi = re[b] * Math.sin(w) + im[b] * Math.cos(w)
      re[b] = re[a] - xr; im[b] = im[a] - xi; re[a] += xr; im[a] += xi
    }
    return Float64Array.from({ length: n / 2 }, (_, i) => re[i] ** 2 + im[i] ** 2)
  }
  const rmsOf = (x) => Math.sqrt(x.reduce((a, v) => a + v * v, 0) / x.length)

  // Partitura: compases exactos y una melodía que nunca roza con su acorde.
  for (const scene of m.MUSIC_SCENES) {
    const th = m.THEMES[scene], drive = m.driveOf(scene)
    const bad = []
    for (const [part, beats] of [[th.a, th.beats], [th.b, th.beats], ...(drive ? [[drive.c, drive.beats], [drive.d, drive.beats], [drive.e, drive.beats]] : [])]) {
      const sec = m.parseSection(part)
      if (sec.chords.length !== 8 || sec.bars.length !== 8) bad.push('no son 8 compases')
      part.melody.split('|').forEach((bar, i) => {
        const sum = bar.trim().split(/\s+/).reduce((a, x) => a + Number(x.split('/')[1]), 0)
        if (sum !== beats) bad.push(`compás ${i + 1} suma ${sum}`)
      })
      const flat = sec.bars.flatMap((bar, i) => bar.map((n) => ({ ...n, i })))
      flat.forEach((n, k) => {
        const pc = n.midi % 12, tones = sec.chords[n.i].tones, next = flat[k + 1]
        // Medio tono contra el acorde solo como nota de paso: breve, fuera del primer pulso y resuelta por grado.
        const passing = n.beat > 0 && n.length <= 0.5 && next && Math.abs(next.midi - n.midi) <= 2
        if (!tones.includes(pc) && !passing && tones.some((x) => (pc - x + 12) % 12 === 1)) bad.push(`roce en el compás ${n.i + 1}`)
      })
    }
    // Rejillas: cada una reparte el compás en partes que caen a tempo (4/4 en 8 o 16; 3/4 y 6/8 en 6 o 12).
    for (const g of [drive, th.groove]) for (const row of g ? [g.bass, g.hot, ...g.lines.map((l) => l.hits)] : []) for (const grid of row ? m.parseGrid(row) : []) {
      if (!((g === drive ? drive.beats : th.beats) === 4 ? [8, 16] : [6, 12]).includes(grid.size)) bad.push(`rejilla de ${grid.size}: ${row}`)
    }
    check(`${scene}: compases exactos y melodía sin roces`, bad.length === 0, bad.join(', '))
  }
  check('veinte piezas, todas distintas', m.MUSIC_SCENES.length === 20 && new Set(m.MUSIC_SCENES.map((s) => m.THEMES[s].a.melody)).size === 20 && new Set(m.MUSIC_SCENES.map((s) => m.THEMES[s].a.chords)).size === 20)
  const biomes = Object.keys(m.BIOMES)
  const mine = biomes.map((b) => m.sceneFor(null, b))
  check('cada isla tiene su propia pieza, con aventura, tensión y Jefe', new Set(mine).size === biomes.length && mine.every((s) => m.driveOf(s)))
  const faces = mine.flatMap((s) => { const d = m.driveOf(s); return [d.c.melody, d.d.melody, d.e.melody] })
  check('42 temas de acción distintos', new Set(faces).size === biomes.length * 3)
  check('cada isla con su ritmo', new Set(mine.map((s) => JSON.stringify(m.driveOf(s).lines))).size === biomes.length)
  check('el agua es un vals (3/4): la laguna y el Oceanario', m.THEMES.lagoon.beats === 3 && m.driveOf('lagoon').beats === 3 && m.THEMES.oceanarium.beats === 3)
  check('la acción lleva pulso: siempre más viva que la calma', mine.every((s) => {
    const th = m.THEMES[s], d = m.driveOf(s), pulse = (bpm, beats) => bpm / (beats === 6 ? 3 : 1)
    return pulse(d.bpm, d.beats) >= 76 && pulse(d.bpm, d.beats) > pulse(th.bpm, th.beats) * 1.25
  }))
  check('rincones del santuario', m.sceneFor('park', 'coral_lagoon') === 'sanctuary' && m.sceneFor('oceanarium', 'ash_peaks') === 'oceanarium' && m.sceneFor('safari', 'ash_peaks') === 'safari')

  // Arreglo: registro, orden y densidad según el estado del juego.
  const density = {}
  const wild = new Set(['drum', 'snare', 'conga', 'tick', 'cymbal', 'horn', 'stacc'])
  let inside = true, clean = true, restsCalm = 0, restsAction = 0, drumsCalm = 0
  const fault = []
  const cases = [['focus', 0], ['calm', 0], ['field', 0.12], ['field', 0.7], ['boss', 0.88], ['boss', 1]]
  for (const scene of m.MUSIC_SCENES) for (const [mood, tension] of cases) {
    if (!m.driveOf(scene) && mood !== 'focus' && mood !== 'calm') continue
    const c = new m.Composer(rngOf(3), scene)
    const action = mood === 'field' || mood === 'boss'
    let notes = 0, seconds = 0
    for (let bar = 0; bar < 120; bar++) {
      const plan = c.next(mood, bar % 2 === 1, tension)
      seconds += plan.beats * plan.beatSeconds
      notes += plan.notes.filter((n) => n.voice !== 'strings' && n.voice !== 'choir').length
      if (plan.kind === 'rest') action ? restsAction++ : restsCalm++
      for (const n of plan.notes) {
        const ok = Number.isFinite(n.midi) && n.midi >= m.SCORE.minMidi && n.midi <= m.SCORE.maxMidi && n.beat >= 0 && n.beat < plan.beats && n.length > 0 && n.velocity > 0 && n.velocity <= 1 && Math.abs(n.shift) < 0.5
        if (!ok && fault.length < 4) fault.push(`${scene}/${mood}: ${JSON.stringify(n)}`)
        inside &&= ok
        if (!action && scene !== 'safari' && wild.has(n.voice)) drumsCalm++
      }
      const chord = m.parseChord(plan.chord)
      const v = m.voiceLead(chord.tones, [54, 57, 62, 66])
      clean &&= v.length === chord.tones.length && v.every((x, i) => i === 0 || x - v[i - 1] >= 2)
    }
    const key = `${mood}${tension}`
    ;(density[key] ??= {})[scene] = notes / seconds
  }
  check('todas las notas dentro del registro y del compás', inside, fault.join('; '))
  check('los acordes nunca juntan semitonos', clean)
  check('la calma respira (hay silencios) y la acción no se detiene', restsCalm > 0 && restsAction === 0)
  check('en calma no hay tambores ni metales', drumsCalm === 0)
  const rises = m.MUSIC_SCENES.filter((s) => {
    const d = cases.map(([a, b]) => density[`${a}${b}`][s]).filter((x) => x !== undefined)
    // El Jefe alterna avisos y respiros: basta con que no afloje.
    return !d.every((x, i) => i === 0 || x > d[i - 1] * (i >= 4 ? 0.95 : 1))
  })
  check('en cada pieza, más tensión = más banda (Pomodoro < calma < paseo < apuro < Jefe)', rises.length === 0, rises.join(', '))
  {
    // La orquesta entra por capas y el Jefe se anuncia.
    const heard = (scene, mood, tension) => { const c = new m.Composer(rngOf(5), scene), set = new Set(); for (let i = 0; i < 40; i++) for (const n of c.next(mood, false, tension).notes) set.add(n.voice); return set }
    const thin = [], grow = []
    for (const s of mine) {
      const [lo, mid, hi] = [heard(s, 'field', 0.1), heard(s, 'field', 0.45), heard(s, 'field', 0.75)]
      if (['snare', 'drum', 'horn'].filter((v) => lo.has(v) && v !== m.driveOf(s).lead[0]).length > 1) thin.push(s)
      if (!(lo.size < mid.size && mid.size < hi.size)) grow.push(`${s} ${lo.size}/${mid.size}/${hi.size}`)
    }
    check('con el camino despejado toca poca gente', thin.length === 0, thin.join(', '))
    check('cada oleada suma instrumentos', grow.length === 0, grow.join(', '))
    const c = new m.Composer(rngOf(9), 'ember')
    for (let i = 0; i < 9; i++) c.next('field', false, 0.6)
    const alarm = c.next('boss', false, 0.86)
    check('el Jefe entra con su aviso en el compás siguiente', alarm.kind === 'alarm' && alarm.notes.some((n) => n.voice === 'cymbal'))
    const chords = []
    for (let i = 0; i < 34; i++) chords.push(c.next('boss', false, 0.86).chord)
    const boss = m.driveOf('ember').e.chords.split(' ')
    check('su tema suena entero tras el aviso', boss.every((x, i) => chords[1 + i] === x))
    check('de vuelta al camino, vuelve la aventura', c.next('field', false, 0.2).kind === 'intro')
  }

  const ms = new m.MusicSystem(rngOf(1))
  const at = (o, now = 0) => ms.moodFor({ park: false, boss: false, peaceful: false, focus: false, ...o }, now)
  check('estado de ánimo según lo que pasa', at({}) === 'field' && at({ park: true }) === 'calm' && at({ boss: true }) === 'boss' && at({ boss: true, focus: true }) === 'focus' && at({ boss: true, peaceful: true }) === 'calm')
  at({}); at({ boss: true }, 10)
  check('la música del Jefe no se eterniza', at({ boss: true }, 100) === 'boss' && at({ boss: true }, 10 + m.MUSIC.bossSeconds + 1) === 'field')
  ms.applyPrefs({ ...ms.prefs, musicDynamic: false })
  check('se puede dejar siempre serena', at({ boss: true }) === 'calm')

  {
    // Tensión: crece con cada oleada, el Jefe manda y el alivio llega despacio.
    const pulse = (o = {}) => ({ stage: 1, waves: 6, fighting: true, elite: false, event: false, squadHp: 1, combat: false, boss: false, bossHp: 1, unleashed: false, destination: false, ...o })
    const climb = [1, 2, 3, 4, 5].map((stage) => m.tensionOf(pulse({ stage })))
    check('en el campo la tensión sube estación a estación, sin sonar a pelea', climb.every((x, i) => i === 0 || x > climb[i - 1]) && climb[0] <= 0.25 && climb[4] >= m.SCORE.steady && climb[4] < m.SCORE.tense, climb.map((x) => x.toFixed(2)).join(' '))
    check('Élites, eventos y heridas aprietan; caminar afloja', m.tensionOf(pulse({ elite: true })) > climb[0] && m.tensionOf(pulse({ event: true })) > climb[0] && m.tensionOf(pulse({ squadHp: 0.2 })) > climb[0] && m.tensionOf(pulse({ fighting: false })) < climb[0])
    const apex = (o = {}) => m.tensionOf(pulse({ stage: 6, boss: true, ...o }))
    check('el Hito Apex aprieta más que cualquier estación tranquila y al final suena tenso', apex() > climb[4] && apex({ bossHp: 0.3 }) > apex() && apex({ bossHp: 0.3 }) >= m.SCORE.tense)
    // La única pelea de verdad es la contención (fuga en el Parque o Arena): lo más tenso del juego, y su último aliento, el máximo.
    const worst = Math.max(m.tensionOf(pulse({ stage: 5, elite: true, event: true, squadHp: 0.1 })), apex({ bossHp: 0.1, unleashed: true, elite: true, event: true, squadHp: 0.1 }))
    check('la contención es lo más tenso y su último aliento, el máximo', apex({ combat: true }) > worst && apex({ combat: true, bossHp: 0.3 }) === 1 && apex({ combat: true, unleashed: true }) === 1, `${worst.toFixed(2)} ${apex({ combat: true }).toFixed(2)}`)
    check('al explorar el destino, calma', m.tensionOf(pulse({ stage: 6, boss: true, destination: true })) < 0.1)
    const mt = new m.MusicSystem(rngOf(1))
    let t = 0
    const run = (o, seconds) => { for (let i = 0; i < seconds * 5; i++) mt.feel(pulse(o), (t += 0.2)); return mt.tension }
    run({}, 30)
    const up = run({ stage: 6, boss: true, combat: true }, 3), down = run({ destination: true }, 3)
    check('sube en segundos y se relaja poco a poco', up > 0.75 && down > 0.5 && run({ destination: true }, 40) < 0.1, `${up.toFixed(2)} ${down.toFixed(2)}`)
    // El paseo del Parque no cambia de canción al pasar de largo.
    const mk = new m.MusicSystem(rngOf(1))
    mk.settle('park', 'fern_valley', 0)
    check('la pieza del Oceanario espera a que la cámara se quede', mk.settle('oceanarium', 'fern_valley', 1) === 'sanctuary' && mk.settle('oceanarium', 'fern_valley', 3) === 'sanctuary' && mk.settle('oceanarium', 'fern_valley', 1 + m.MUSIC.settleSeconds) === 'oceanarium' && mk.settle(null, 'coral_lagoon', 7) === 'lagoon')
  }

  // Instrumentos: afinados, sin chasquidos, sin saturar y sin ruido.
  const wrong = []
  for (const [voice, spec] of Object.entries(m.INSTRUMENTS)) for (const zone of [spec.zones[0], spec.zones.at(-1)]) {
    const s = m.bakeSample(voice, zone)
    const x = s.channels[0]
    let peak = 0
    for (const v of x) peak = Number.isFinite(v) ? Math.max(peak, Math.abs(v)) : Infinity
    if (peak > 1 || peak < 0.05) wrong.push(`${voice} ${zone} pico ${peak}`)
    if (!s.loop && Math.abs(x[0]) + Math.abs(x.at(-1)) > 0.002) wrong.push(`${voice} ${zone} chasquea`)
    if (s.loop && Math.abs(x[0] - x.at(-1)) > 0.05) wrong.push(`${voice} ${zone} se nota el bucle`)
    if (m.UNPITCHED.has(voice)) continue
    const n = 32768, p = power(x, n, 1600), hz = m.BAKE_RATE / n, f0 = m.midiToFreq(zone)
    let k = Math.round((f0 * 0.965) / hz)
    for (let i = k; i <= (f0 * 1.035) / hz; i++) if (p[i] > p[k]) k = i
    if (!s.loop) {
      const [a, b, c] = [Math.log(p[k - 1]), Math.log(p[k]), Math.log(p[k + 1])]
      const cents = 1200 * Math.log2(((k + (a - c) / (2 * (a - 2 * b + c))) * hz) / f0)
      if (Math.abs(cents) > 9) wrong.push(`${voice} ${zone} desafina ${cents.toFixed(0)} cents`)
    }
    let log = 0, sum = 0
    for (let i = 8; i < p.length; i++) { log += Math.log(p[i] + 1e-12); sum += p[i] }
    if (Math.exp(log / (p.length - 8)) / (sum / (p.length - 8)) > 0.02) wrong.push(`${voice} ${zone} suena a ruido`)
  }
  check('instrumentos afinados, limpios y sin ruido', wrong.length === 0, wrong.join('; '))

  // Naturaleza: suave, sin siseo y siempre por debajo de la música.
  const bedRms = {}, hiss = []
  for (const bed of m.BEDS) {
    const x = m.bakeBed(bed)
    bedRms[bed] = rmsOf(x)
    if (Math.abs(x[0] - x.at(-1)) > 0.05) hiss.push(`${bed}: se nota el bucle`)
    if (bed === 'crickets') continue
    const p = power(x, 131072), top = Math.round(3000 / (m.NATURE_RATE / 131072))
    let high = 0, all = 0
    p.forEach((v, i) => { all += v; if (i > top) high += v })
    if (high / all > 0.35) hiss.push(`${bed}: ${(100 * high / all).toFixed(0)} % de agudos`)
  }
  for (const call of m.CALLS) for (let v = 0; v < m.VARIANTS; v++) {
    const x = m.bakeCall(call, v)
    if (!x.every(Number.isFinite) || Math.abs(x.at(-1)) > 0.02 || Math.abs(x[0]) > 0.02) hiss.push(`${call} ${v}: corte brusco`)
  }
  check('naturaleza sin siseo ni cortes', hiss.length === 0, hiss.join('; '))
  const odd = []
  const families = ['theropod', 'raptor', 'hadrosaur', 'sauropod', 'ceratopsian', 'thyreophoran', 'pterosaur', 'marine', 'crocodilian', 'glider', 'synapsid', 'fish']
  for (const [name, x] of [...m.SOUND_NAMES.map((n) => [n, m.bakeEffect(n)]), ...families.map((f) => [f, m.bakeVoice(f, 0)])]) {
    let peak = 0
    for (const v of x) peak = Number.isFinite(v) ? Math.max(peak, Math.abs(v)) : Infinity
    if (peak > 0.6 || peak < 0.05) odd.push(`${name} pico ${peak.toFixed(2)}`)
    if (Math.abs(x[0]) + Math.abs(x.at(-1)) > 0.004) odd.push(`${name} chasquea`)
    const p = power(x, 65536)
    let high = 0, all = 0
    p.forEach((v, i) => { all += v; if (i * (m.FX_RATE / 65536) > 4500) high += v })
    if (high / all > 0.25) odd.push(`${name} ${(100 * high / all).toFixed(0)} % de siseo`)
  }
  check('efectos y voces de dinosaurio sin siseo, chasquidos ni sobresaltos', odd.length === 0, odd.join('; '))
  let loudest = ['', 0]
  for (const place of ['park', ...Object.keys(m.BIOMES)]) for (const w of Object.keys(m.WEATHERS ?? { clear: 1, rain: 1, storm: 1, fog: 1, ash: 1, aurora: 1, sandstorm: 1, spores: 1, mineral: 1, eclipse: 1 })) for (const night of [false, true]) {
    const beds = m.bedsFor(place, w, night)
    const level = Math.sqrt(Object.entries(beds).reduce((a, [b, g]) => a + (g * bedRms[b]) ** 2, 0)) * Math.SQRT2 * m.AMBIENT_LEVEL * m.DEFAULT_SETTINGS.ambientVolume
    if (level > loudest[1]) loudest = [`${place} ${w}`, level]
  }
  const db = 20 * Math.log10(loudest[1])
  check('el paisaje más fuerte queda bajo la música', db < -33, `${loudest[0]} ${db.toFixed(1)} dB`)
}

// ---------------------------------------------------------------- escala
if (section('Escala de vehículos e instrumentos')) for (const [name, p] of Object.entries(m.FIELD_PROPS)) {
  const off = Math.max(Math.abs(p.w / m.PX_PER_METRE / p.lengthM - 1), Math.abs(p.h / m.PX_PER_METRE / p.heightM - 1))
  check(`${name} a escala de una persona`, off <= 0.1, `${(off * 100).toFixed(0)} % de desvío`)
}

// ---------------------------------------------------------------- combate táctico avanzado (Lista 4, Fase 1)
if (section('Combate táctico: afinidades, estados, eventos, dúo, fiebre, domo y registro')) {
  const { PULSE_KINDS, DINO_FAMILIES, FAMILY_AFFINITY, SPECIES } = m
  const count = (i) => PULSE_KINDS.map((p) => DINO_FAMILIES.filter((f) => FAMILY_AFFINITY[f][i] === p).length).join()
  check('cada pulso vence a 3 familias y pierde ante 3', count(0) === '3,3,3,3' && count(1) === '3,3,3,3', `${count(0)} / ${count(1)}`)
  check('ninguna familia resiste su propia debilidad', DINO_FAMILIES.every((f) => FAMILY_AFFINITY[f][0] !== FAMILY_AFFINITY[f][1]))
  check('+20 % / -15 %', m.affinityMult(1) === 1.2 && m.affinityMult(-1) === 0.85 && m.affinityMult(0) === 1)
  check('todas las especies tienen familia', m.SPECIES_IDS.every((id) => m.vulnerableTo(id) && m.resistantTo(id)))
  const emitted = new Set(m.SPECIALIST_IDS.flatMap((id) => m.STANCES.map((s) => m.pulseOf(id, s))))
  check('el escuadrón puede emitir los 4 pulsos', emitted.size === 4)

  // Estados.
  const st = new m.StatusSet()
  check('Sedación Profunda a la 3.ª carga', !st.dose() && !st.dose() && st.dose() && st.deep === m.STATUS.deepSeconds)
  check('no se encadena (espera)', !st.dose() && !st.dose() && !st.dose())
  st.reset()
  st.apply('static', 3)
  st.hurt(100)
  st.apply('static', 3)
  let burst = 0
  for (let i = 0; i < 40; i++) burst += st.tick(0.1)
  check('la Sobrecarga estalla una vez con el 20 %', Math.abs(burst - 20) < 1e-9 && st.static === 0, String(burst))

  /** Expedición preparada en un nivel y oleada, con el escuadrón tan fuerte como haga falta. */
  const rig = (seed, { biome = 'fern_valley', level = 5, stage = 2, atk = 1, hp = 1 } = {}) => {
    const w = newWorld(seed)
    w.skipOnboarding()
    w.setMode('expedition')
    const x = w.expedition
    x.state.biome = biome
    x.state.level[biome] = level
    x.restart(stage)
    x.windows = true
    w.update(0.03)
    for (const id of m.SPECIALIST_IDS) x.squad.stats.atk[id] *= atk
    x.squad.stats.maxHp *= hp
    x.squad.hp = x.squad.stats.maxHp
    return { w, x }
  }
  /** Avanza la expedición a pasos de 0,05 s y junta los avisos. */
  const run = (x, seconds, stop = () => false) => {
    const seen = []
    for (let t = 0; t < seconds; t += 0.05) {
      for (const o of x.update(0.05, POWERS)) seen.push({ ...o })
      if (stop(seen)) break
    }
    return seen
  }
  const POWERS = newWorld(1).powers
  const only = (seen, type) => seen.filter((o) => o.type === type)

  // Afinidad real en el daño: mismo dinosaurio y pulso contrario.
  {
    const { x } = rig(3)
    const seen = run(x, 60)
    const eff = new Set(only(seen, 'hit').filter((o) => !o.onSquad).map((o) => o.effect))
    check('los golpes señalan su eficacia', eff.has(1) && (eff.has(-1) || eff.has(0)), [...eff].join())
  }

  // Eventos de oleada: los 4 aparecen, cada 3-5 oleadas, y no rompen el avance.
  {
    const kinds = new Set()
    const gaps = []
    let calves = 0
    let waves = 0
    for (let seed = 1; seed <= 10; seed++) {
      const { x } = rig(seed, { atk: 400, hp: 1e6, level: 3 })
      const fill = x.fillQueue.bind(x)
      let since = -1
      x.fillQueue = () => {
        fill()
        if (x.isBossWave) return
        if (x.state.stage >= 2) waves++
        if (x.calf.state === 'waiting') calves++
        if (since >= 0) since++
        if (x.waveEvent === null) return
        kinds.add(x.waveEvent)
        if (since > 0) gaps.push(since)
        since = 0
      }
      run(x, 700)
    }
    check('aparecen los 4 eventos de oleada', kinds.size === 4, [...kinds].join())
    // Tocan cada 3-5 estaciones; si cae en una excavación o un rescate, la manada espera al siguiente safari.
    const mid = gaps.filter((g) => g >= 3 && g <= 8).length / gaps.length
    check('un evento cada 3-5 estaciones, o en el siguiente safari', mid === 1 && gaps.reduce((a, g) => a + g, 0) / gaps.length < 5.5, `${(mid * 100).toFixed(0)} % de ${gaps.length}`)
    check('cría perdida cerca del 8 % de las oleadas', calves / waves > 0.03 && calves / waves < 0.1, `${calves}/${waves}`)
  }
  {
    const { x } = rig(5)
    x.restart(3)
    x.fillQueue()
    const small = x.pickSpecies('herbivore', true)
    check('Estampida: 4 herbívoros pequeños', x.setWaveEvent('stampede', small) && x.queueLen === 4 && SPECIES[small].diet === 'herbivore' && SPECIES[small].size === 'small')
    x.hasEvent = true
    x.prepare(x.event)
    const rush = x.approachTime
    check('Estampida: entra más rápido y con +30 % de fondos', x.event.bounty === m.WAVE_EVENTS.stampede.funds && rush < m.WAVE_VIEW.entrySeconds)
    x.fillQueue()
    x.setWaveEvent('ambush', x.pickSpecies('flyer', false))
    x.prepare(x.event)
    check('Emboscada: volador en picado', x.event.ambush && x.diveHeight > 60 && SPECIES[x.event.species].diet === 'flyer')
    // El equipo llega andando a la estación siguiente antes de que el volador se lance.
    run(x, 20, () => x.event.charge >= 0)
    const got = x.impulse()
    check('Emboscada: el picado se puede bloquear', got === 'parry' && x.event.status.stun > 0 && !x.event.ambush, String(got))
    x.fillQueue()
    x.setWaveEvent('guard', null)
    x.prepare(x.event)
    const turns = new Set()
    x.squad.stats.maxHp = x.squad.hp = 1e9
    for (const id of m.SPECIALIST_IDS) x.squad.stats.atk[id] = 0.01
    for (let t = 0; t < 14; t += 0.05) {
      x.update(0.05, POWERS)
      if (x.event.active) turns.add(x.guardFront)
    }
    check('Manada Protectora: dos iguales que se turnan', x.queueLen === 2 && x.queue[0] === x.queue[1] && turns.size === 2)
    check('la Laguna no recibe estampidas ni emboscadas', (() => {
      const { x: l } = rig(8, { biome: 'coral_lagoon' })
      for (let i = 0; i < 60; i++) {
        l.fillQueue()
        l.startWaveEvent()
        if (l.waveEvent !== 'guard' && l.waveEvent !== 'meteors') return false
      }
      return true
    })())
  }

  // Cría: clic, sometimiento a tiempo y plazo agotado.
  for (const mode of ['clic', 'adulto', 'tarde']) {
    const { x } = rig(11, { atk: mode === 'adulto' ? 500 : 0.001, hp: 1e6 })
    x.restart(3)
    x.fillQueue()
    x.waveEvent = null
    x.prepare(x.event)
    x.hasEvent = true
    x.placeCalf()
    let seen
    if (mode === 'clic') {
      run(x, 4)
      seen = [...x.saveCalf()].map((o) => ({ ...o }))
      check('la cría solo se salva una vez', x.saveCalf().length === 0)
    } else seen = run(x, 30, (s) => s.some((o) => o.type === 'calf'))
    check(`cría perdida (${mode})`, only(seen, 'calf')[0]?.saved === (mode !== 'tarde'), JSON.stringify(only(seen, 'calf')))
  }

  // Dúo de Caza.
  check('Dúo en los niveles 10, 13, 16…', [10, 13, 16, 19].every(m.isDuoLevel) && ![1, 9, 11, 12, 14].some(m.isDuoLevel))
  for (const level of [10, 13]) {
    const { x } = rig(21, { level, stage: 6, atk: 60, hp: 1e6 })
    const two = x.duo && x.queueLen === 2 && (level === 13) === (x.queue[0] === x.queue[1])
    x.state.autoAdvance = false
    const seen = run(x, 200, (s) => s.some((o) => o.type === 'complete'))
    const falls = only(seen, 'defeated')
    const { x: solo } = rig(21, { level: level + 1, stage: 6, atk: 60, hp: 1e6 })
    const one = only(run(solo, 200, (s) => s.some((o) => o.type === 'complete')), 'defeated')
    check(`Dúo Nv. ${level}: dos Jefes y una sola victoria`, two && falls.length === 2 && falls[0].duo === 1 && falls[1].duo === 2 && only(seen, 'complete').length === 1, JSON.stringify(falls.map((f) => f.duo)))
    check(`Dúo Nv. ${level}: +50 % de ADN`, one.length === 1 && (falls[0].dna / m.COMBAT.dnaBase + falls[1].dna / m.COMBAT.dnaBase) > 4)
  }
  {
    // La biomasa del segundo Jefe conserva las heridas de la salpicadura.
    const { x } = rig(22, { level: 10, stage: 6, atk: 0.001, hp: 1e6 })
    run(x, 3)
    x.splash(x.hpAt(1) * 0.2)
    check('el segundo Jefe recibe salpicadura', Math.abs(x.waitingHp(1) - 0.8) < 0.02, String(x.waitingHp(1)))
  }

  // Fiebre de Ámbar.
  {
    let opened = 0
    let won = 0
    let clean = true
    for (let seed = 1; seed <= 60; seed++) {
      const { x } = rig(seed, { stage: 6, atk: 80, hp: 1e6 })
      x.state.momentum = m.TACTICS.momentumMax
      const seen = run(x, 60, (s) => s.some((o) => o.type === 'complete'))
      if (!x.feverPending) continue
      opened++
      const stage = x.state.stage
      const hp = x.squad.hp
      const f = run(x, 25, (s) => s.some((o) => o.type === 'feverEnd'))
      const end = only(f, 'feverEnd')[0]
      if (end?.won) won++
      clean &&= end !== undefined && x.state.stage === stage && x.squad.hp >= hp && only(f, 'hit').every((o) => !o.onSquad) && only(f, 'feverDrop').length > 0 && only(seen, 'complete').length === 1
      run(x, 3)
      clean &&= !x.event.fever
    }
    check('Fiebre de Ámbar en torno al 25 %', opened >= 7 && opened <= 24, `${opened}/60`)
    check('la Fiebre es pacífica, suelta botín y no toca la oleada', clean)
    check('el portador se puede someter', won > 0, `${won}/${opened}`)
    const { x } = rig(4, { stage: 6, atk: 80, hp: 1e6 })
    x.state.momentum = 3
    run(x, 60, (s) => s.some((o) => o.type === 'complete'))
    check('sin Ímpetu máximo no hay Fiebre', !x.feverPending)
    x.state.amberShards = m.FEVER.shardsPerEgg - 1
    x.feverPending = true
    x.hasEvent = false
    const f = run(x, 30, (s) => s.some((o) => o.type === 'feverEnd'))
    check('12 esquirlas dan un Huevo de Ámbar', only(f, 'feverEnd')[0]?.egg !== null && x.state.amberShards < m.FEVER.shardsPerEgg)
  }

  // Domo de Emergencia.
  {
    const { x } = rig(31, { level: 5, stage: 6, atk: 0.001 })
    run(x, 20, () => x.event.active)
    x.squad.hp = x.squad.stats.maxHp * 0.26
    x.event.atk = x.squad.stats.maxHp * 5
    const seen = run(x, 8, (s) => s.some((o) => o.type === 'dome'))
    check('el Domo frena el golpe letal', only(seen, 'dome').length === 1 && x.squad.hp >= 1 && Math.abs(x.squad.shield / x.squad.stats.maxHp - 0.25) < 0.01 && x.state.domeUsed)
    const again = run(x, 20, (s) => s.some((o) => o.type === 'squadDown'))
    check('el Domo solo actúa una vez por expedición', only(again, 'dome').length === 0 && only(again, 'squadDown').length === 1)
    const r = x.state.report
    check('caer ante el Jefe deja registro', r !== null && !r.won && r.downs === 1 && r.mitigated > 0, JSON.stringify(r))
  }

  // Objetivo prioritario.
  {
    let ok = false
    for (let seed = 1; seed < 40 && !ok; seed++) {
      const { x } = rig(seed, { stage: 4, atk: 0.001, hp: 1e6 })
      if (x.waitingCount < 2) continue
      run(x, 4)
      ok = x.toggleLock(2) && x.isLocked(2) && !x.isLocked(1)
      x.splash(x.hpAt(2) * 0.3)
      ok &&= x.waitingHp(2) < 0.72 && x.waitingHp(1) === 1
      ok &&= !x.toggleLock(2) && x.toggleLock(2)
      const base = x.event
      x.state.eventsDone = 2
      x.prepare(base)
      ok &&= base.hp < base.maxHp && base.status.slow > 0 && !x.isLocked(1)
      if (!ok) break
    }
    check('objetivo prioritario: recibe la salpicadura y llega debilitado', ok)
  }

  // Registro táctico y su lectura.
  {
    const { w, x } = rig(41, { stage: 6, atk: 60, hp: 1e6 })
    let guard = 0
    while (x.state.report === null && guard++ < 4000) {
      x.squad.hp = x.squad.stats.maxHp
      if (x.event.active) x.event.hp = Math.min(x.event.hp, 1)
      w.update(0.05)
    }
    const r = x.state.report
    check('completar deja registro con consejo', r !== null && r.won && r.share > 0 && r.share <= 100 && r.tip !== null, JSON.stringify(r))
    w.setStance('vet', 'tactical')
    const g = parseSaveText(saveText(w))
    check('modos y registro sobreviven al guardado', g.expedition.stances.vet === 'tactical' && g.expedition.stances.tracker === 'standard' && JSON.stringify(g.expedition.report) === JSON.stringify(r))
    const junk = JSON.parse(saveText(w))
    for (const bad of [null, 7, 'x', [], { tracker: 9 }, { biome: 'fern_valley', pulse: 'laser' }]) {
      junk.expedition.stances = bad
      junk.expedition.report = bad
      junk.expedition.amberShards = bad
      junk.expedition.domeUsed = bad
      const p = parseSaveText(JSON.stringify(junk))
      if (p === null || p.expedition.report !== null || p.expedition.stances.tracker !== 'standard' || p.expedition.amberShards !== (bad === 7 ? 7 : 0) || p.expedition.domeUsed) {
        check(`campos tácticos dañados (${JSON.stringify(bad)})`, false)
      }
    }
    delete junk.expedition.stances
    delete junk.expedition.report
    check('una partida anterior carga con el modo estándar', parseSaveText(JSON.stringify(junk))?.expedition.stances.ranger === 'standard')
  }
}

// ---------------------------------------------------------------- Lista 4, Fase 2
if (section('Sexto especialista, reliquias, mascota, dron, vehículo, maestría e insumos')) {
  const { SPECIALIST_IDS, RELIC_IDS, RELICS, PETS, PET_IDS, VEHICLES, TURRET, SPECIALIST } = m
  const near = (a, b, tol = 1e-6) => Math.abs(a - b) <= tol * Math.max(1, Math.abs(b))
  const expedition = (seed, level = 5, stage = 2) => {
    const w = newWorld(seed)
    w.skipOnboarding()
    w.setMode('expedition')
    const x = w.expedition
    x.state.biome = 'fern_valley'
    x.state.level.fern_valley = level
    x.restart(stage)
    x.windows = true
    w.update(0.03)
    return { w, x }
  }
  /** Avanza el mundo hasta tener un dinosaurio delante al que no se puede someter todavía. */
  const engage = (w, x) => {
    for (let i = 0; i < 4000 && !(x.hasEvent && x.event.kind === 'encounter' && x.event.active); i++) w.update(0.05)
    x.event.maxHp = 1e9
    x.event.hp = 1e9
    x.squad.stats.maxHp = 1e9
    x.squad.hp = 1e9
    return x.hasEvent && x.event.active
  }

  // 11: seis especialistas y migración al 60 % del nivel medio.
  {
    check('seis especialistas con la Bio-Ingeniera al final', SPECIALIST_IDS.length === 6 && SPECIALIST_IDS[5] === 'engineer' && m.SPECIALIST_COLOR.engineer === '#34d399')
    const w = newWorld(5)
    for (const id of SPECIALIST_IDS) w.team.member(id).level = 30
    const old = JSON.parse(saveText(w))
    delete old.team.members.engineer
    delete old.crew
    const g = parseSaveText(JSON.stringify(old))
    check('partida de cinco: se une al 60 % del nivel medio', g !== null && g.team.members.engineer.level === 18 && g.team.members.tracker.level === 30, String(g?.team.members.engineer?.level))
    check('partida sin preparativos: valores iniciales', g !== null && g.crew.vehicle === 0 && g.crew.relics.length === 0 && g.crew.drone === 'scan' && g.crew.pet === null)
  }

  // 12: torreta y pasivas.
  {
    const { w, x } = expedition(11)
    engage(w, x)
    const hp0 = x.event.hp
    w.team.member('engineer').energy = 100
    check('la habilidad despliega la torreta', w.useAbility('engineer') && x.squad.turret === TURRET.seconds)
    let pulses = 0
    let overcharged = false
    for (let i = 0; i < 400; i++) {
      const before = x.squad.turretT
      w.update(0.05)
      x.squad.hp = x.squad.stats.maxHp
      if (x.squad.turretT > before) pulses++
      if (x.event.status.static > 0) overcharged = true
      if (i === 100) check('la torreta sigue a los 5 s', x.squad.turret > 0)
    }
    const expected = TURRET.seconds / TURRET.every
    check('dispara a su cadencia, sobrecarga y se pliega', pulses >= expected - 3 && pulses <= expected + 1 && overcharged && x.squad.turret === 0 && x.event.hp < hp0, `${pulses} pulsos`)
    check('cercas un 15 % más baratas', w.fenceCost(1) === Math.ceil(m.fenceUpgradeCost(1) * 0.85))
    check('suministros +10 %', near(w.park.supplyMult, 1.1))
  }

  // 13: sinergias y maniobras.
  {
    check('maniobras propias', m.comboOf('engineer', 'ranger') === 'smart_mesh' && m.comboOf('paleontologist', 'engineer') === 'laser_scan')
    const w = newWorld(3)
    const before = w.fossilBonus
    for (const id of ['engineer', 'paleontologist']) w.team.member(id).level = 40
    check('Escáner Láser: +10 % de fósiles', near(w.fossilBonus - before, before > 0 ? 0 : 0.1) || near(w.fossilBonus, 0.1), `${before} → ${w.fossilBonus}`)
  }

  // 14: reliquias.
  {
    const w = newWorld(3)
    check('12 reliquias y ninguna de entrada', RELIC_IDS.length === 12 && w.crew.relics.length === 0)
    check('no se equipa lo que no se tiene', !w.toggleRelic('amber_compass') && w.crew.slots.every((s) => s === null))
    const stats = { ...w.stats }
    for (const id of RELIC_IDS) stats[RELICS[id].stat] = Math.max(stats[RELICS[id].stat], RELICS[id].need)
    let n = 0
    while (m.unlockRelic(w.crew, stats) !== null) n++
    check('los hitos las desbloquean una a una', n === 12 && w.crew.relics.length === 12)
    const funds = w.funds
    for (const id of RELIC_IDS.slice(0, 4)) w.toggleRelic(id)
    check('tres ranuras: la cuarta releva a la más antigua y no cuesta', w.crew.slots.join() === RELIC_IDS.slice(1, 4).join() && w.funds === funds, w.crew.slots.join())
    for (const id of [...w.crew.slots]) if (id) w.toggleRelic(id)
    w.toggleRelic('obsidian_amulet')
    check('el efecto llega al equipo', near(w.crewFx.atk, 0.14) && near(w.crewFx.def, -0.1), JSON.stringify(w.crewFx))
    const g = parseSaveText(saveText(w))
    check('las reliquias sobreviven al guardado', g.crew.relics.length === 12 && g.crew.slots.includes('obsidian_amulet'))
  }

  // 15: mascota.
  {
    const { w, x } = expedition(9)
    check('sin rescate no hay cría', PET_IDS.every((id) => !w.petAvailable(id)) && !w.setPet('archelon'))
    for (const id of PET_IDS) w.album.state.entries[id].rescued = 1
    check('elegible tras el rescate', w.setPet('compsognathus') && near(w.crewFx.funds, 0.08))
    w.setPet('archelon')
    const dry = w.crewFx.dna
    x.state.biome = 'coral_lagoon'
    w.setPet('archelon')
    check('Archelon solo rinde en el agua', dry === 0 && near(w.crewFx.dna, 0.1), `${dry} / ${w.crewFx.dna}`)
  }

  // 16: módulos del dron.
  {
    const count = (mode) => {
      const { w, x } = expedition(21)
      engage(w, x)
      x.drone = mode
      const seen = []
      for (let i = 0; i < 640; i++) {
        x.squad.hp = x.squad.stats.maxHp / 2
        for (const o of x.update(0.05, w.powers)) if (o.type === 'drone') seen.push(o.mode)
      }
      return seen
    }
    const photo = count('photo')
    const medic = count('medic')
    check('dron: foto cada 14 s y cura cada 15 s', photo.length === 2 && photo.every((k) => k === 'photo') && medic.length === 2 && medic.every((k) => k === 'medic') && count('scan').length === 0 && count(null).length === 0, `${photo} / ${medic}`)
  }

  // 17: vehículo y raciones.
  {
    const w = newWorld(3)
    const cap0 = w.rationCap
    w.resources.wood = 0
    w.resources.stone = 0
    check('sin material no hay mejora', w.upgradeVehicle() === 'materials' && w.crew.vehicle === 0)
    w.resources.wood = 1000
    w.resources.stone = 1000
    const r = VEHICLES.upgrades.map(() => w.upgradeVehicle())
    const spent = VEHICLES.upgrades.reduce((a, u) => a + u.wood, 0)
    check('tres niveles, +20 raciones cada uno', r.every((k) => k === 'ok') && w.upgradeVehicle() === 'max' && w.rationCap === cap0 + 60 && w.resources.wood === 1000 - spent, `${r} ${w.rationCap}`)
    check('sonda de fósiles al nivel 3', near(w.crewFx.fossil, VEHICLES.probeFossil))
    w.funds = 1e9
    w.resources.rations = w.rationCap - 1
    w.buyRations()
    check('comprar respeta el tope', w.resources.rations === w.rationCap && w.buyRations() === 'max')
  }

  // 18: maestría.
  {
    check('rangos en 25, 50 y 75', [24, 25, 49, 50, 74, 75, 80].map(m.specialistRank).join() === '0,1,1,2,2,3,3')
    const member = newWorld(1).team.member('vet')
    member.level = SPECIALIST.masteryLevels[2]
    check('+5 % por rango', near(m.rankBonus(member), 1.15))
  }

  // 19: insumos rápidos.
  {
    const { w, x } = expedition(13)
    engage(w, x)
    const sq = x.squad
    sq.autoUltimate = false
    sq.energy = 10
    check('sin existencias no hay uso', !w.useQuick('battery'))
    w.supplies.battery = 2
    w.supplies.repair = 3
    check('batería: +40 % al instante', w.useQuick('battery') && near(sq.energy, 50) && w.supplies.battery === 1, String(sq.energy))
    sq.hp = sq.stats.maxHp * 0.2
    check('kit: +30 % de vida', w.useQuick('repair') && near(sq.hp, sq.stats.maxHp * 0.5) && w.supplies.repair === 2)
    sq.hp = sq.stats.maxHp
    check('no se gasta con la vida llena', !w.useQuick('repair') && w.supplies.repair === 2)
    // Automático: solo ante un Jefe y si está activado.
    x.autoQuick = { battery: false, repair: true }
    const drain = (boss) => {
      x.event.boss = boss
      sq.quickCd = 0
      const n = w.supplies.repair
      for (let i = 0; i < 20; i++) {
        sq.hp = sq.stats.maxHp * 0.3
        x.update(0.05, w.powers)
      }
      return n - w.supplies.repair
    }
    const normal = drain(false)
    const boss = drain(true)
    x.autoQuick = { battery: false, repair: false }
    check('auto-uso solo ante Jefes, con espera y si se activa', normal === 0 && boss === 1 && drain(true) === 0, `${normal} / ${boss}`)
  }

  // 20: la fila de seis cabe con mascota y vehículo a cualquier ancho.
  {
    const w = newWorld(3)
    for (const id of PET_IDS) w.album.state.entries[id].rescued = 1
    const bad = []
    for (const width of [1100, 1280, 1600, 1920, 2560]) for (const pet of [null, ...PET_IDS]) {
      w.resize(width)
      w.update(0.05)
      w.setPet(pet)
      const left = w.vehicleX - m.VEHICLE_GAP - m.FIELD_PROPS.jeep.w
      const gap = w.specialistX(4) - w.specialistX(5)
      if (width >= 1280 && left < -2) bad.push(`${width}/${pet}: vehículo en ${Math.round(left)}`)
      if (gap < m.TEAM_LAYOUT.spacingMin - 1) bad.push(`${width}/${pet}: fila a ${gap}`)
      if (pet && !(w.petX < w.specialistX(5) && w.petX > w.vehicleX - m.VEHICLE_GAP)) bad.push(`${width}/${pet}: mascota en ${w.petX}`)
    }
    check('equipo, mascota y vehículo caben sin pisarse', bad.length === 0, bad.join('; '))
  }

  // Sección dañada: nunca lanza y vuelve a valores válidos.
  {
    const w = newWorld(3)
    const junk = JSON.parse(saveText(w))
    const bads = [null, 7, 'x', [], { relics: 'a', slots: 9, pet: 'gato', drone: {}, vehicle: 'z', auto: 4 }, { relics: ['nada', 'amber_compass'], slots: ['amber_compass', 'amber_compass', 'nada'], vehicle: 99, auto: { battery: 'sí' } }]
    const ok = bads.every((bad) => {
      junk.crew = bad
      const c = parseSaveText(JSON.stringify(junk))?.crew
      return c && c.slots.length === 3 && c.vehicle >= 0 && c.vehicle <= 3 && c.pet === null && c.drone === 'scan' && typeof c.auto.battery === 'boolean' && c.slots.filter((s) => s === 'amber_compass').length <= 1
    })
    check('sección de preparativos dañada: se sanea', ok)
  }
}

// ---------------------------------------------------------------- Lista 4, Fase 3
if (section('Islas exteriores: 5 biomas, 5 destinos, climas, terrenos, noches y Travesía')) {
  const { OUTER_BIOMES, BIOME_IDS, BIOMES, SPECIES, SPECIES_IDS, DESTINATION, DESTINATION_KINDS, TERRAIN, TRAVERSE, NIGHT_FX, WEATHER_FX } = m
  const near = (a, b, tol = 1e-6) => Math.abs(a - b) <= tol * Math.max(1, Math.abs(b))
  /** Mundo con todas las islas abiertas, ya en `biome`. */
  const at = (biome, seed = 9) => {
    const w = newWorld(seed)
    w.skipOnboarding()
    w.setMode('expedition')
    w.expedition.state.completed.fern_valley = 200
    if (biome !== 'fern_valley') w.setBiome(biome)
    w.weather.kind = 'clear'
    w.weather.hold()
    w.dayNight.setOverride('day')
    w.update(0.03)
    return w
  }

  // 21–23: desbloqueo, especies y Apex.
  {
    const open = (n, extra) => {
      const s = newWorld(1).expedition.state
      s.completed.fern_valley = n
      Object.assign(s, extra)
      return OUTER_BIOMES.filter((b) => m.isBiomeUnlocked(s, b))
    }
    check('14 biomas; las exteriores se abren con 40, 48, 66, 76, 88, 115 y 145 expediciones', BIOME_IDS.length === 14 && [39, 40, 47, 48, 65, 66, 75, 76, 87, 88, 114, 115, 144, 145].map((n) => open(n).length).join() === '0,1,1,2,2,3,3,4,4,5,5,6,6,7')
    check('la Cuenca del Pérmico se abre tras una Nueva Reserva', open(0, { permianOpen: true }).join() === 'permian_basin')
    const poor = OUTER_BIOMES.filter((b) => {
      const pool = SPECIES_IDS.filter((id) => m.appearsIn(SPECIES[id], b))
      return pool.length < 6 || (!m.isSea(b) && new Set(pool.map((id) => SPECIES[id].diet)).size < 2)
    })
    check('cada isla nueva tiene fauna variada', poor.length === 0, poor.join())
    const bad = OUTER_BIOMES.filter((b) => {
      const w = at(b)
      w.expedition.restart(m.COMBAT.waves)
      for (let i = 0; i < 4000 && !(w.expedition.hasEvent && w.expedition.event.active); i++) w.update(0.05)
      return w.expedition.biome !== b || !w.expedition.event.boss
    })
    check('las cinco se juegan hasta su Jefe Apex', bad.length === 0, bad.join())
  }

  // 25: climas nuevos y eclipse.
  {
    const near3 = (k, o) => Object.entries(o).every(([f, v]) => near(WEATHER_FX[k][f], v))
    check('efectos de los climas nuevos', near3('sandstorm', { miss: 0.1, fossil: 0.25 }) && near3('spores', { heal: 0.15, energy: 0.2 }) && near3('mineral', { xp: 0.35, rare: 0.15 }) && near3('eclipse', { xp: 0.35, rare: 0.15 }))
    check('cada clima en su isla', BIOMES.ochre_dunes.weathers.includes('sandstorm') && BIOMES.primordial_canopy.weathers.includes('spores') && BIOMES.geothermal_rift.weathers.includes('spores') && BIOMES.permian_basin.weathers.includes('mineral') && BIOME_IDS.every((b) => !BIOMES[b].weathers.includes('eclipse')))
    const sys = new m.WeatherSystem(rngOf(4))
    const changed = sys.update(1e6, BIOMES.ochre_dunes.weathers, 1)
    const was = sys.kind
    sys.update(m.WEATHER.eclipseSeconds + 1, BIOMES.ochre_dunes.weathers, 0)
    check('el Eclipse es breve y deja paso al clima del lugar', changed && was === 'eclipse' && BIOMES.ochre_dunes.weathers.includes(sys.kind), `${was} → ${sys.kind}`)
  }

  // 26: terrenos.
  {
    const run = (biome, kind, prep = () => {}) => {
      const w = at(biome, 31)
      const s = w.terrain.spots[0]
      Object.assign(s, { active: true, used: false, t: 0, kind, x: 600 })
      prep(w)
      const snap = () => ({ fossils: w.contracts.state.fossils, hp: w.expedition.squad.hp, energy: w.team.member('vet').energy, funds: w.funds, stone: w.resources.stone, rations: w.resources.rations })
      const a = snap()
      w.handleTerrain(w.terrain.click(s))
      return { a, b: snap(), again: w.terrain.click(s).length, w }
    }
    const kinds = { ochre_dunes: 'bone', primordial_canopy: 'hangnest', magnolia_vale: 'blossom', permian_basin: 'thermal', mirror_salt: 'salt' }
    const once = Object.entries(kinds).filter(([b, k]) => run(b, k).again !== 0)
    check('cada terreno nuevo se recoge una sola vez', once.length === 0, once.join())
    const hot = run('permian_basin', 'thermal', (w) => {
      w.expedition.squad.hp = w.expedition.squad.stats.maxHp * 0.4
      for (const id of m.SPECIALIST_IDS) w.team.member(id).energy = 10
    })
    const cured = (hot.b.hp - hot.a.hp) / hot.w.expedition.squad.stats.maxHp
    check('Fuente Termomineral: cura desde el 25 % y +25 de energía', cured >= 0.249 && cured < 0.45 && hot.b.energy === 10 + TERRAIN.thermalEnergy, `${cured.toFixed(3)} / ${hot.b.energy}`)
    const salt = run('mirror_salt', 'salt')
    check('Cristal de Sal: fondos y piedra', salt.b.funds > salt.a.funds && salt.b.stone === salt.a.stone + TERRAIN.saltStone, `${salt.a.stone} → ${salt.b.stone}`)
  }

  // 27: destinos.
  {
    check('8 destinos; el Muelle solo existe bajo el mar', DESTINATION_KINDS.length === 8 && BIOME_IDS.every((b) => m.destinationAllowed('dock', b) === m.isSea(b)))
    const land = ['nest', 'pit', 'tower', 'geode', 'station']
    check('ningún destino de tierra bajo el agua', m.SEA_BIOMES.every((b) => land.every((k) => !m.destinationAllowed(k, b))))
    {
      // Al salir de la Laguna, ni el destino a la vista ni el que se desvanece pueden seguir siendo de agua.
      const w = at('fern_valley', 41)
      const x = w.expedition
      const wrong = []
      for (const b of BIOME_IDS) {
        if (m.isSea(b) || b === 'geothermal_rift') continue
        w.setBiome('coral_lagoon')
        x.state.destination = 'dock'
        x.destPrevKind = 'dock'
        x.destPrevA = 1
        w.setBiome(b)
        if (x.biome !== b || x.destPrevA > 0 || !m.destinationAllowed(x.state.destination, b)) wrong.push(b)
        for (let n = 0; n < 6; n++) if (!m.destinationAllowed(x.island.lairKind(n), b)) wrong.push(b)
      }
      check('el Muelle Hundido nunca aparece en tierra', wrong.length === 0, [...new Set(wrong)].join())
      const old = JSON.parse(saveText(w))
      old.expedition.destination = 'dock'
      check('partida con un destino de otra isla: se corrige', m.destinationAllowed(parseSaveText(JSON.stringify(old)).expedition.destination, x.biome))
    }
    const none = BIOME_IDS.filter((b) => DESTINATION_KINDS.filter((k) => m.destinationAllowed(k, b)).length < 3)
    check('en toda isla hay al menos tres destinos posibles', none.length === 0, none.join())
    const w = at('ochre_dunes')
    const c = w.contracts.state
    const before = { f: c.fossils, m: c.medals, a: w.lab.state.pureAmber }
    w.destinationExtra('pit')
    w.destinationExtra('tower')
    w.destinationExtra('geode')
    check('Fosa: fósiles; Torre: medallas; Geoda: Ámbar Puro', c.fossils >= before.f + DESTINATION.pitFossils && c.medals === before.m + DESTINATION.towerMedals && w.lab.state.pureAmber === before.a + DESTINATION.geodeAmber, JSON.stringify({ before, f: c.fossils, m: c.medals, a: w.lab.state.pureAmber }))
    w.weather.kind = 'fog'
    w.destinationExtra('station')
    check('Estación: pronostica el mejor clima de la isla', w.weather.kind === 'sandstorm', w.weather.kind)
  }

  // 28: niebla de guerra y campamentos.
  {
    const w = at('ochre_dunes')
    const fresh = JSON.parse(saveText(newWorld(2)))
    for (const b of OUTER_BIOMES) {
      delete fresh.atlas.camps[b]
      delete fresh.expedition.completed[b]
      delete fresh.expedition.level[b]
    }
    const g = parseSaveText(JSON.stringify(fresh))
    check('partida anterior a las islas: campamentos y niveles de serie', g !== null && OUTER_BIOMES.every((b) => g.atlas.camps[b] === 0 && g.expedition.completed[b] === 0 && g.expedition.level[b] >= 1))
    check('4 sectores por isla nueva', m.SECTORS === 4 && OUTER_BIOMES.every((b) => w.atlas.sectors(b) >= 0 && w.atlas.sectors(b) <= 4))
  }

  // 29: noches.
  {
    const night = OUTER_BIOMES.filter((b) => {
      const w = at(b)
      const day = { ...w.fx }
      const wasDay = w.nightBiome === null
      w.dayNight.setOverride('night')
      for (let i = 0; i < 40; i++) w.update(0.05)
      const fx = NIGHT_FX[b]
      return !(wasDay && w.nightBiome === b && ['xp', 'dna', 'luck', 'rare', 'heal'].every((k) => near(w.fx[k] - day[k], fx[k], 1e-3)))
    })
    check('cada isla nueva tiene su fenómeno nocturno', night.length === 0, night.join())
    check('valores pedidos: Dunas +20 % XP, Dosel +15, Pérmico +20 % suerte', NIGHT_FX.ochre_dunes.xp === 0.2 && NIGHT_FX.primordial_canopy.welfare === 15 && NIGHT_FX.primordial_canopy.dna === 0.15 && NIGHT_FX.permian_basin.luck === 0.2)
  }

  // 30: Travesía completa, abandono y guardado.
  {
    const few = newWorld(3)
    few.setMode('expedition')
    check('la Travesía pide tres islas abiertas', !few.traverseAvailable && !few.startTraverse())
    const w = at('fern_valley', 17)
    check('tres islas distintas y 18 oleadas', w.startTraverse() && new Set(w.endgame.traverse.legs).size === 3 && m.TRAVERSE_WAVES === 18 && w.expedition.biome === w.endgame.traverse.legs[0] && w.traverseWaves === 0)
    const tr = w.endgame.traverse
    const legs = [...tr.legs]
    const mid = parseSaveText(saveText(w))
    check('el viaje en curso sobrevive al guardado', mid !== null && mid.endgame.traverse.active && mid.endgame.traverse.legs.join() === legs.join())
    const visited = []
    let paid = null
    const earn = w.earn.bind(w)
    w.earn = (n) => {
      if (!tr.active && tr.runs === 1 && paid === null) paid = { n, base: tr.funds }
      return earn(n)
    }
    const span = m.COMBAT.waves
    let peak = 0
    for (let i = 0; i < 60000 && tr.active; i++) {
      const x = w.expedition
      if (visited.at(-1) !== x.biome) visited.push(x.biome)
      x.squad.hp = x.squad.stats.maxHp
      if (x.hasEvent && x.event.active) x.event.hp = Math.min(x.event.hp, 1)
      w.update(0.1)
      if (tr.active) peak = Math.max(peak, w.traverseWaves)
    }
    check('recorre las tres islas en orden y termina', !tr.active && tr.runs === 1 && visited.join() === legs.join() && peak === TRAVERSE.legs * span - 1, `${visited} | ${legs} | ${peak}`)
    check('prima del 35 % sobre todo lo ganado', paid !== null && paid.base > 0 && paid.n === Math.round(paid.base * 0.35), JSON.stringify(paid))
    const q = at('fern_valley', 23)
    q.startTraverse()
    q.setBiome(q.endgame.traverse.legs.includes('amber_canyon') && q.expedition.biome === 'amber_canyon' ? 'tar_marsh' : 'amber_canyon')
    check('cambiar de isla a mano abandona el viaje sin prima', !q.endgame.traverse.active && q.endgame.traverse.runs === 0)
    const junk = JSON.parse(saveText(q))
    const ok = [null, 7, 'x', [], { active: true, legs: 'no' }, { active: true, legs: ['nada', 'fern_valley'], leg: 9 }, { active: true, legs: ['fern_valley', 'fern_valley', 'fern_valley'], leg: -3, funds: 'mil' }].every((bad) => {
      junk.endgame.traverse = bad
      const s = parseSaveText(JSON.stringify(junk))?.endgame.traverse
      return s && s.active === false && Number.isFinite(s.funds) && s.runs === 0
    })
    check('sección de Travesía dañada: se sanea', ok)
  }
}

// ---------------------------------------------------------------- Lista 4, Fase 4
if (section('Catálogo de 108 especies: planos, biomas, Apex, fichas, semiacuáticos, esqueletos y hallazgos')) {
  const { SPECIES, SPECIES_IDS, PLAN_OF, PALEO, AMPHIBIOUS, APEX_BOSSES, BIOME_IDS, ALSO_IN, AMPHIBIAN, SKELETON_IDS, SKELETON_BONUS, UNIQUE_DEFS, NEW_FIND_IDS, ParkSystem } = m
  const native = (b) => SPECIES_IDS.filter((id) => SPECIES[id].biome === b)
  const news = SPECIES_IDS.slice(72)
  // 31–34
  check('108 especies sin repetir y las 72 primeras en su sitio', SPECIES_IDS.length === 108 && new Set(SPECIES_IDS).size === 108 && SPECIES_IDS[0] === 'triceratops' && SPECIES_IDS[71] === 'argentinosaurus' && SPECIES_IDS[72] === 'shuvuuia')
  const plans = (p) => SPECIES_IDS.filter((id) => PLAN_OF[id] === p).length
  check('los 4 planos nuevos tienen fauna', ['crocodilian', 'glider', 'synapsid', 'fish'].every((p) => plans(p) >= 2))
  check('nativas: 12 de Dunas, 12 de Dosel y 12 del Pérmico y las aguas', native('ochre_dunes').length === 12 && native('primordial_canopy').length === 12 && news.length - 24 === 12 && native('permian_basin').length >= 10, `${native('permian_basin').length}`)
  const swims = (id) => SPECIES[id].diet === 'swimmer'
  const wet = BIOME_IDS.flatMap((b) => SPECIES_IDS.filter((id) => m.livesIn(SPECIES[id], b) && swims(id) !== m.isSea(b)).map((id) => `${id}@${b}`))
  check('los nadadores solo viven en las dos islas de mar y nadie de tierra en ellas', wet.length === 0, wet.slice(0, 5).join())
  check('ningún bioma repite especie como nativa y visitante', Object.entries(ALSO_IN).every(([b, l]) => new Set(l).size === l.length && l.every((id) => SPECIES[id].biome !== b)))
  // 35
  check('cada bioma tiene al menos 3 Jefes: marinos en el mar y de tierra en el resto', BIOME_IDS.every((b) => APEX_BOSSES[b].length >= 3 && APEX_BOSSES[b].every((id) => swims(id) === m.isSea(b))))
  check('los Jefes nuevos viven en su bioma', ['ochre_dunes', 'primordial_canopy', 'permian_basin'].every((b) => APEX_BOSSES[b].every((id) => m.livesIn(SPECIES[id], b))))
  check('los Jefes de Dunas, Dosel y Pérmico son los pedidos', APEX_BOSSES.ochre_dunes.join() === 'tarbosaurus,gigantoraptor,saichania' && APEX_BOSSES.primordial_canopy.join() === 'acrocanthosaurus,concavenator,austroraptor' && APEX_BOSSES.permian_basin.join() === 'inostrancevia,dimetrodon,deinosuchus')
  // 36
  check('las 108 tienen periodo y longitud real', SPECIES_IDS.every((id) => ['devonian', 'permian', 'triassic', 'jurassic', 'cretaceous'].includes(PALEO[id][0]) && PALEO[id][1] > 0.2 && PALEO[id][1] < 40))
  check('dimetrodon es del Pérmico y archaeopteryx, un pequeño volador del Jurásico', PALEO.dimetrodon[0] === 'permian' && PALEO.archaeopteryx[0] === 'jurassic' && PALEO.archaeopteryx[1] <= 0.8)
  check('dos datos por especie', SPECIES_IDS.every((id) => SPECIES[id].fact.length > 20 && m.speciesFact2(id).length > 20 && SPECIES[id].fact !== m.speciesFact2(id)))
  // 38: recinto mixto en el Parque.
  {
    const w = newWorld(12)
    w.skipOnboarding()
    w.park.addDino('sarcosuchus', false)
    w.park.addDino('triceratops', false)
    w.setMode('park')
    // Los animales solo se mueven cerca de la vista: la cámara espera en la poza.
    w.settings = { ...w.settings, parkTour: false }
    w.update(0.05)
    w.park.lookAt('sarcosuchus')
    const seen = { shore: 0, pool: 0, dive: 0 }
    let bad = 0
    for (let i = 0; i < 24000; i++) {
      w.update(0.05)
      for (const k of w.park.walkers) {
        const s = ParkSystem.sink(k)
        if (k.species === 'triceratops') { if (s !== 0 || k.shoreX >= 0) bad++; continue }
        if (!(s >= 0 && s <= AMPHIBIAN.sink + AMPHIBIAN.dive)) bad++
        if (k.act === 'dive') seen.dive++
        if (ParkSystem.wade(k) >= 1) seen.pool++
        else if (s === 0) seen.shore++
        if (k.act === 'sleep' && s > 0) bad++
      }
    }
    check('el semiacuático pasea por la orilla, vadea y bucea; el terrestre nunca se hunde', bad === 0 && seen.shore > 500 && seen.pool > 500 && seen.dive > 100, `${JSON.stringify(seen)} · ${bad} fallos`)
    check('las semiacuáticas son de tierra firme (no van al tanque)', [...AMPHIBIOUS].every((id) => !swims(id)))
    // Safari: comparten isla de ribera y el resto no pisa la poza.
    w.park.addDino('spinosaurus', false)
    const kinds = Array.from({ length: 12 }, (_, i) => w.safari.envAt(i))
    check('el Safari tiene ribera mixta', kinds.includes('shore'), kinds.join())
    const d = { species: 'spinosaurus', station: -1, x: 0, off: 0, side: -1, dir: -1, moving: false, progress: 0, happy: 0, wade: 0, clock: 0 }
    const inPool = () => { const at = AMPHIBIAN.safariHomes[0] + m.SafariSystem.shoreShift(d); return at > m.SAFARI.zones[0][0] + AMPHIBIAN.bank && at < m.SAFARI.zones[0][0] + AMPHIBIAN.safariPool - AMPHIBIAN.bank }
    const outside = !inPool()
    const dry = m.SafariSystem.shoreSink(d)
    d.wade = 1
    check('en la ribera: seco en la roca y hundido en el centro de la poza', dry === 0 && outside && m.SafariSystem.shoreSink(d) > AMPHIBIAN.sink * 0.9 && inPool())
    // El equipo del Safari se da la vuelta antes de echar a andar.
    const who = w.safari.members.map((p) => ({ dir: p.dir, x: p.x, spin: 0 }))
    let turns = 0
    let snaps = 0
    let slides = 0
    const isle = w.safari.island
    for (let i = 0; i < 20 * 60 * 6; i++) {
      w.safari.update(0.05, 1)
      w.safari.members.forEach((p, n) => {
        const old = who[n]
        if (!p.inRover && !old.inRover) {
          if (p.dir !== old.dir) { if (p.spin > 0) turns++; else snaps++ }
          if (p.spin > 0 && old.spin > 0 && p.x !== old.x) slides++
        }
        who[n] = { dir: p.dir, x: p.x, spin: p.spin, inRover: p.inRover }
      })
    }
    check('en el Safari también se dan la vuelta antes de andar, y las islas siguen pasando', turns >= 4 && snaps === 0 && slides === 0 && w.safari.island > isle, `${turns} giros, ${snaps} de golpe, ${slides} andando, ${w.safari.island - isle} islas`)
  }
  // 39
  {
    const lab = newWorld(3).lab
    const drops = new Map()
    for (let i = 0; i < SKELETON_IDS.length * 5; i++) {
      const p = lab.dropPiece()
      if (p) drops.set(p.skeleton, (drops.get(p.skeleton) ?? 0) + 1)
    }
    check('10 esqueletos de 5 piezas; al completarlos no sale ninguna más', SKELETON_IDS.length === 10 && drops.size === 10 && [...drops.values()].every((n) => n === 5) && lab.dropPiece() === null && lab.completeCount === 10)
    check('cada esqueleto da un bono', ['funds', 'atk', 'dna', 'hatch', 'hp', 'def', 'crit'].every((k) => near4(lab.skeletonBonus(k), SKELETON_IDS.filter((id) => SKELETON_BONUS[id] === k).length * m.LAB.skeletonBonus)) && lab.skeletonBonus('def') > 0)
  }
  // 40
  {
    const fresh = NEW_FIND_IDS.map((id) => UNIQUE_DEFS.find((d) => d.id === id))
    const tiers = (t) => fresh.filter((d) => d.tier === t).length
    check('36 hallazgos: 12 nuevos (4 raros, 4 épicos, 3 legendarios y 1 mítico)', UNIQUE_DEFS.length === 36 && fresh.every(Boolean) && tiers('rare') === 4 && tiers('epic') === 4 && tiers('legendary') === 3 && tiers('mythic') === 1)
    const u = new m.UniqueSystem(m.newUniqueState(), rngOf(77))
    const wrong = []
    for (let i = 0; i < 4000; i++) {
      const d = u.roll('fossil', 1, 1e6, 'fern_valley')
      if (d && d.biomes.length && !d.biomes.includes('fern_valley')) wrong.push(d.id)
    }
    const before = u.count
    for (const b of ['ochre_dunes', 'primordial_canopy', 'permian_basin']) for (let i = 0; i < 4000; i++) for (const src of ['normal', 'elite', 'boss', 'fossil']) u.roll(src, 1, 1e6, b)
    check('los temáticos solo salen en su bioma y todos se pueden encontrar', wrong.length === 0 && u.count === 36 && before < 36, `${before} → ${u.count} · ${wrong.join()}`)
  }
  // Partida anterior a la ampliación: seis esqueletos y sin campos nuevos.
  {
    const old = JSON.parse(saveText(newWorld(5)))
    const sk = old.sanctuaryLab?.skeletons ?? old.lab?.skeletons
    if (sk) for (const id of SKELETON_IDS.slice(6)) delete sk[id]
    const s = parseSaveText(JSON.stringify(old))
    check('una partida con 6 esqueletos se abre con 10', Boolean(sk) && Boolean(s) && Object.keys((s.sanctuaryLab ?? s.lab).skeletons).length === 10)
  }
}

// ---------------------------------------------------------------- tres parques a lo largo
if (section('Los animales conservan su color al darse la vuelta')) {
  const linear = (v) => (v > 0.04045 ? ((v + 0.055) / 1.055) ** 2.4 : v / 12.92)
  const cube = (v) => (v > 0.008856 ? Math.cbrt(v) : 7.787 * v + 16 / 116)
  /** Color medio (Lab) y parte casi blanca de lo dibujado. */
  const look = ({ data }) => {
    const sum = [0, 0, 0]
    let n = 0
    let pale = 0
    for (let i = 0; i < data.length; i += 4) {
      if (data[i + 3] < 200) continue
      const [r, g, b] = [linear(data[i] / 255), linear(data[i + 1] / 255), linear(data[i + 2] / 255)]
      const y = cube(0.2126 * r + 0.7152 * g + 0.0722 * b)
      const l = 116 * y - 16
      sum[0] += l
      sum[1] += 500 * (cube((0.4124 * r + 0.3576 * g + 0.1805 * b) / 0.9505) - y)
      sum[2] += 200 * (y - cube((0.0193 * r + 0.1192 * g + 0.9505 * b) / 1.089))
      n++
      if (l > 85) pale++
    }
    return { mean: sum.map((v) => v / Math.max(1, n)), pale: pale / Math.max(1, n), n }
  }
  const white = []
  const drift = []
  const bare = []
  for (const id of m.SPECIES_IDS) for (const rare of [false, true]) {
    const [side, ...turned] = m.turnPixels(id, rare).map(look)
    turned.forEach((v, k) => {
      const name = `${id}${rare ? ' raro' : ''} a ${(k + 1) * 18}°`
      if (v.n < side.n * 0.18) bare.push(name)
      if (v.pale > side.pale + 0.12) white.push(`${name} +${Math.round((v.pale - side.pale) * 100)} %`)
      // De frente del todo manda lo que hay delante (una gola, una vela de canto): se mira hasta los 72°.
      if (k < 4 && Math.hypot(...v.mean.map((x, i) => x - side.mean[i])) > 24) drift.push(name)
    })
  }
  check('ninguna especie se pone blanca al girar', white.length === 0, white.slice(0, 6).join(', '))
  check('su color medio se mantiene en toda la vuelta', drift.length === 0, drift.slice(0, 6).join(', '))
  check('en ningún ángulo se queda sin dibujar', bare.length === 0, bare.slice(0, 6).join(', '))
}

/** Lienzo de mentira para hornear láminas sin navegador: `run` lo pone y lo quita. */
function paperCanvas() {
  // Lienzo mínimo: copiar píxeles enteros con desplazamiento es todo lo que necesitan estas láminas.
  class Pixels {
    constructor(a, w, h) {
      this.data = typeof a === 'number' ? new Uint8ClampedArray(a * w * 4) : a
      this.width = typeof a === 'number' ? a : w
      this.height = typeof a === 'number' ? w : h
    }
  }
  class Canvas {
    #w = 1
    #h = 1
    img = new Pixels(1, 1)
    at = [0, 0]
    set width(v) { this.img = new Pixels((this.#w = v), this.#h) }
    get width() { return this.#w }
    set height(v) { this.img = new Pixels(this.#w, (this.#h = v)) }
    get height() { return this.#h }
    getContext() { return this }
    save() {}
    restore() {}
    translate(x, y) { this.at = [this.at[0] + x, this.at[1] + y] }
    getImageData() { return new Pixels(new Uint8ClampedArray(this.img.data), this.#w, this.#h) }
    putImageData({ data, width, height }, x, y) { this.#paint(data, width, height, x, y, true) }
    drawImage(c, x, y) { this.#paint(c.img.data, c.width, c.height, Math.round(x + this.at[0]), Math.round(y + this.at[1]), false) }
    fillRect() {}
    #paint(d, w, h, x0, y0, raw) {
      for (let y = Math.max(0, -y0); y < Math.min(h, this.#h - y0); y++) for (let x = Math.max(0, -x0); x < Math.min(w, this.#w - x0); x++) {
        const i = (y * w + x) * 4
        const o = ((y + y0) * this.#w + x + x0) * 4
        const a = raw ? 1 : d[i + 3] / 255
        if (a === 0) continue
        for (let q = 0; q < 3; q++) this.img.data[o + q] = d[i + q] * a + this.img.data[o + q] * (1 - a)
        this.img.data[o + 3] = raw ? d[i + 3] : Math.max(this.img.data[o + 3], d[i + 3])
      }
    }
  }
  const run = (fn) => {
    const kept = [globalThis.document, globalThis.ImageData]
    globalThis.document = { createElement: () => new Canvas() }
    globalThis.ImageData = Pixels
    try {
      return fn()
    } finally {
      ;[globalThis.document, globalThis.ImageData] = kept
    }
  }
  return { Canvas, Pixels, run }
}

// ---------------------------------------------------------------- vehículos con la misma gente
if (section('En los vehículos viajan las mismas personas durante toda la vuelta')) {
  const { Canvas, Pixels } = paperCanvas()
  const kept = [globalThis.document, globalThis.ImageData]
  globalThis.document = { createElement: () => new Canvas() }
  globalThis.ImageData = Pixels
  try {
    const tiers = { gear: 4, outfit: 4, gadget: 4, palette: 0, hideHat: false }
    const who = ['tracker', 'vet', 'paleontologist']
    /** Tiñe a alguien de un color puro, sin tocar su silueta, para poder seguirle dentro del vehículo. */
    const dyed = (c, ch) => {
      const o = new Canvas()
      o.width = c.width
      o.height = c.height
      for (let i = 0; i < c.img.data.length; i += 4) if (c.img.data[i + 3] > 0) o.img.data.set([0, 1, 2].map((q) => (q === ch ? 255 : 0)).concat(255), i)
      return o
    }
    const light = new m.SceneLight()
    light.of = (c) => c
    const asked = new Set()
    // `lead`: quien lidera lleva el volante (teñido de verde, con los demás de rojo) y el conductor de siempre pasa al otro asiento.
    let lead = false
    const riders = {
      count: () => 3, art: (i, turn) => (asked.add(`${i}:${turn.toFixed(2)}`), dyed(m.seatedFigure(who[i], tiers, null, turn), lead ? 0 : i)),
      led: () => lead, driver: (_sub, turn) => dyed(m.driverArt('jeep', 0, turn), 1),
    }
    const cars = new m.FieldVehicles(light)
    /** Dónde está cada cual (px desde el centro) y cuánto se le ve, con el morro a `yaw` (0 este, 1 oeste). */
    const seen = (yaw, rear) => {
      let shot = null
      const ctx = { save() {}, restore() {}, translate() {}, scale() {}, drawImage: (c) => (shot ??= c) }
      cars.drawTurning(ctx, 0, 0, yaw, rear, 0, false, 0, false, riders)
      const at = [0, 1, 2].map(() => ({ n: 0, x: 0 }))
      const { data } = shot.img
      for (let i = 0; i < data.length; i += 4) {
        // El cristal aclara el color puro, pero no cambia cuál manda.
        const c = [data[i], data[i + 1], data[i + 2]]
        const top = c.indexOf(Math.max(...c))
        if (data[i + 3] < 200 || c[top] < 150 || c.some((v, q) => q !== top && v > c[top] * 0.45)) continue
        at[top].n++
        at[top].x += (((i / 4) % shot.width) + 0.5 - shot.width / 2) * (yaw > 0.5 ? -1 : 1)
      }
      return at.map((r) => ({ n: r.n, x: r.n > 0 ? r.x / r.n : NaN }))
    }
    // La carrocería es ocre y tiene rojos (pilotos): se descuenta lo que ya hay sin nadie dentro.
    const lost = []
    const jumps = []
    const views = [0, 0, 0]
    for (const rear of [false, true]) {
      let was = null
      for (let k = 1; k < 30; k++) {
        const now = seen(k / 30, rear)
        now.forEach((r, i) => (views[i] += r.n > 40 ? 1 : 0))
        // Quien conduce o un montante pueden tapar a alguien un momento, pero nunca a todos.
        if (now.every((r) => r.n < 100)) lost.push(`${rear ? 'de espaldas' : 'de cara'} a ${k * 6}°: ${now.map((r) => r.n)}`)
        if (was) now.forEach((r, i) => {
          if (r.n > 60 && was[i].n > 60 && Math.abs(r.x - was[i].x) > 13) jumps.push(`${who[i]} ${rear ? 'de espaldas' : 'de cara'} a ${k * 6}°: ${was[i].x.toFixed(0)} → ${r.x.toFixed(0)}`)
        })
        was = now
      }
    }
    check('en ningún ángulo se queda vacío el vehículo', lost.length === 0, lost.slice(0, 4).join(' · '))
    check('a cada cual se le ve en al menos dos tercios de la vuelta', views.every((n) => n >= 58 * (2 / 3)), String(views))
    check('nadie cambia de sitio de golpe, tampoco al cruzarse', jumps.length === 0, jumps.slice(0, 4).join(' · '))
    const [face, back] = [seen(0.5, false), seen(0.5, true)]
    check('de cara y de espaldas se sientan en el orden contrario', Math.sign(face[0].x - face[2].x) === -Math.sign(back[0].x - back[2].x), JSON.stringify([face, back]))
    check('cada cual se dibuja en doce posturas, ninguna repetida', [0, 1, 2].every((i) => [...asked].filter((a) => a.startsWith(`${i}:`)).length === 12), String(asked.size))

    // (L5·69) Quien lidera, al volante durante toda la vuelta.
    lead = true
    let held = 0
    const leaps = []
    for (const rear of [false, true]) {
      let was = null
      for (let k = 1; k < 30; k++) {
        const now = seen(k / 30, rear)[1]
        if (now.n > 40) held++
        if (was && now.n > 60 && was.n > 60 && Math.abs(now.x - was.x) > 13) leaps.push(`${rear ? 'de espaldas' : 'de cara'} a ${k * 6}°: ${was.x.toFixed(0)} → ${now.x.toFixed(0)}`)
        was = now
      }
    }
    check('quien lidera sigue al volante mientras el vehículo da la vuelta, sin saltos', held >= 58 * (2 / 3) && leaps.length === 0, `${held} ${leaps.slice(0, 4).join(' · ')}`)
    lead = false

    // Se les reconoce: su ropa y su piel conservan el color medio al girar, por delante y por detrás.
    const mean = ({ img: { data } }) => {
      const s = [0, 0, 0]
      let n = 0
      for (let i = 0; i < data.length; i += 4) if (data[i + 3] > 200) n = (s.forEach((_, q) => (s[q] += data[i + q])), n + 1)
      return s.map((v) => v / Math.max(1, n))
    }
    const far = (a, b) => Math.hypot(...a.map((v, i) => v - b[i]))
    const mixed = []
    for (const id of m.SPECIALIST_IDS) {
      const own = mean(m.seatedFigure(id, tiers, null, 0))
      for (const turn of [0.5, 1, -0.33, -0.67, -1]) if (far(mean(m.seatedFigure(id, tiers, null, turn)), own) > 48) mixed.push(`${id} ${turn}`)
    }
    for (const who of ['jeep', 'sub']) {
      const own = mean(m.driverArt(who, 0, 0))
      for (const turn of [0.5, 1, -0.33, -0.67, -1]) if (far(mean(m.driverArt(who, 0, turn)), own) > 48) mixed.push(`quien conduce (${who}) ${turn}`)
    }
    check('el equipo y quien conduce conservan sus colores en cada ángulo', mixed.length === 0, mixed.join(', '))
  } finally {
    ;[globalThis.document, globalThis.ImageData] = kept
  }
}

// ----------------------------------------------------------------
if (section('Parque a lo largo: Reserva, Gran Aviario y Oceanario, un recinto por especie y cámara viajera')) {
  const { SPECIES, SPECIES_IDS } = m
  const PASS = new Set(['entrance', 'trail', 'plaza', 'glasshouse', 'garden', 'tunnel', 'isthmus', 'nursery', 'genomics', 'heritage', 'rnd', 'end', 'wharf'])
  const world = (ids, n = 2) => {
    const w = newWorld(21)
    w.skipOnboarding()
    w.settings = { ...w.settings, parkView: 'classic', peaceful: true }
    for (const id of ids) for (let i = 0; i < n; i++) w.park.addDino(id, false)
    w.setMode('park')
    w.update(0.05)
    return w
  }
  const w = world(SPECIES_IDS, 1)
  const plots = w.park.plots()
  const homes = plots.filter((p) => p.id !== null && !PASS.has(p.kind))
  check('las 108 especies tienen su propio recinto', homes.length === SPECIES_IDS.length && new Set(homes.map((p) => p.id)).size === SPECIES_IDS.length, `${homes.length}`)
  check('los tramos van seguidos, sin huecos ni solapes', plots.every((p, i) => p.right > p.left && (i === 0 ? p.left === 0 : p.left === plots[i - 1].right)) && w.park.worldWidth === plots[plots.length - 1].right)
  check('nunca hay dos recintos pared con pared', plots.every((p, i) => i === 0 || p.id === null || PASS.has(p.kind) || PASS.has(plots[i - 1].kind)))
  const order = homes.map((p) => p.kind).filter((k, i, a) => i === 0 || a[i - 1] !== k)
  check('tres parques seguidos: Reserva, Gran Aviario y Oceanario', order.join() === 'land,aviary,lagoon', order.join())
  check('voladores en el Aviario, nadadores en el Oceanario y el resto en la Reserva', homes.every((p) => p.kind === (SPECIES[p.id].diet === 'flyer' ? 'aviary' : SPECIES[p.id].diet === 'swimmer' ? 'lagoon' : 'land')))
  const kinds = plots.map((p) => p.kind)
  check('de un parque a otro se pasa por la plaza, el invernadero y el túnel', kinds.indexOf('plaza') > kinds.lastIndexOf('land') && kinds.indexOf('glasshouse') === kinds.indexOf('aviary') - 1 && kinds.indexOf('tunnel') === kinds.indexOf('lagoon') - 1 && kinds[0] === 'entrance' && kinds.slice(-2).join() === 'end,wharf')
  const room = (p) => m.DISTRICTS[p.kind === 'land' ? 'landHalf' : 'halfW'][SPECIES[p.id].size] * 2
  check('a cada animal le sobra sitio: su recinto mide cuatro veces su largo o más', homes.every((p) => p.right - p.left >= room(p) * 4 - 8), homes.filter((p) => p.right - p.left < room(p) * 4 - 8).map((p) => `${p.id} ${p.right - p.left}/${room(p)}`).join(', '))
  const longer = (a, b) => m.plotWidth(a) > m.plotWidth(b)
  check('cuanto más largo el animal, más largo el recinto', longer('argentinosaurus', 'triceratops') && longer('triceratops', 'compsognathus') && longer('quetzalcoatlus', 'dimorphodon') && longer('mosasaurus', 'ichthyosaurus'))
  const small = world(['triceratops'])
  const before = small.park.worldWidth
  small.park.addDino('mosasaurus', false)
  check('el parque crece a lo largo con cada especie', small.park.worldWidth > before && small.park.has('lagoon') && !small.park.has('aviary'))

  // Cámara: pasea sola, se detiene, se mueve a mano y vuelve al principio.
  const mix = world(['triceratops', 'trex', 'brachiosaurus', 'pteranodon', 'quetzalcoatlus', 'dimorphodon', 'mosasaurus', 'ichthyosaurus'])
  const cam = mix.park.camera
  const run = (seconds, each) => { for (let i = 0; i < seconds * 20; i++) { mix.update(0.05); each?.() } }
  run(m.PARK_CAM.first + 4)
  check('la cámara avanza sola, muy despacio, hacia la derecha', cam.x > m.PARK_CAM.drift && cam.x <= 4 * m.PARK_CAM.drift && m.PARK_CAM.drift <= 8, cam.x.toFixed(1))
  // Se detiene con el recinto en el centro de la vista.
  const stops = []
  let still = 0
  let prev = cam.x
  run(240, () => {
    still = cam.x === prev ? still + 0.05 : 0
    prev = cam.x
    if (Math.abs(still - m.PARK_CAM.linger * 0.8) < 0.025) stops.push(cam.x)
  })
  const mids = mix.park.plots().flatMap((p) => p.stops).map((c) => c - mix.park.width / 2)
  check('y se detiene delante de cada recinto y de cada edificio', stops.length >= 1 && stops.every((x) => mids.some((c) => Math.abs(c - x) < 1)), stops.map((x) => x.toFixed(0)).join())
  mix.settings = { ...mix.settings, parkTour: false }
  run(0.05)
  const held = cam.x
  run(20)
  check('y se queda quieta al detener el paseo', cam.x === held)
  mix.park.pan(1)
  run(4)
  const step = cam.x
  mix.park.camera.push(-1)
  run(1.5)
  mix.park.camera.push(0)
  run(2)
  check('las flechas la mueven (toque y mantener)', step > held + 200 && cam.x < step - 200, `${held.toFixed(0)} → ${step.toFixed(0)} → ${cam.x.toFixed(0)}`)
  mix.park.scrub(1)
  const end = cam.x
  mix.park.scrub(-3)
  check('la barra la lleva de punta a punta sin salirse', Math.abs(end - (mix.park.worldWidth - mix.park.width)) < 1 && cam.x === 0)
  mix.park.visit('lagoon')
  run(m.PARK_CAM.maxGlide + 1)
  check('un botón la lleva al Oceanario', mix.park.inView(...Object.values(mix.park.plotOf('ichthyosaurus')).filter((v) => typeof v === 'number')) && mix.park.place === 'lagoon')
  mix.settings = { ...mix.settings, parkTour: true }
  mix.park.scrub(1)
  run(m.PARK_CAM.manualHold + m.PARK_CAM.rest)
  check('al llegar al final vuelve a la entrada', cam.x < 60, cam.x.toFixed(1))

  // Cada animal en su recinto y sin subirse encima de otro.
  mix.settings = { ...mix.settings, parkTour: false }
  let out = 0
  let packed = 0
  let samples = 0
  let leaps = 0
  for (const id of ['triceratops', 'trex', 'brachiosaurus', 'pteranodon', 'mosasaurus']) {
    mix.park.lookAt(id)
    run(6)
    run(70, () => {
      const p = mix.park.plotOf(id)
      const own = mix.park.walkers.filter((k) => k.species === id && !k.baby)
      for (const k of own) if (k.x < p.left || k.x > p.right || k.x < k.minX - 1 || k.x > k.maxX + 1) out++
      if (own.some((k) => k.act === 'leap')) { leaps++; return }
      if (id === 'pteranodon' || own.length < 2) return
      samples++
      if (Math.abs(own[0].x - own[1].x) < m.DISTRICTS.landHalf[SPECIES[id].size]) packed++
    })
  }
  // Un aviario vivo: siempre hay alguien en el aire, también de noche.
  for (const night of [false, true]) {
    let empty = 0
    let up = 0
    let all = 0
    mix.dayNight.setOverride(night ? 'night' : 'day')
    for (const id of ['pteranodon', 'quetzalcoatlus']) {
      if (mix.park.plotOf(id) === null) continue
      mix.park.lookAt(id)
      run(8)
      run(120, () => {
        const own = mix.park.walkers.filter((k) => k.species === id && !k.baby)
        const flying = own.filter((k) => k.settle < 1).length
        all += own.length
        up += flying
        if (own.length > 1 && flying === 0) empty++
      })
    }
    check(`siempre hay pterosaurios volando (${night ? 'noche' : 'día'})`, empty === 0 && up / all > 0.55, `${empty} s vacíos, ${((up / all) * 100).toFixed(0)} % en vuelo`)
  }
  check('nadie sale de su recinto', out === 0, `${out}`)
  check('los adultos no se enciman', packed / samples < 0.08, `${packed}/${samples}`)
  check('el Oceanario tiene función con saltos', leaps > 100, `${leaps}`)
}

// ---------------------------------------------------------------- Lista 4, Fase 5
if (section('El Parque crece sin mover lo que se mira')) {
  const w = newWorld(9)
  w.skipOnboarding()
  for (const id of ['stegosaurus', 'triceratops', 'ankylosaurus', 'pteranodon', 'plesiosaurus']) w.park.addDino(id, false)
  w.settings = { ...w.settings, parkTour: false }
  w.resize(900)
  w.setMode('park')
  w.update(0.05)
  let off = 0
  let moved = 0
  for (const [look, arrive] of [['triceratops', 'gallimimus'], ['ankylosaurus', 'velociraptor'], ['plesiosaurus', 'brachiosaurus'], ['pteranodon', 'parasaurolophus'], ['triceratops', 'edmontosaurus']]) {
    w.park.lookAt(look)
    for (let i = 0; i < 200; i++) w.update(0.05)
    const at = w.park.plotOf(look).left
    const seen = at - w.park.camera.x
    if (!w.park.enclosure(arrive)) w.park.addDino(arrive, false)
    w.update(0.05)
    if (w.park.plotOf(look).left !== at) moved++
    off = Math.max(off, Math.abs(w.park.plotOf(look).left - w.park.camera.x - seen))
  }
  check('una especie nueva no aparta de la vista el recinto que se mira', moved >= 3 && off < 2, `${moved} cambios, ${off} px`)
}

if (section('Escenas entre dinosaurios: topes, cobijo bajo la lluvia, comedero y vuelo en círculo')) {
  const { ETHOLOGY, ParkSystem } = m
  /** Un parque de una especie, con la cámara delante y la escena a punto. */
  const stage = (id, n, o = {}) => {
    const w = newWorld(o.seed ?? 5)
    w.skipOnboarding()
    for (let i = 0; i < n; i++) w.park.addDino(id, false)
    if (o.baby) w.park.addDino(id, false, 'normal', true)
    const e = w.park.enclosure(id)
    e.welfare = 95
    e.enrich = o.enrich ?? false
    w.settings = { ...w.settings, parkTour: false }
    w.weather.kind = o.weather ?? 'clear'
    w.weather.hold()
    w.dayNight.setOverride('day')
    w.setMode('park')
    w.update(0.05)
    w.park.lookAt(id)
    return w
  }
  /** Corre hasta `s` segundos llamando a `each` en cada paso. */
  const play = (w, s, each) => { for (let i = 0; i < s * 20; i++) { w.update(0.05); each(w.park.walkers) } }

  for (const [id, seed] of [['triceratops', 5], ['pachycephalosaurus', 5], ['pachycephalosaurus', 8], ['triceratops', 21]]) {
    const w = stage(id, 3, { seed })
    let pairs = 0
    let uneven = 0
    let hits = 0
    let last = -1
    // Pasa cada tantos minutos: se espera a ver al menos uno entero.
    for (let k = 0; k < 6 && (k === 0 || hits < ETHOLOGY.butts); k++) play(w, 400, (ws) => {
      const duel = ws.filter((k) => k.act === 'butt' && k.pose === 'roar')
      if (duel.length === 0) return
      if (duel.length !== 2 || duel[0].dir === duel[1].dir || Math.abs(duel[0].timer - duel[1].timer) > 0.01) uneven++
      pairs++
      const h = ParkSystem.buttAt(duel[0]).hit
      if (h >= 0 && last < 0) hits++
      last = h
    })
    // Si llaman o atienden a uno a mitad del tope, su pareja no sigue embistiendo sola.
    let alone = 0
    let calls = 0
    for (let k = 0; k < 4 && (k === 0 || calls < 2); k++) play(w, 400, (ws) => {
      const duel = ws.filter((k) => k.act === 'butt' && k.pose === 'roar')
      if (duel.length === 1) alone++
      if (duel.length !== 2 || duel[0].timer > 5) return
      if (calls++ % 2) w.park.pokeWalker(duel[0])
      else {
        w.park.care.want(duel[1], 'caress')
        w.park.attend(duel[1])
      }
    })
    check(`${id}: si uno se va, el otro tampoco sigue`, calls >= 2 && alone === 0, `${calls} · ${alone}`)
    check(`${id}: topes siempre de dos en dos, cara a cara y a la vez`, pairs > 100 && uneven === 0 && hits >= ETHOLOGY.butts, `${pairs} pasos, ${uneven} descuadres, ${hits} choques`)
  }
  {
    const rain = stage('maiasaura', 2, { baby: true, weather: 'rain' })
    const dry = stage('maiasaura', 2, { baby: true })
    // Sin clima: si la expedición explora una Estación Meteorológica, esta podría traer lluvia de verdad.
    dry.weather.enabled = false
    let covered = 0
    let far = 0
    let odd = 0
    play(rain, 300, (ws) => {
      const adult = ws.find((k) => !k.baby && k.act === 'shelter' && k.pose === 'idle' && Number.isNaN(k.goal))
      const cub = ws.find((k) => k.baby)
      if (!adult || !cub) return
      covered++
      if (cub.act === 'shelter' && Math.abs(adult.x - cub.x) > m.DISTRICTS.landHalf.large * 0.6) far++
    })
    play(dry, 200, (ws) => { if (ws.some((k) => k.act === 'shelter')) odd++ })
    check('con lluvia, un adulto cobija a la cría; sin lluvia, no', covered > 100 && far === 0 && odd === 0, `${covered} · ${far} · ${odd}`)
  }
  {
    const w = stage('parasaurolophus', 2, { enrich: true })
    const p = w.park.plotOf('parasaurolophus')
    let fed = 0
    let away = 0
    play(w, 400, (ws) => {
      for (const k of ws) if (k.act === 'graze' && k.pose === 'eat') {
        fed++
        if (p.right - k.x > m.DISTRICTS.enrich + m.DISTRICTS.landHalf.huge + 2) away++
      }
    })
    check('el herbívoro come junto a su comedero', fed > 100 && away === 0, `${fed} · ${away}`)
  }
  {
    const w = stage('pteranodon', 3)
    let turns = 0
    let out = 0
    let jump = 0
    let laps = 0
    const was = new Map()
    play(w, 400, (ws) => {
      ws.forEach((k, i) => {
        const o = was.get(i)
        if (k.act === 'circle') {
          turns++
          if (k.x < k.minX - 1 || k.x > k.maxX + 1) out++
          if (o && o.act === 'circle') {
            if (Math.abs(k.x - o.x) > ETHOLOGY.circleSpeed * 0.05 * 1.7) jump++
            if (o.dir !== k.dir) laps++
          }
        }
        was.set(i, { act: k.act, x: k.x, dir: k.dir })
      })
    })
    check('el volador gira en círculo sin salir de la red ni dar saltos', turns > 200 && out === 0 && jump === 0 && laps >= 2, `${turns} pasos, ${out} fuera, ${jump} saltos, ${laps} virajes`)
  }
}

// ---------------------------------------------------------------- L4·51–60 genética de vanguardia
if (section('Genética de vanguardia: morfo mítico, adaptaciones, Banco de Semillas, rasgos, cladograma y relevo')) {
  const { LAB, MORPHS, SPECIES, SPECIES_IDS, SPECIAL_MORPHS, REGION_IDS, ParkSystem, CLADE_IDS, CLADE_SPECIES, CLADE_BONUS } = m
  const CRYSTAL = SPECIAL_MORPHS.indexOf('amber_crystal')
  /** Mundo con las especies pedidas en el Parque, ADN de sobra y un azar a medida. */
  const lab = (ids, rng = rngOf(3)) => {
    const w = new GameWorld({ rng, hourNow: () => 12 })
    w.skipOnboarding()
    for (const id of ids) {
      w.park.addDino(id, false)
      w.album.state.entries[id].seen = true
      w.incubator.state.dna[id] = 500
    }
    return w
  }
  const egg = (w, id, extra = {}) => {
    w.incubator.state.queue.length = 0
    w.prepareEgg(id)
    Object.assign(w.incubator.current, extra)
    return w.incubator.current
  }
  const hatch = (w) => w.handleIncubator(w.incubator.boost(1.01))

  // (51) Morfo mítico.
  {
    let secured = 0
    const N = 20000
    const inc = lab(['trex']).incubator
    inc.rng = rngOf(11)
    for (let i = 0; i < N; i++) {
      inc.state.queue.length = 0
      inc.state.dna.trex = 500
      inc.prepare('trex', false)
      if (inc.pomodoroCompleted().some((o) => o.type === 'crystalSecured')) secured++
    }
    check('el Ámbar Cristalino sale en torno al 1 % de los Pomodoros', secured > N * 0.006 && secured < N * 0.014, `${secured}/${N}`)
    const w = lab(['trex'])
    egg(w, 'trex')
    check('sin Ámbar Puro no hay Catalizador Supremo', !w.canSupreme && !w.supremeCatalyst())
    w.lab.state.pureAmber = LAB.supremeAmber
    check('el Catalizador Supremo cuesta su Ámbar y asegura el mítico', w.supremeCatalyst() && w.lab.state.pureAmber === 0 && w.incubator.current.crystal && !w.canSupreme)
    hatch(w)
    const e = w.park.enclosure('trex')
    check('nace con el morfo mítico y queda sellado en el Álbum', e.morphs[CRYSTAL] === 1 && w.album.crystalCount === 1)
    check('el mítico da +50 % de atractivo', near4(ParkSystem.oddityAppeal(e), MORPHS.crystalAppeal))
    let common = true
    const x = lab(['trex'], rngOf(5))
    for (let i = 0; i < 400; i++) common &&= m.MORPH_IDS.indexOf(x.rollMorph('trex', i % 2 === 0, true)) < 5
    check('la tirada normal nunca da el mítico', common)
  }

  // (52) Adaptaciones regionales.
  {
    check('Meseta → Pelaje Polar, Picos → Escama Basáltica, Laguna y Sima → Tinte Bioluminiscente',
      m.regionFor('trex', 'frost_plateau') === 'polar' && m.regionFor('trex', 'ash_peaks') === 'basalt' && m.regionFor('trex', 'coral_lagoon') === 'luminous' && m.regionFor('trex', 'geothermal_rift') === 'luminous')
    check('ni en su propia isla ni sin sintonizar', m.regionFor('trex', SPECIES.trex.biome) === null && m.regionFor('trex', null) === null && SPECIES_IDS.every((id) => m.regionFor(id, SPECIES[id].biome) === null))
    const w = lab(['triceratops'], rngOf(21))
    let n = 0
    const N = 1500
    w.setChamber('frost_plateau')
    for (let i = 0; i < N; i++) {
      egg(w, 'triceratops')
      w.incubator.state.dna.triceratops = 500
      const before = w.park.enclosure('triceratops').regions[0]
      hatch(w)
      n += w.park.enclosure('triceratops').regions[0] - before
    }
    check('en torno al 15 % de los huevos con clima ajeno', n > N * 0.115 && n < N * 0.185, `${n}/${N}`)
    check('la adaptación se sella en el Álbum', w.album.state.entries.triceratops.regions === 1 && w.album.regionalCount === 1)
    const z = lab(['stegosaurus'])
    z.park.addDino('stegosaurus', false, 'normal', false, 'basalt')
    check('cada una da +10 % de atractivo', near4(ParkSystem.oddityAppeal(z.park.enclosure('stegosaurus')), MORPHS.regionAppeal))
    z.setMode('park')
    z.update(0.05)
    const walkers = z.park.walkers.filter((k) => k.species === 'stegosaurus')
    check('un solo animal lleva la marca', walkers.filter((k) => k.region === 'basalt').length === 1 && walkers.length === 2)
  }

  // (53) Banco de Semillas.
  {
    const w = lab(['trex', 'triceratops', 'stegosaurus'])
    const g = w.genome
    for (const id of ['trex', 'triceratops']) g.state[id].purity = 100
    g.state.stegosaurus.purity = 80
    for (const tr of ['poise', 'majestic', 'quickhatch']) w.toggleTrait('trex', tr)
    check('guarda la combinación de una especie', w.bankTraits(0, 'trex') && w.lab.state.bank[0].length === 3)
    check('no guarda combinaciones vacías ni fuera de los 3 huecos', !w.bankTraits(1, 'triceratops') && !w.bankTraits(3, 'trex') && !w.bankTraits(-1, 'trex'))
    check('solo se ofrece a quien tiene el genoma completo y sin rasgos', w.bankTargets([]).join() === 'triceratops')
    check('se aplica de un clic', w.applyBank(0, 'triceratops') && g.state.triceratops.traits.join() === 'poise,majestic,quickhatch')
    check('nunca por debajo del 100 % de genoma', !w.applyBank(0, 'stegosaurus') && g.state.stegosaurus.traits.length === 0)
    g.state.trex.traits.length = 0
    check('la copia guardada es independiente de la especie', w.lab.state.bank[0].length === 3)
    w.clearBank(0)
    check('se puede vaciar', w.lab.state.bank[0] === null)
  }

  // (54) Rasgos nuevos.
  {
    const w = lab(['trex', 'triceratops'])
    const g = w.genome
    for (const id of ['trex', 'triceratops']) g.state[id].purity = 100
    w.incubator.state.hatched = 1
    const t0 = w.incubator.eggTime('trex')
    w.toggleTrait('trex', 'quickhatch')
    check('Incubación Rápida: −10 % solo en su especie', near4(w.incubator.eggTime('trex'), t0 * 0.9) && w.incubator.eggTime('triceratops') === m.eggSeconds('triceratops'))
    const p0 = w.expedition.poise('trex')
    w.toggleTrait('trex', 'poise')
    check('Aplomo: −15 % de daño de los Jefes de su familia y de nadie más', p0 === 0 && near4(w.expedition.poise('trex'), LAB.poise) && w.expedition.poise('triceratops') === 0)
    w.toggleTrait('triceratops', 'amphibian')
    check('todos los rasgos nuevos tienen su recuento', w.park.traitCount('amphibian') === 1 && w.park.traitCount('majestic') === 0)
    const all = lab(SPECIES_IDS)
    for (const id of SPECIES_IDS) {
      all.genome.state[id].purity = 100
      all.genome.apply(id, ['poise', 'majestic', 'livingfossil'])
    }
    check('sus topes aguantan con las 108 especies', SPECIES_IDS.every((id) => all.expedition.poise(id) <= LAB.poiseCap + 1e-9))
  }

  // (55) Cladograma.
  {
    const all = CLADE_IDS.flatMap((id) => CLADE_SPECIES[id])
    check('8 ramas con las 108 especies, cada una en una sola', CLADE_IDS.length === 8 && all.length === SPECIES_IDS.length && new Set(all).size === all.length && CLADE_IDS.every((id) => CLADE_SPECIES[id].length >= 4), CLADE_IDS.map((id) => `${id} ${CLADE_SPECIES[id].length}`).join(', '))
    check('cada rama da un bono distinto', new Set(CLADE_IDS.map((id) => CLADE_BONUS[id])).size === 8)
    const c = new m.Cladogram()
    const known = new Set()
    const read = () => c.refresh((id) => known.has(id))
    const list = CLADE_SPECIES.theropod
    const half = Math.ceil(list.length / 2)
    list.slice(0, half - 1).forEach((id) => known.add(id))
    const a = read()
    known.add(list[half - 1])
    const b = read()
    const f1 = c.fx.atk
    list.forEach((id) => known.add(id))
    const d = read()
    check('bono a la mitad y doble al completarla', a === null && b === 'theropod' && near4(f1, m.CLADE.step.atk) && d === 'theropod' && near4(c.fx.atk, m.CLADE.step.atk * 2) && read() === null)
    const w = lab(CLADE_SPECIES.ceratopsian)
    w.update(1.1)
    const told = w.toasts.items.length
    const z = parseSaveText(saveText(w))
    check('una partida que ya lo tenía no lo anuncia al cargar', z !== null && told >= 0 && (() => {
      const y = newWorld()
      y.load(z, NOW)
      const n = y.toasts.items.length
      y.update(1.1)
      return y.cladogram.tier('ceratopsian') === 2 && !y.toasts.items.slice(n).some((o) => o.title.includes(m.tIn('es', 'clade.ceratopsian')))
    })())
  }

  // (57) Relevo automático.
  {
    const w = lab(['trex', 'triceratops', 'stegosaurus'])
    w.genome.state.trex.purity = 60
    w.genome.state.triceratops.purity = 10
    w.genome.state.stegosaurus.purity = 90
    w.labSecond()
    check('apagado por defecto', w.incubator.current === null)
    w.setAutoEgg(true)
    check('elige la especie con menos genoma', w.nextAutoEgg() === 'triceratops')
    w.setEggTarget('stegosaurus')
    check('el objetivo del jugador manda', w.nextAutoEgg() === 'stegosaurus')
    w.incubator.state.dna.stegosaurus = 0
    check('sin ADN para el objetivo, sigue con las demás', w.nextAutoEgg() === 'triceratops')
    w.labSecond()
    check('prepara el huevo al vaciarse la incubadora', w.incubator.current?.species === 'triceratops' && w.incubator.state.queue.length === 1)
    w.labSecond()
    check('no encadena huevos mientras haya uno', w.incubator.state.queue.length === 1)
    w.setEggTarget('stegosaurus')
    check('marcarlo otra vez lo quita', w.lab.state.target === null)
    const full = lab(['trex'])
    full.park.enclosure('trex').count = LAB.autoEggMax
    check('no abarrota los recintos sin que se pida', full.nextAutoEgg() === null && (full.setEggTarget('trex'), full.nextAutoEgg() === 'trex'))
  }

  // (58) Resonancia Genética.
  {
    const w = lab(['trex'])
    const p0 = w.morphChance('trex')
    check('sin Ámbar Puro no arranca', !w.startResonance() && !w.lab.resonating)
    w.lab.state.pureAmber = LAB.resonanceCost * 10
    check('cuesta 3 de Ámbar Puro y dura 15 min', w.startResonance() && w.lab.state.pureAmber === LAB.resonanceCost * 9 && w.lab.state.resonanceLeft === 900 && LAB.resonanceCost === 3)
    check('+15 puntos de morfo al eclosionar, no en los rescates', near4(w.morphChance('trex'), p0 + 0.15) && near4(w.morphChance('trex', false, false), p0))
    for (let i = 0; i < 8; i++) w.startResonance()
    check('se puede alargar hasta una hora', w.lab.state.resonanceLeft === LAB.resonanceMax && w.lab.state.resonanceLeft <= 3600)
    for (let i = 0; i < 3600; i++) w.lab.second(false)
    check('se apaga sola', !w.lab.resonating && near4(w.morphChance('trex'), p0))
  }

  // (59) Inclusiones y (60) Diario de Mutaciones.
  {
    check('20 inclusiones y las 12 de antes en su sitio', m.INCLUSION_IDS.length === 20 && m.INCLUSION_IDS.slice(0, 12).join() === 'scorpion,dragonfly,feather,fern,ammonite,spider,beetle,gecko,orchid,seedpod,millipede,cricket')
    const w = lab(['trex'])
    const e = w.album.state.entries.trex
    e.morphs = 0b0111
    w.lab.state.pureAmber = LAB.catalystAmber
    check('le faltan dos: cuenta 3 de 5 y sigue pendiente', w.album.morphCount('trex') === 3 && w.album.morphsPending('trex'))
    check('el huevo catalizado se prepara y se paga de un clic', w.catalystEgg('trex') && w.incubator.current.catalyst && w.lab.state.pureAmber === 0)
    check('con qué pagarlo o nada', !w.catalystEgg('trex') && w.incubator.state.queue.length === 1)
    let only = true
    for (let i = 0; i < 300; i++) {
      const k = w.rollMorph('trex', true, true)
      only &&= k === 'normal' || k === SPECIAL_MORPHS[3]
    }
    check('el catalizado solo da el común que falta', only)
    e.morphs = 0b11111
    check('con los 5 deja de estar pendiente', !w.album.morphsPending('trex'))
  }

  // Guardado: ida y vuelta, partidas de antes y datos rotos.
  {
    const w = lab(['trex', 'triceratops'])
    w.genome.state.trex.purity = 100
    w.toggleTrait('trex', 'alpinist')
    w.bankTraits(2, 'trex')
    w.setAutoEgg(true)
    w.setEggTarget('trex')
    w.lab.state.pureAmber = 40
    w.startResonance()
    egg(w, 'trex')
    w.supremeCatalyst()
    w.park.addDino('trex', false, 'amber_crystal', false, 'polar')
    w.album.region('trex', 2)
    const y = newWorld()
    y.load(parseSaveText(saveText(w)), NOW)
    const s = y.lab.state
    check('todo lo nuevo va y vuelve en el guardado', s.bank[2]?.join() === 'alpinist' && s.autoEgg && s.target === 'trex' && s.resonanceLeft > 0 && y.incubator.current?.crystal === true && y.park.enclosure('trex').morphs[CRYSTAL] === 1 && y.park.enclosure('trex').regions[0] === 1 && y.album.state.entries.trex.regions === 4)
    const old = m.parseLab({ chamber: 'fern_valley', pureAmber: 2, inclusions: 0xfff })
    check('una partida anterior estrena el laboratorio con valores sanos', old.bank.length === 3 && old.bank.every((b) => b === null) && !old.autoEgg && old.target === null && old.resonanceLeft === 0 && old.chamberAuto === true)
    const bad = m.parseLab({ bank: ['x', [1, 'poise', 'poise', 'nada', 'glow', 'silent', 'pack'], { a: 1 }, ['glow']], autoEgg: 'sí', target: 'dragon', resonanceLeft: 1e12, chamberAuto: 3 })
    check('datos rotos: se limpian sin lanzar', bad.bank.length === 3 && bad.bank[0] === null && bad.bank[1].length <= 3 && new Set(bad.bank[1]).size === bad.bank[1].length && bad.target === null && bad.resonanceLeft <= LAB.resonanceMax)
  }
}

// ---------------------------------------------------------------- 7 bis. mejoras de jugabilidad
if (section('Avance inteligente, repliegue, estrellas estables y primeros dinosaurios')) {
  const { ADVANCE, FATIGUE, COMBAT, UNLOCK, REPUTATION, SPECIES_IDS, PLAYABLE_BIOMES, LEGACY_UNLOCK, BIOMES } = m
  const run = (w, sec, stop) => {
    for (let i = 0; i < sec * 10; i++) {
      w.update(0.1, NOW + i * 100)
      w.events.length = 0
      if (stop?.(w)) return i / 10
    }
    return Infinity
  }
  const world = (seed) => {
    const w = newWorld(seed)
    w.skipOnboarding()
    w.resize(1280)
    return w
  }

  // Un nivel imposible (ni se gana ni se pierde) acaba en repliegue a uno que se lleva con soltura.
  {
    const w = world(31)
    const s = w.expedition.state
    s.level.fern_valley = s.best.fern_valley = 24
    w.expedition.restart()
    w.refreshSquad()
    const st = w.expedition.squad.stats
    w.refreshSquad = () => { st.maxHp = 1e9; w.expedition.squad.hp = 1e9 }
    const tired = run(w, 60, () => w.expedition.event.tired > 0)
    check('el dinosaurio se cansa tras un forcejeo largo', tired >= FATIGUE.after && tired < FATIGUE.after + 15, String(tired))
    const t = run(w, 120, () => s.level.fern_valley < 24)
    check('repliegue táctico: baja al nivel que el equipo puede', t < ADVANCE.retreatSeconds && m.readiness(st, 'fern_valley', s.level.fern_valley) >= 1 && s.best.fern_valley === 24, `${t} s → Nv. ${s.level.fern_valley}`)
    check('se puede volver a mano a un nivel conquistado, y eso apaga el avance automático', w.stepLevel(5) && !s.autoAdvance && w.stepLevel(99) && s.level.fern_valley === 24 && !w.stepLevel(1) && w.stepLevel(-99) && s.level.fern_valley === 1)
  }
  // Subida de nivel: hace falta dominar el nivel y estar preparado; con mucha holgura basta una victoria.
  {
    const win = (atk, clears) => {
      const x = new m.ExpeditionSystem(m.newExpeditionState(), rngOf(3))
      for (const k in x.squad.stats.atk) x.squad.stats.atk[k] = atk
      x.squad.stats.maxHp = x.squad.hp = 1e6
      x.state.stage = COMBAT.waves
      x.state.clears = clears
      for (let i = 0; i < 9000 && x.state.completed.fern_valley === 0; i++) x.update(0.1, { tracker: 1, vet: 1, photographer: 1, paleontologist: 1, findMult: 1, photoMult: 1, fossilMult: 1, calmMult: 1 })
      return x
    }
    check('muy por encima del nivel: una victoria basta', win(400, 0).state.level.fern_valley === 2)
    const ok = win(5, 0)
    check('preparado pero justo: hacen falta tres', ok.state.level.fern_valley === 1 && ok.clearsNeeded === COMBAT.clearsToAdvance && win(5, 2).state.level.fern_valley === 2, String(ok.nextReadiness))
    const weak = win(1.2, 2)
    check('sin preparación no sube aunque lo domine', weak.nextReadiness < 1 && weak.state.level.fern_valley === 1 && weak.state.clears === COMBAT.clearsToAdvance, String(weak.nextReadiness))
  }
  // Un nivel que se resiste: tras bajar por él no se reintenta con el mismo equipo, y sí cuando ha mejorado.
  {
    const P = { tracker: 1, vet: 1, photographer: 1, paleontologist: 1, findMult: 1, photoMult: 1, fossilMult: 1, calmMult: 1 }
    const x = new m.ExpeditionSystem(m.newExpeditionState(), rngOf(3))
    const st = x.squad.stats
    x.state.level.fern_valley = x.state.best.fern_valley = 7
    x.state.stage = COMBAT.waves
    for (const k in st.atk) st.atk[k] = 40
    st.maxHp = x.squad.hp = 12
    for (let i = 0; i < 9000 && x.state.level.fern_valley === 7; i++) { x.update(0.1, P); if (x.state.level.fern_valley === 7 && x.state.stage < COMBAT.waves) x.state.stage = COMBAT.waves }
    const wall = x.state.walls.fern_valley
    check('al fallar dos veces el Hito baja un nivel y lo recuerda', x.state.level.fern_valley === 6 && wall?.level === 7 && wall.power > 0, JSON.stringify(x.state.walls))
    const same = x.nextReadiness
    st.maxHp *= ADVANCE.learn ** 2 * 1.01
    const better = x.nextReadiness
    check('con el mismo equipo no se da por preparado; mejorado, ya no lo frena ese fallo', same < 1 && better > same && m.squadPower(st) >= wall.power * ADVANCE.learn, `${same} → ${better}`)
    const back = m.parseExpedition(JSON.parse(JSON.stringify(x.state)))
    check('se guarda y se lee', JSON.stringify(back.walls) === JSON.stringify(x.state.walls))
    check('datos dañados o ausentes: sin memoria', [undefined, 3, { fern_valley: 'x' }, { fern_valley: { level: -2, power: NaN } }, { nada: { level: 5, power: 9 } }].every((walls) => JSON.stringify(m.parseExpedition({ walls }).walls) === '{}'))
    st.maxHp = x.squad.hp = 1e6
    for (const k in st.atk) st.atk[k] = 4000
    x.state.level.fern_valley = 7
    x.state.stage = COMBAT.waves
    for (let i = 0; i < 9000 && x.state.completed.fern_valley === 0; i++) x.update(0.1, P)
    check('al completarlo por fin, se olvida', x.state.walls.fern_valley === undefined, JSON.stringify(x.state.walls))
  }
  // Estrellas: suben al momento y solo bajan si la nota cae con claridad.
  {
    const w = world(32)
    const r = w.reputation
    const at = (score) => {
      // Diversidad sola: el resto de factores a cero salvo el que ajusta la nota.
      const park = { speciesCount: 1, averageWelfare: () => 40 + 55 * Math.min(1, score), securityRatio: () => 0, state: { goodwill: 0, level: 1 + (REPUTATION.infraFull - 1) * Math.max(0, score - 1 - 1 / REPUTATION.diversityFull) } }
      return m.computeReputation(park, w.album.state, r).stars
    }
    const up = at(2)
    check('la estrella no parpadea', up === 2 && at(1.95) === 2 && at(1.95 - REPUTATION.slack) === 1 && r.score < 1.8 && at(1.8) === 1)
  }
  // Primeros dinosaurios.
  {
    const table = m.UNLOCK_BALANCE
    const steps = Array.from({ length: 41 }, (_, n) => n)
    for (const r of ['common', 'uncommon', 'rare', 'legendary']) {
      const need = steps.map((n) => m.effectiveUnlockDefeats(r, n))
      check(`créditos para una especie ${r}: crecen con el Parque del mínimo a la base`, need[0] === table.minDefeats[r] && need[40] === table.baseDefeats[r] && need.every((v, i) => i === 0 || v >= need[i - 1]), `${need[0]} → ${need[40]}`)
    }
    check('todas las especies siguen la tabla', SPECIES_IDS.every((id) => m.unlockDefeats(id, 7) === m.effectiveUnlockDefeats(m.SPECIES[id].rarity, 7)))
    const times = [41, 42, 43, 44, 45].map((seed) => run(world(seed), 900, (w) => w.park.speciesCount > 0))
    check('el primer dinosaurio llega en menos de 6 minutos', times.every((t) => t < 360), times.join(' · '))
  }
  // Islas: más espaciadas, sin quitar ninguna a quien ya la tenía.
  {
    const old = m.parseExpedition({ biome: 'mirror_salt', completed: { fern_valley: 40 }, level: { mirror_salt: 3 } })
    check('una partida anterior conserva sus islas', PLAYABLE_BIOMES.slice(0, 12).every((b) => b === 'geothermal_rift' || m.isBiomeUnlocked(old, b)) && old.biome === 'mirror_salt' && old.best.mirror_salt === 3)
    check('una partida nueva las abre a su ritmo', JSON.stringify(m.parseExpedition({ ...m.newExpeditionState(), completed: { fern_valley: 40 } }).opened) === '[]' && !m.isBiomeUnlocked(m.parseExpedition({ ...m.newExpeditionState(), completed: { fern_valley: 40 } }), 'ochre_dunes'))
    check('ninguna isla se abre antes que con las reglas anteriores', PLAYABLE_BIOMES.every((b) => LEGACY_UNLOCK[b] === undefined || BIOMES[b].unlockExpeditions > LEGACY_UNLOCK[b]))
    const w = world(33)
    w.expedition.state.opened.push('coral_lagoon')
    w.expedition.state.best.fern_valley = 9
    const back = m.parseExpedition(JSON.parse(saveText(w)).expedition)
    check('las islas abiertas y el récord se guardan', back.opened.join() === 'coral_lagoon' && back.best.fern_valley === 9)
    check('datos dañados no rompen la carga', m.parseExpedition({ opened: [3, null, 'x', 'tar_marsh'], best: 'no' }).opened.join() === 'tar_marsh')
  }
}

if (section('Calibración del equipo')) {
  const { CALIBRATION, SPECIALIST, SPECIALIST_IDS, GEAR_SLOTS } = m
  const out = { id: 'tracker', slot: 'gear', funds: 0, stone: 0 }
  const w = newWorld(51)
  w.skipOnboarding()
  const t = w.team.member('tracker')
  check('una pieza sin terminar cuesta lo de siempre y no pide piedra', m.nextCost(t, 'gear', out).funds === m.gearUpgradeCost(0) && out.stone === 0)
  for (const id of SPECIALIST_IDS) for (const s of GEAR_SLOTS) w.team.member(id).gear[s] = SPECIALIST.maxGearTier
  w.refreshSquad()
  const before = { ...w.expedition.squad.stats, atk: { ...w.expedition.squad.stats.atk } }
  let last = 0
  const costs = Array.from({ length: CALIBRATION.max }, (_, i) => { t.cal.gear = i; return m.nextCost(t, 'gear', out).funds })
  check('cada calibración cuesta más que la anterior', costs.every((c) => { const ok = c > last && Number.isSafeInteger(c); last = c; return ok }))
  t.cal.gear = CALIBRATION.max
  check('la calibración tiene tope', m.nextCost(t, 'gear', out) === null && w.upgradeGear('tracker', 'gear') === 'max')
  t.cal.gear = CALIBRATION.perRank - 1
  w.funds = 1e9
  w.resources.stone = 0
  check('el rango nuevo pide piedra', w.upgradeGear('tracker', 'gear') === 'materials' && t.cal.gear === CALIBRATION.perRank - 1)
  w.resources.stone = 1000
  check('comprar gasta fondos y piedra, y abre el módulo', w.upgradeGear('tracker', 'gear') === 'ok' && w.resources.stone === 1000 - CALIBRATION.stonePerRank && w.funds < 1e9 && m.moduleRank(t.cal.gear) === 1)
  const st = w.expedition.squad.stats
  check('sube el daño de quien la lleva y el módulo actúa', st.atk.tracker > before.atk.tracker && Math.abs(st.bigDmg - CALIBRATION.module.big) < 1e-9 && st.aps === before.aps)
  w.setModule('tracker', 'gear', 2)
  check('cambiar de módulo es gratis e inmediato', st.bigDmg === 0 && Math.abs(st.aps - before.aps - CALIBRATION.module.aps) < 1e-9)
  // Comprar todo: siempre lo más barato y nunca por debajo de la reserva.
  w.funds = 200000
  const n = w.upgradeAllGear(100000)
  const cal = SPECIALIST_IDS.flatMap((id) => GEAR_SLOTS.map((s) => w.team.member(id).cal[s])).filter((_, i) => i !== 0)
  check('mejorar todo reparte y respeta la reserva', n > 10 && w.funds >= 100000 && Math.max(...cal) - Math.min(...cal) <= 1, `${n} mejoras`)
  // Sin la opción automática no se toca nada; con ella, se compra sin bajar de la mitad.
  w.funds = 1e6
  const sum = () => SPECIALIST_IDS.reduce((a, id) => a + GEAR_SLOTS.reduce((b, s) => b + w.team.member(id).cal[s], 0), 0)
  const s0 = sum()
  for (let i = 0; i < 300; i++) w.update(0.1, NOW + i * 100)
  const s1 = sum()
  w.setAutoGear(true)
  const f1 = w.funds
  for (let i = 0; i < 120; i++) w.update(0.1, NOW + 30000 + i * 100)
  check('«Mejorar solo» compra solo si se activa', s1 === s0 && sum() > s1 && w.funds >= f1 * CALIBRATION.autoReserve * 0.9, `${s0} → ${s1} → ${sum()}`)
  const back = m.parseTeam(JSON.parse(saveText(w)).team)
  check('calibraciones, módulos y opción se guardan', back.autoGear && SPECIALIST_IDS.every((id) => GEAR_SLOTS.every((s) => back.members[id].cal[s] === w.team.member(id).cal[s] && back.members[id].mod[s] === w.team.member(id).mod[s])))
  const odd = m.parseTeam({ members: { tracker: { gear: { gear: 3, outfit: 5, gadget: 5 }, cal: { gear: 40, outfit: 1e9, gadget: 'x' }, mod: { gear: 7, outfit: 2 } } } }).members.tracker
  check('partidas anteriores o dañadas se leen sin fallos', odd.cal.gear === 0 && odd.cal.outfit === CALIBRATION.max && odd.cal.gadget === 0 && odd.mod.gear === 1 && odd.mod.outfit === 2 && m.parseTeam({}).autoGear === false)
}

if (section('Vínculo con los animales')) {
  const { CARE, SPECIES, SPECIES_IDS, WISH_KINDS } = m
  const w = newWorld(77)
  w.skipOnboarding()
  for (const id of ['triceratops', 'trex', 'pteranodon', 'mosasaurus']) for (let i = 0; i < 2; i++) w.park.addDino(id, false)
  w.resize(1280)
  w.setMode('park')
  let clock = NOW
  const run = (sec, each) => { for (let i = 0; i < sec * 10; i++) { w.update(0.1, (clock += 100)); each?.() } }
  let most = 0
  let seen = 0
  run(240, () => { const n = w.park.walkers.filter((x) => x.wish !== 'none').length; most = Math.max(most, n); if (n > 0) seen++ })
  check('con el Parque a la vista piden cosas, sin agobiar', seen > 0 && most <= CARE.maxWishes, `${most} a la vez`)
  check('las especies del agua y del aire no piden baño', SPECIES_IDS.every((id) => m.lovedWish(id) !== 'bath' || !['swimmer', 'flyer'].includes(SPECIES[id].diet)))
  check('cada especie tiene su cuidado preferido y el reparto es variado', new Set(SPECIES_IDS.map((id) => m.lovedWish(id))).size === 4)
  check('sin nadie que haga clic, los atiende un cuidador', w.park.state.cares === 0 && Object.values(w.park.state.enclosures).some((e) => e.trust > 0))

  // A mano: confianza, bienestar, propina y escena.
  const find = (id) => w.park.walkers.find((x) => x.species === id && !x.baby)
  for (const x of w.park.walkers) { x.wish = 'none'; x.care = 'none' }
  const tri = w.park.state.enclosures.triceratops
  tri.trust = 0
  tri.welfare = 50
  const a = find('triceratops')
  w.park.lookAt('triceratops', 60)
  run(6)
  for (const x of w.park.walkers) { x.wish = 'none'; x.care = 'none' }
  w.park.care.want(a, m.lovedWish('triceratops'))
  w.update(0.001, (clock += 1))
  const spot = w.wishes.find((s) => s.walker === a)
  const funds = w.funds
  const well = tri.welfare
  check('su bocadillo queda dentro de la ventana y bajo el cursor', !!spot && spot.x >= CARE.edge && spot.y >= CARE.minTop && w.isInteractiveAt(spot.x, spot.y + 10))
  if (spot?.side !== 0) { w.click(spot.x, spot.y + 10); run(6); w.update(0.001, (clock += 1)) }
  const at = w.wishes.find((s) => s.walker === a)
  w.click(at.x, at.y + 10)
  check('un clic lo atiende: confianza, bienestar y propina', a.care !== 'none' && a.wish === 'none' && near4(tri.trust, CARE.manual * CARE.loved * (w.park.state.favorite === 'triceratops' ? CARE.favorite : 1)) && tri.welfare > well && w.funds > funds && w.park.state.cares === 1)
  run(12)
  check('la escena termina y el animal vuelve a lo suyo', a.care === 'none')

  // Toda especie admite cada cuidado sin salirse de su recinto ni romper números.
  let out = 0
  const late = []
  for (const id of ['triceratops', 'trex', 'pteranodon', 'mosasaurus']) for (const k of WISH_KINDS) {
    const x = find(id)
    if (!x) { out++; continue }
    for (const y of w.park.walkers) { y.wish = 'none'; y.care = 'none' }
    // A quien no se ve lo espera todo quieto, también a medio salto: hay que mirarlo.
    w.park.lookAt(id, 60)
    w.park.care.want(x, k)
    w.park.attend(x)
    run(Math.max(...Object.values(CARE.seconds)) + 1.6, () => { for (const y of w.park.walkers) if (!Number.isFinite(y.x) || y.x < y.minX - 1 || y.x > y.maxX + 1) out++; for (const t of w.park.care.toys) if (t.walker && !(Number.isFinite(t.x) && Number.isFinite(t.up))) out++ })
    if (x.care !== 'none') { out++; late.push(`${id}:${k}`) }
  }
  check('las escenas no sacan a nadie de su recinto', out === 0, `${out} ${late.join()}`)
  check('las pelotas quedan libres al acabar', w.park.care.toys.every((t) => t.walker === null))

  // Niveles y ventajas.
  check('los niveles suben con la confianza y tienen tope', CARE.levels.every((v, i) => m.bondLevel(v) === i + 1 && m.bondLevel(v - 0.01) === i) && m.bondRatio(1e9) === 1 && m.bondRatio(0) === 0 && m.MAX_BOND === 5)
  tri.trust = 0
  const base = w.park.appeal('triceratops')
  const calm = w.park.targetWelfare('triceratops', 0)
  tri.trust = CARE.levels[4]
  check('un vínculo completo da más atractivo y bienestar', w.park.appeal('triceratops') > base * 1.1 && w.park.targetWelfare('triceratops', 0) >= calm)
  const t2 = find('triceratops')
  t2.care = 'none'
  w.park.care.want(t2, 'play')
  w.park.attend(t2)
  check('la confianza no pasa del último nivel', tri.trust === CARE.levels[4])

  // Regalo con ADN y tareas del Safari.
  const g = find('trex')
  for (const y of w.park.walkers) { y.wish = 'none'; y.care = 'none' }
  const dna = w.incubator.state.dna.trex ?? 0
  w.park.care.want(g, 'gift')
  w.park.lookAt('trex', 60)
  run(6)
  g.wish = 'gift'
  w.update(0.001, (clock += 1))
  const gs = w.wishes.find((s) => s.walker === g)
  w.click(gs.x, gs.y + 10)
  check('un regalo trae ADN de su especie', (w.incubator.state.dna.trex ?? 0) > dna)
  const rx = w.park.state.enclosures.trex
  rx.trust = 0
  let ups = 0
  for (let i = 0; i < 40; i++) if (m.CareSystem.tend(rx) > 0) ups++
  check('el trabajo en el Safari también crea vínculo', ups >= 2 && near4(rx.trust, CARE.safari * 40))

  // Fuera del Parque o en calma nadie pide nada.
  w.setMode('expedition')
  run(60)
  check('fuera del Parque no hay peticiones', w.park.walkers.every((x) => x.wish === 'none') && w.wishes.every((s) => s.walker === null))
  // Guardado.
  w.park.state.cares = 12
  const back = m.parsePark(JSON.parse(saveText(w)).park)
  check('el vínculo se guarda', back.cares === 12 && back.enclosures.triceratops.trust === tri.trust)
  const odd = m.parsePark({ enclosures: { triceratops: { count: 1, trust: 'x' }, trex: { count: 1, trust: 1e12 }, stegosaurus: { count: 1, trust: -5 } }, cares: NaN })
  check('partidas anteriores o dañadas empiezan sin vínculo', odd.enclosures.triceratops.trust === 0 && odd.enclosures.trex.trust <= CARE.levels[4] && odd.enclosures.stegosaurus.trust === 0 && odd.cares === 0)
}

if (section('Próximos pasos')) {
  const { NEXT, GOAL_KINDS, SPECIES_IDS } = m
  const w = newWorld(91)
  let clock = NOW
  const run = (sec) => { for (let i = 0; i < sec * 10; i++) w.update(0.1, (clock += 100)) }
  run(3)
  check('durante el tutorial no estorban', w.next.state.list.length === 0)
  w.skipOnboarding()
  run(3)
  const kinds = () => w.next.state.list.map((g) => g.kind)
  check('después siempre hay tres metas de tipos distintos', w.next.state.list.length === NEXT.count && new Set(kinds()).size === NEXT.count, kinds().join(', '))
  const view = m.newGoalView()
  const sane = (g) => { const v = m.readGoal(w, g, view); return v.valid && !v.done && v.ratio >= 0 && v.ratio <= 1 && Number.isFinite(v.now) && v.need > 0 }
  check('cada una tiene un avance válido y todavía no está hecha', w.next.state.list.every(sane))

  // Cumplir una meta paga una sola vez y entra otra.
  w.next.state.list = [{ kind: 'park', arg: '', target: 2 }]
  w.funds = 1e6
  w.resources.wood = w.resources.stone = 1e4
  check('subir el Parque es posible', w.upgradePark() === 'ok')
  const before = w.funds
  const done = w.next.state.done
  run(2)
  check('la meta cumplida se cobra y se renueva', w.next.state.done === done + 1 && w.funds >= before + NEXT.minFunds && w.next.state.list.length === NEXT.count && !kinds().includes('park'), `${done} → ${w.next.state.done}`)

  // Cambiar una por otra: distinta y sin premio.
  const old = kinds()[0]
  const n0 = w.next.state.done
  w.swapGoal(0)
  check('se puede cambiar por otra distinta, sin premio', kinds()[0] !== old && new Set(kinds()).size === NEXT.count && w.next.state.done === n0)
  let ok = true
  for (let i = 0; i < 60; i++) { w.swapGoal(i % 3); if (new Set(kinds()).size !== NEXT.count || !w.next.state.list.every(sane)) ok = false }
  check('cambiarlas muchas veces nunca deja huecos ni repetidas', ok)

  // Todas las clases de meta se leen con textos y números buenos.
  for (const id of ['triceratops', 'trex']) w.park.addDino(id, false)
  w.lab.state.skeletons.trex = 3
  run(2)
  const all = [
    { kind: 'level', arg: w.expedition.biome, target: w.expedition.state.best[w.expedition.biome] + 1 }, { kind: 'biome', arg: 'coral_lagoon', target: m.BIOMES.coral_lagoon.unlockExpeditions },
    { kind: 'park', arg: '', target: w.park.state.level + 1 }, { kind: 'gear', arg: '', target: 3 }, { kind: 'rescue', arg: SPECIES_IDS.find((id) => !w.park.enclosure(id) && m.appearsIn(m.SPECIES[id], w.expedition.biome)), target: 1 }, { kind: 'egg', arg: 'trex', target: 1 },
    { kind: 'bond', arg: 'trex', target: 1 }, { kind: 'fence', arg: 'trex', target: 3 }, { kind: 'contract', arg: w.contracts.state.list[0].kind, target: w.contracts.state.list[0].target },
    { kind: 'daily', arg: w.routine.state.tasks[0].kind, target: w.routine.state.tasks[0].target }, { kind: 'bones', arg: 'trex', target: 5 },
  ]
  check('hay una de cada clase en la prueba', GOAL_KINDS.every((k) => all.some((g) => g.kind === k)))
  check('todas se leen y tienen texto', all.every((g) => { const v = m.readGoal(w, g, view); return v.valid && v.ratio >= 0 && v.ratio <= 1 && m.goalText(g).length > 5 && !/[{}]|undefined/.test(m.goalText(g)) }), all.filter((g) => !m.readGoal(w, g, view).valid).map((g) => g.kind).join())
  const team = w.team.state.members.tracker
  const g3 = { kind: 'gear', arg: '', target: SPECIES_IDS.length && Object.values(w.team.state.members).reduce((a, x) => a + x.gear.gear + x.gear.outfit + x.gear.gadget, 0) + 3 }
  check('la de equipo cuenta las mejoras compradas', m.readGoal(w, g3, view).now === 0 && (team.gear.gear++, m.readGoal(w, g3, view).now === 1))

  // Guardado y restos raros.
  const back = m.parseNext(JSON.parse(saveText(w)).next)
  check('se guardan', back.done === w.next.state.done && back.list.length === NEXT.count && back.list.every((g, i) => g.kind === kinds()[i]))
  const odd = m.parseNext({ done: -4, list: [{ kind: 'robar', arg: 'x', target: 1 }, { kind: 'bond', arg: 'unicornio', target: 'x' }, { kind: 'bond', arg: 'trex', target: 2 }, 7, null, { kind: 'level', arg: 'luna', target: 1e99 }] })
  w.next.state = odd
  run(2)
  check('los datos dañados se descartan y se rellenan solos', odd.done >= 0 && w.next.state.list.length === NEXT.count && w.next.state.list.every(sane) && m.parseNext(undefined).list.length === 0)
}

if (section('Encrucijada')) {
  const { CROSSROADS, DESTINATION, DESTINATION_KINDS, PLAYABLE_BIOMES, COMBAT, destinationAllowed, ExpeditionSystem } = m
  // Ninguna isla ofrece un destino que no le toca (agua con agua, tierra con tierra) ni el mismo dos veces.
  let bad = ''
  const seen = new Set()
  for (const b of PLAYABLE_BIOMES) for (let seed = 1; seed <= 20; seed++) {
    const x = new ExpeditionSystem({ ...m.newExpeditionState(seed), biome: b }, rngOf(7))
    x.resize(1280)
    for (let n = 0; n < 6; n++) {
      x.site = x.lair = 100 * 6 + n
      x.distance = x.island.siteAt(x.site, 1) - 900
      x.openFork()
      const { destination: d, destAlt: a } = x.state
      seen.add(d).add(a)
      if (!a || a === d || !destinationAllowed(d, b) || !destinationAllowed(a, b)) bad ||= `${b}: ${d} / ${a}`
    }
  }
  check('dos destinos distintos y propios de cada isla', bad === '' && DESTINATION_KINDS.every((k) => seen.has(k)), bad)

  const x = new ExpeditionSystem({ ...m.newExpeditionState(5), biome: 'fern_valley' }, rngOf(3))
  x.resize(1280)
  x.reload()
  const { destination: d, destAlt: a } = x.state
  const post = () => x.island.signAt(x.site, m.FIELD_STATIONS.siteGap * x.gapScale)
  check('el cartel está plantado en su sitio de la isla', Math.abs(x.sign.x - (post() - x.distance)) < 1e-6 && x.sign.x > x.teamFrontX, `${x.sign.x}`)
  check('señala la guarida de la región y la siguiente', d === x.island.lairKind(x.site) && a === x.island.lairKind(x.site + 1))
  const far = x.toLair
  check('se toma el otro camino: una región más allá', x.swapDestination() && x.state.destination === a && x.state.destAlt === d && x.sign.main === a && x.sign.other === d && x.lair === x.site + 1 && x.toLair > far + 4000)
  check('y se puede volver al primero', x.swapDestination() && x.state.destination === d && x.state.destAlt === a && x.toLair === far)
  x.distance = post() - x.teamFrontX - CROSSROADS.reach + 1
  x.tickPlaces(0.1)
  check('pasado el cartel ya no se elige', x.state.destAlt === null && !x.swapDestination() && x.state.destination === d)
  const kept = x.sign.x
  x.distance += 300
  x.tickPlaces(0.1)
  check('el cartel se queda atrás, en su sitio', Math.abs(x.sign.x - (kept - 300)) < 1e-6)
  x.distance -= 2000
  x.openFork()
  check('antes del cartel se vuelve a elegir', x.state.destAlt !== null)
  x.state.stage = COMBAT.waves
  x.tickPlaces(0.1)
  check('con el Jefe delante tampoco', x.state.destAlt === null)

  // Preferencia.
  let offered = 0
  let taken = 0
  for (let seed = 1; seed <= 60; seed++) {
    const y = new ExpeditionSystem({ ...m.newExpeditionState(seed), destPref: 'geode' }, rngOf(3))
    y.resize(1280)
    for (let n = 0; n < 6; n++) {
      y.site = y.lair = 600 + n
      y.distance = y.island.siteAt(y.site, 1) - 900
      y.openFork()
      if (y.state.destination === 'geode' || y.state.destAlt === 'geode') { offered++; if (y.state.destination === 'geode') taken++ }
    }
  }
  check('el preferido se elige siempre que sale', offered > 40 && taken === offered, `${taken}/${offered}`)

  // Partida real: la encrucijada llega en cada región, se cierra y se cobra el destino elegido.
  const w = newWorld(77)
  w.skipOnboarding()
  w.resize(1280)
  let clock = NOW
  let forks = 0
  let swaps = 0
  let wrong = 0
  let want = null
  let lost = 0
  const paid = []
  const push = w.toasts.push.bind(w.toasts)
  w.toasts.push = (...q) => { for (const k of DESTINATION_KINDS) if (q[0] === m.t('toast.destExplored', { name: m.t(m.DEST_NAME[k]) })) { paid.push(k); if (want && want !== k) wrong++; want = null }
    // Tras dos repliegues ante el Jefe se baja de nivel y se cambia de región: aquel destino ya no se explora.
    if (q[1] === m.t('toast.squadDownLevel') && want !== null) { lost++; want = null }
    push(...q) }
  for (let i = 0; i < 40 * 60 * 10; i++) {
    w.update(0.1, (clock += 100))
    if (w.forkOpen && want === null && w.expedition.sign.x < 1280) {
      forks++
      const s = w.expedition.sign
      if (s.x > 0 && s.x < 1280) {
        if (forks % 2 === 0 || !w.click(Math.round(s.x), m.GROUND_Y - CROSSROADS.mainY - 6) || w.expedition.sign.turn === 0) w.swapDestination()
        want = w.expedition.state.destination
        swaps++
      }
    }
  }
  check('en 40 minutos se elige varias veces y siempre se explora lo elegido', swaps >= 4 && wrong === 0 && paid.length > swaps - 2 - lost && lost < swaps / 2, `${swaps} elecciones, ${paid.length} destinos, ${lost} perdidos, ${wrong} fallos`)

  // Guardado.
  {
    const y = new ExpeditionSystem(m.newExpeditionState(12), rngOf(3))
    y.resize(1280)
    y.reload()
    y.swapDestination()
    y.state.destPref = 'pit'
    y.tickPlaces(0.1)
    const raw = JSON.parse(JSON.stringify(y.saved))
    const again = new ExpeditionSystem(m.parseExpedition(raw), rngOf(9))
    again.resize(1280)
    again.reload()
    check('la elección y la preferencia se guardan', again.state.destination === y.state.destination && again.lair === again.site + 1 && again.state.destPref === 'pit' && again.toLair === y.toLair, `${again.toLair} / ${y.toLair}`)
    const odd = m.parseExpedition({ ...raw, destPref: 'luna' })
    const old = m.parseExpedition({ ...raw, destPref: undefined })
    const sea = m.parseExpedition({ ...raw, biome: 'coral_lagoon', destination: 'tower' })
    check('lo desconocido o de otra isla se descarta', odd.destPref === null && old.destPref === null && destinationAllowed(sea.destination, sea.biome))
  }
  check('el botín anunciado es el que se cobra', DESTINATION_KINDS.every((k) => { const l = w.expedition.destLoot(k, 1); return l.stone === DESTINATION.loot[k].stone && l.wood === DESTINATION.loot[k].wood && l.rations === DESTINATION.loot[k].rations }))
}

if (section('Viaje: el equipo anda de verdad y la guarida espera al final')) {
  const { JOURNEY, LANDMARK, LANDMARKS, LANDMARKS_PER_BIOME, LandmarkTrail, PLAYABLE_BIOMES, marchSeconds, marchAt } = m
  // La marcha: arranca y frena con suavidad y nunca va más deprisa que alguien a buen paso.
  {
    let ok = true
    let top = 0
    for (let ground = 20; ground <= 900; ground += 40) {
      const total = marchSeconds(ground)
      let was = 0
      for (let t = 0; t <= total + 1e-9; t += 1 / 60) {
        const at = marchAt(t, total)
        if (at < was - 1e-9 || at > 1 + 1e-9) ok = false
        top = Math.max(top, ((at - was) * ground) / (1 / 60))
        was = at
      }
      if (Math.abs(marchAt(total, total) - 1) > 1e-9 || marchAt(0, total) !== 0) ok = false
    }
    check('la marcha va de 0 a 1 sin retroceder y a paso de persona', ok && top <= JOURNEY.pace * 1.02, `${top.toFixed(1)} px/s`)
  }
  let seen = 0
  for (const width of [1280, 1920, 960]) {
    const w = newWorld(500 + width)
    w.skipOnboarding()
    w.resize(width)
    w.setMode('expedition')
    const x = w.expedition
    const dt = 1 / 30
    let now = NOW
    let early = 0
    let jump = 0
    let back = 0
    let fast = 0
    let runs = 0
    let lairAt6 = false
    let hike = 0
    let retreat = 0
    let out = 0
    let people = 0
    // Nadie se voltea de golpe: cambia de lado girando, y mientras gira no anda.
    const pose = new Map()
    let turns = 0
    let snaps = 0
    let slides = 0
    let row = 0
    let rows = 0
    let visits = 0
    const looked = new Set()
    let signs = 0
    let onSite = 0
    let drives = 0
    let ridden = 0
    let left = 0
    let top = 0
    let was = { d: x.distance, left: x.toLair, stage: x.state.stage, site: null, sx: 0, marks: new Map(), chase: false, riding: false, lair: x.lair }
    let age = 0
    for (let i = 0; i < 12 * 60 * 30; i++) {
      w.update(dt, (now += dt * 1000))
      if (i % 10 === 0) w.events.drain()
      const step = x.distance - was.d
      const s = x.state.stage
      // La guarida a la que se va; la que se acaba de explorar se queda en su sitio y se deja atrás.
      const lx = x.lairX(x.lair)
      if (!x.exploring && s >= 1 && s <= (width > 1600 ? 3 : 4) && lx < width) early++
      if (s === 6 && x.event.active && lx < width) lairAt6 = true
      // En vehículo se va más deprisa, y va todo el mundo dentro.
      const riding = x.leg.on && x.leg.ride
      if (x.leg.away && x.leg.loaded) { drives++; top = Math.max(top, x.flow / dt); if (w.cast.members.every((p) => p.aboard)) ridden++; else left++ }
      // En la Fiebre de Ámbar sí se corre: es una persecución.
      const chase = x.event.fever
      if (!chase && !was.chase && !riding && !was.riding) fast = Math.max(fast, x.flow / dt)
      // Lo que hay clavado en el suelo se mueve lo mismo que el suelo, ni más ni menos.
      for (const q of w.trail.spots) {
        if (!q.active) continue
        // Solo contra el fotograma anterior: al huir se desanda, y lo que ya se había quitado vuelve a ponerse.
        const old = was.marks.get(q.serial)
        if (old !== undefined && old.i === i - 1 && Math.abs(old.x - step - q.x) > 1e-6) jump++
        was.marks.set(q.serial, { x: q.x, i })
      }
      const e = x.event
      const key = e.site && x.hasEvent && x.state.stage === was.stage && !x.exploring ? `${s}|${x.state.eventsDone}` : null
      age = key !== null && key === was.site ? age + 1 : 0
      if (age > 3 && Math.abs(was.sx - step - e.x) > 1e-3) jump++
      if (x.state.stage < was.stage) runs++
      // Salvo huyendo de un cazador: entonces se da media vuelta a propósito.
      else if (x.toLair > was.left + 1 && x.lair === was.lair && x.stalk.phase !== 'flee') back++
      // El cartel nunca pisa un yacimiento.
      if (x.sign.x > x.teamFrontX && x.sign.x < width) {
        signs++
        const near = (at, n) => { for (let k = 0; k < n; k++) if (Math.abs(at + k * m.FIELD_STATIONS.siteGap * x.gapScale - x.sign.x) < 40) return true; return false }
        if ((x.hasEvent && e.site && !e.boss && near(e.x, x.waitingCount + 1)) || (x.ahead.on && x.ahead.site && !x.ahead.boss && near(x.ahead.x, x.ahead.n))) onSite++
      }
      for (const p of w.cast.members) {
        const old = pose.get(p.id)
        if (old && !p.aboard && !old.aboard && p.face !== old.face) { if (p.spin > 0) turns++; else if (w.crewScene.kind === old.kind) snaps++ }
        if (old && p.spin > 0 && old.spin > p.spin && Math.abs(p.speed) > m.CREW_STAGE.still && Math.abs(p.speed) > Math.abs(old.speed) + 0.01) slides++
        pose.set(p.id, { face: p.face, aboard: p.aboard, spin: p.spin, speed: p.speed, kind: w.crewScene.kind })
      }
      // La gente.
      if (w.crewScene.kind === 'march' && x.moving) {
        let lo = Infinity
        let hi = -Infinity
        for (const p of w.cast.members) {
          people++
          if (p.x < 0 || p.x > width) out++
          if (p.move === 'hike' || p.move === 'walk') { hike++; if (p.face < 0) retreat++ }
          lo = Math.min(lo, p.z)
          hi = Math.max(hi, p.z)
          if (p.looked >= 0 && !looked.has(`${p.id}${p.looked}`)) { looked.add(`${p.id}${p.looked}`); visits++ }
        }
        rows++
        if (hi - lo < 3) row++
      }
      was = { d: x.distance, left: x.toLair, stage: x.state.stage, site: key, sx: e.x, marks: was.marks, chase, riding, lair: x.lair }
    }
    check(`${width} px: la guarida no se ve hasta que el equipo se acerca`, early === 0 && runs >= 3, `${early} fotogramas, ${runs} expediciones`)
    check(`${width} px: y sí en el Hito Apex`, lairAt6)
    check(`${width} px: todo lo clavado en el suelo se mueve con él`, jump === 0, `${jump} saltos`)
    check(`${width} px: los metros hasta la guarida solo bajan`, back === 0, `${back}`)
    check(`${width} px: el encuadre no corre`, fast <= JOURNEY.pace * 1.05, `${fast.toFixed(1)} px/s`)
    check(`${width} px: el tramo largo se hace en el vehículo, con todos dentro y sin correr`, drives > 100 && left === 0 && ridden === drives && top <= JOURNEY.drive.pace * 1.05, `${ridden} de ${drives} fotogramas, ${top.toFixed(0)} px/s`)
    check(`${width} px: el equipo camina hacia delante`, hike > people * 0.5 && retreat < hike * 0.03, `${hike} de ${people} andando, ${retreat} hacia atrás`)
    check(`${width} px: la gente se da la vuelta, nadie se voltea de golpe`, turns > 40 && snaps === 0 && slides === 0, `${turns} giros, ${snaps} de golpe, ${slides} andando`)
    check(`${width} px: nadie se queda fuera de la vista ni van en fila`, out < people * 0.02 && row < rows * 0.1, `${out} fuera, ${row} de ${rows} en fila`)
    check(`${width} px: el cartel no pisa ningún yacimiento`, signs > 100 && onSite === 0, `${onSite} de ${signs}`)
    // Cuántas veces depende mucho de lo que haya por el camino: se mira en los tres mundos juntos.
    check(`${width} px: hay quien se acerca a mirar los parajes`, visits >= 2, `${visits}`)
    seen += visits
  }
  check('y entre los tres mundos, a menudo', seen >= 13, `${seen}`)
  // La torreta: se planta donde haga falta y la gente se aparta de delante.
  {
    let covered = 0
    let seen = 0
    let moved = 0
    for (const seed of [3, 14, 41]) {
      const w = new m.GameWorld({ rng: m.mulberry(seed), hourNow: () => 12 })
      w.skipOnboarding()
      w.setMode('expedition')
      let now = Date.UTC(2026, 5, 15, 12)
      let since = 0
      for (let i = 0; i < 30 * 60 * 10; i++) {
        // Un Hito tras otro: es donde la gente se planta delante del animal.
        if (i % 1350 === 0) w.expedition.restart(m.COMBAT.waves)
        w.update(1 / 30, (now += 1000 / 30), true)
        if (i % 30 === 0) { w.events.drain(); w.activityPulse() }
        const x = w.expedition
        const e = x.event
        if (e.active && e.kind === 'encounter' && x.squad.turret <= 0 && i % 90 === 0) x.squad.deployTurret(1)
        const up = w.crewScene.post >= 0 && w.crewScene.kind === 'field'
        since = up ? since + 1 / 30 : 0
        if (since === 0) continue
        const near = w.cast.members.some((p) => !p.aboard && p.arrived && Math.abs(p.x - w.turretX) < 22)
        if (since < 0.1 && near) moved++
        // Lo que tarda en enterarse y dar unos pasos.
        if (since > 5) { seen++; if (near) covered++ }
      }
    }
    check('nadie se queda delante de la torreta desplegada', seen > 300 && moved > 0 && covered < seen * 0.03, `${covered} de ${seen} fotogramas; ${moved} veces hubo que apartarse`)
  }
  // Parajes: los de cada isla, y el recorrido que se hace ante ellos.
  {
    const sea = new Set(m.SEA_BIOMES.flatMap((b) => LANDMARKS[b]))
    check('cada isla tiene seis parajes distintos, y los del mar solo están en el mar', PLAYABLE_BIOMES.every((b) => LANDMARKS[b].length === LANDMARKS_PER_BIOME && new Set(LANDMARKS[b]).size === LANDMARKS_PER_BIOME && (m.isSea(b) || LANDMARKS[b].every((k) => !sea.has(k)))))
    let bad = ''
    for (const b of PLAYABLE_BIOMES) {
      const isle = m.islandOf(b, 77)
      const tr = new LandmarkTrail()
      const met = []
      let d = m.ISLAND_LENGTH * 50
      // Una vuelta entera a la isla, a paso de vehículo.
      for (; d < m.ISLAND_LENGTH * 51; d += 7) {
        const q = tr.update(isle, d, 0, 1280, 420)
        if (q) met.push(q.serial)
        for (const o of tr.spots) if (o.active && Math.abs(m.around(d + o.x, isle.sight(o.serial).x)) > 1e-6) bad ||= `${b}: ${o.kind} se mueve`
      }
      if (met.length !== isle.marks.length + 1 || new Set(met).size !== met.length) bad ||= `${b}: ${met.length} de ${isle.marks.length + 1}`
    }
    check('en una vuelta a la isla se pasa una vez por cada paraje y por la maravilla, siempre en su sitio', bad === '', bad)
  }
  // Descubrirlos, estudiarlos y guardarlos.
  {
    const w = newWorld(61)
    w.skipOnboarding()
    w.resize(1280)
    w.setMode('expedition')
    w.update(0.1, NOW)
    const b = w.expedition.biome
    const spot = (bit) => ({ active: true, kind: LANDMARKS[b][bit], bit, x: 600, w: 240, fade: 1, serial: 900 + bit, passed: true, studied: false })
    const dna = () => Object.values(w.incubator.state.dna).reduce((n, v) => n + (v ?? 0), 0)
    let d0 = dna()
    let f0 = w.funds
    w.meetLandmark(spot(0))
    check('descubrir un paraje: Atlas, ADN y fondos', w.atlas.landmarks(b) === 1 && dna() - d0 === LANDMARK.foundDna && w.funds > f0, `${dna() - d0} ADN`)
    d0 = dna()
    w.meetLandmark(spot(0))
    check('volver a pasar da menos y no cuenta dos veces', w.atlas.landmarks(b) === 1 && dna() - d0 === LANDMARK.dna)
    for (const k of [1, 2, 3, 4]) w.meetLandmark(spot(k))
    d0 = dna()
    w.meetLandmark(spot(5))
    check('los seis de la isla: premio extra', w.atlas.landmarks(b) === 6 && dna() - d0 === LANDMARK.foundDna + LANDMARK.setDna, `${dna() - d0} ADN`)
    // Clic: solo el distintivo, una vez.
    const q = w.trail.spots[0]
    Object.assign(q, spot(1), { x: 1000 - 120 })
    for (const o of w.trail.spots) if (o !== q) o.active = false
    const y = m.GROUND_Y - LANDMARK.pinY
    w.expedition.sign.x = -9999
    const hit = w.targetAt(1000, y)
    d0 = dna()
    const first = w.click(1000, y)
    const gain = dna() - d0
    check('estudiar un paraje se paga una sola vez', hit === q && first && q.studied && gain === LANDMARK.dna * LANDMARK.study && w.targetAt(1000, y) === null, `${gain} ADN`)
    q.studied = false
    check('el distintivo se aparta del cartel', LandmarkTrail.pinX(q, NaN) === 1000 && LandmarkTrail.pinX(q, 1010) === 1010 - LANDMARK.pinSign && LandmarkTrail.pinX(q, 990) === 990 + LANDMARK.pinSign && LandmarkTrail.pinX(q, 700) === 1000)
    check('fuera del distintivo el ratón pasa de largo', w.targetAt(1000 + 40, m.GROUND_Y - 30) !== q && w.targetAt(1000 + LANDMARK.pin, y) !== q)
    w.settings = { ...w.settings, sceneryMode: 'subtle' }
    const shy = w.targetAt(1000, y)
    w.settings = { ...w.settings, sceneryMode: 'full', viewMode: 'focus' }
    check('sin paisaje o en Enfoque no se ven ni se tocan', shy !== q && w.targetAt(1000, y) !== q)
    w.settings = { ...w.settings, viewMode: 'full' }
    // Guardado.
    const raw = JSON.parse(saveText(w))
    const back = parseSaveText(JSON.stringify(raw)).atlas
    check('lo descubierto se guarda', back.landmarks[b] === 63)
    delete raw.atlas.landmarks
    const old = parseSaveText(JSON.stringify(raw)).atlas
    raw.atlas.landmarks = { [b]: 1e9, amber_canyon: -4, tar_marsh: 'x', luna: 3 }
    const odd = parseSaveText(JSON.stringify(raw)).atlas
    check('partida anterior o dañada: parajes a cero o dentro de sus límites', PLAYABLE_BIOMES.every((k) => old.landmarks[k] === 0 && odd.landmarks[k] >= 0 && odd.landmarks[k] <= 63), JSON.stringify(odd.landmarks))
    for (const k of Object.keys(w.expedition.state.completed)) w.expedition.state.completed[k] = 40
    w.setBiome('coral_lagoon')
    w.update(0.1, NOW + 100)
    check('otra isla, otro camino', w.expedition.biome === 'coral_lagoon' && w.trail.spots.every((o) => !o.active || o.kind === m.WONDERS.coral_lagoon || LANDMARKS.coral_lagoon.includes(o.kind)))
  }
}

if (section('Isla continua: el mundo sale de la semilla y cada cosa tiene su sitio')) {
  const { Island, islandOf, ISLAND, ISLAND_LENGTH, around, nearest, mod, ringOf, lairsOf, seedFrom, newSeed, PLAYABLE_BIOMES, LANDMARK, LANDMARKS, DESTINATION, FIELD_STATIONS, SPECIES, livesIn, destinationAllowed, ExpeditionSystem } = m
  const print = (i) => JSON.stringify([i.marks, i.terrain, i.herds, i.mineX, i.seed, [0, 1, 2, 3, 4, 5].map((n) => [i.lairKind(n), i.lairAt(n), [1, 2, 3, 4, 5].map((s) => i.siteAt(n, s))])])
  check('la misma semilla da siempre la misma isla', PLAYABLE_BIOMES.every((b) => print(new Island(b, 2024)) === print(new Island(b, 2024))))
  check('otra semilla, otra isla; y cada isla del archipiélago, la suya', new Set(Array.from({ length: 60 }, (_, k) => print(new Island('fern_valley', k)))).size === 60 && new Set(PLAYABLE_BIOMES.map((b) => new Island(b, 5).seed)).size === PLAYABLE_BIOMES.length)
  let bad = ''
  let marks = 0
  let n0 = 0
  const spread = new Set()
  for (const b of PLAYABLE_BIOMES) for (let seed = 0; seed < 150; seed++) {
    const i = new Island(b, seed * 7919 + 3)
    const fail = (why) => { bad ||= `${b} ${seed}: ${why}` }
    const kinds = [0, 1, 2, 3, 4, 5].map((n) => i.lairKind(n))
    if (!kinds.every((k) => destinationAllowed(k, b))) fail('guarida de otro sitio')
    if (kinds.some((k, n) => k === kinds[(n + 1) % 6])) fail('dos guaridas iguales seguidas')
    if (new Set(kinds).size !== Math.min(6, lairsOf(b).length)) fail('faltan guaridas')
    const blocks = [[i.harborX, i.harborX + ISLAND.harbor.w, 'embarcadero'], [i.mineX - ISLAND.mine.w / 2, i.mineX + ISLAND.mine.w / 2, 'mina']]
    for (let n = 0; n < 6; n++) {
      blocks.push([i.lairAt(n), i.lairAt(n) + DESTINATION.span[kinds[n]], 'guarida'])
      if (i.lairAt(n + 1) - i.lairAt(n) < 4500) fail('guaridas juntas')
      const at = [1, 2, 3, 4, 5].map((s) => i.siteAt(n, s))
      if (at.some((x, k) => k > 0 && x - at[k - 1] < 150)) fail('estaciones juntas')
      const before = i.lairAt(n - 1) + DESTINATION.span[i.lairKind(n - 1)]
      if (at[0] < before - 100 || at[4] > i.lairAt(n) - 380) fail('estación sobre una guarida')
    }
    for (let k = 0; k < blocks.length; k++) for (let j = k + 1; j < blocks.length; j++) if (blocks[k][0] < blocks[j][1] && blocks[j][0] < blocks[k][1]) fail(`${blocks[k][2]} y ${blocks[j][2]}`)
    if (new Set(i.marks.map((q) => q.kind)).size !== 6 || !i.marks.every((q) => LANDMARKS[b][q.bit] === q.kind)) fail('parajes')
    i.marks.forEach((q, k) => {
      if (k > 0 && q.x - i.marks[k - 1].x - i.marks[k - 1].w < LANDMARK.gap[0] - 3) fail('parajes juntos')
      if (q.kind === i.marks[k - 1]?.kind) fail('paraje repetido')
      for (const [from, to, what] of blocks) if (q.x < to && q.x + q.w > from) fail(`paraje sobre ${what}`)
      for (let n = 0; n < 6; n++) { const s = i.signAt(n, FIELD_STATIONS.siteGap); if (q.x < s && q.x + q.w > s) fail('paraje sobre el cartel') }
      for (const h of i.herds) if (q.x < h.x + 100 && q.x + q.w > h.x - 100) fail('paraje en la pradera')
    })
    marks += i.marks.length
    n0++
    for (const q of i.terrain) for (const [from, to, what] of blocks) if (q.x > from && q.x < to) fail(`${q.kind} sobre ${what}`)
    if (!i.herds.every((h) => { const s = SPECIES[h.species]; return livesIn(s, b) && s.diet === (m.isSea(b) ? 'swimmer' : 'herbivore') })) fail('manada de otro sitio')
    if (i.herds.length !== 6) fail('manadas')
    spread.add(i.mineRegion)
    if (i.mineRegion < 1 || i.mineX < i.siteAt(i.mineRegion, 3) || i.mineX > i.siteAt(i.mineRegion, 4)) fail('mina fuera de su tramo')
  }
  check('2.100 islas: cada guarida, estación, paraje y manada en su sitio y sin pisarse', bad === '', bad)
  check('hay un paraje cada pocos pasos y la mina cambia de región', marks / n0 > 30 && spread.size === 5, `${(marks / n0).toFixed(1)} parajes por isla`)
  check('la isla se cierra sobre sí misma', around(ISLAND_LENGTH - 10, 10) === 20 && around(10, ISLAND_LENGTH - 10) === -20 && nearest(50, ISLAND_LENGTH * 3 + 20) === ISLAND_LENGTH * 3 + 50 && mod(-5, 100) === 95 && ringOf(-1) === 5 && ringOf(613) === 1)
  check('la semilla se escribe como número o como texto', seedFrom('12345') === 12345 && seedFrom(' ámbar ') === seedFrom('Ámbar') && seedFrom('ámbar') !== seedFrom('resina') && seedFrom('   ') === null && [seedFrom('99999999999'), seedFrom('-4'), newSeed(rngOf(4))].every((v) => Number.isInteger(v) && v >= 0 && v <= 4294967295))

  // Una expedición real: las guaridas llegan en orden y se quedan donde están.
  const world = (seed, opts = {}) => {
    const w = newWorld(900 + seed)
    w.skipOnboarding()
    w.resize(1280)
    w.setMode('expedition')
    Object.assign(w.expedition.state, { seed, ...opts })
    w.expedition.arrive()
    return w
  }
  const run = (w, seconds, each = () => false, dt = 1 / 20) => {
    for (let i = 0; i < seconds / dt; i++) {
      w.now = (w.now ?? NOW) + dt * 1000
      w.update(dt, w.now)
      if (i % 10 === 0) w.events.drain()
      if (each(w)) return true
    }
    return false
  }
  {
    const w = world(31)
    const x = w.expedition
    check('se desembarca en el embarcadero', Math.abs(x.pos % ISLAND_LENGTH - ISLAND.harbor.stand) < 1 && x.site % 6 === 0)
    const seen = []
    let far = 0
    let was = x.distance
    run(w, 1500, () => {
      far = Math.max(far, Math.abs(x.distance - was))
      was = x.distance
      if (x.exploring && seen.at(-1) !== x.explored) seen.push(x.explored)
      return seen.length >= 4
    })
    check('las guaridas se exploran en el orden de la isla', seen.length >= 3 && seen.every((n, k) => k === 0 || n - seen[k - 1] >= 1 && n - seen[k - 1] <= 2), seen.map((n) => n % 6).join())
    check('el mundo nunca pega un salto', far <= Math.max(m.JOURNEY.drive.pace, m.STALK.flee.pace) / 20 + 1, `${far.toFixed(1)} px`)
    check('la isla recuerda lo explorado', x.isCleared(seen.at(-2)))
    // Guardar y volver: en el mismo sitio de la misma isla.
    const back = parseSaveText(saveText(w)).expedition
    const y = new ExpeditionSystem(back, rngOf(5))
    y.resize(1280)
    y.reload()
    check('al volver, el equipo está donde estaba', back.seed === 31 && Math.abs(around(y.pos, x.pos)) < 1 && back.cleared === x.state.cleared, `${around(y.pos, x.pos)}`)
    const old = JSON.parse(saveText(w))
    for (const k of ['seed', 'pos', 'cleared']) delete old.expedition[k]
    const a = parseSaveText(JSON.stringify(old)).expedition
    const b = parseSaveText(JSON.stringify(old)).expedition
    check('una partida de antes recibe su mundo, siempre el mismo', a.seed === b.seed && Number.isInteger(a.seed) && a.pos === -1 && a.cleared === 0)
    Object.assign(old.expedition, { seed: 'luna', pos: 1e9, cleared: 4096 })
    const c = parseSaveText(JSON.stringify(old)).expedition
    check('una semilla o un sitio imposibles se corrigen', Number.isInteger(c.seed) && c.pos === -1 && c.cleared <= 63)
  }
  // Encargos: ir a un paraje hacia el oeste, al embarcadero y a otra guarida.
  {
    const w = world(8)
    const x = w.expedition
    run(w, 200, () => x.state.stage >= 3 && x.event.active)
    const far = x.island.marks.findIndex((q) => q.x > x.pos % ISLAND_LENGTH + 6000)
    const q = x.island.marks[far]
    const dna = () => Object.values(w.incubator.state.dna).reduce((n, v) => n + (v ?? 0), 0)
    w.view.look(q.x + q.w / 2, x.distance, 1280)
    run(w, 3)
    const at = x.distance + w.view.px + 640
    check('la vista va adonde se le pide y el equipo no se entera', w.view.away && Math.abs(around(at, q.x + q.w / 2)) < 3 && !x.trip.on, `${around(at, q.x + q.w / 2).toFixed(1)}`)
    check('lejos del equipo solo se tocan los sitios de la isla', w.targetAt(640, m.GROUND_Y - 30) === 'place' && w.place.kind === 'mark' && w.place.ref === far && w.isInteractiveAt(640, m.GROUND_Y - 30) && !w.isInteractiveAt(640, 4))
    w.click(640, m.GROUND_Y - 30)
    check('un clic manda allí al equipo y la vista vuelve con él', x.trip.on && x.trip.kind === 'mark' && x.trip.ref === far)
    let rode = 0
    let aboard = 0
    const got = run(w, 120, () => {
      if (x.leg.away && x.leg.loaded) { rode++; if (w.cast.members.every((p) => p.aboard)) aboard++ }
      return x.trip.there
    })
    const spot = w.trail.spots.find((o) => o.serial === far)
    check('se va en el vehículo, con todos dentro', got && rode > 100 && aboard === rode && !w.view.away, `${aboard}/${rode}`)
    check('y al llegar se estudia', spot.studied && Math.abs(around(x.pos, q.x + q.w * LANDMARK.stand)) < 8, `${around(x.pos, q.x + q.w * LANDMARK.stand).toFixed(1)}`)
    const d0 = dna()
    check('después se sigue explorando desde ahí, hacia delante', run(w, 90, () => !x.trip.on && x.event.active) && x.placeOf(x.state.stage) >= x.pos - 60 && dna() >= d0)
    // Hacia el oeste.
    const from = x.pos
    x.squad.hp = 20
    w.view.look(x.island.harborX + 100, x.distance, 1280)
    run(w, 3)
    w.orderHere()
    let west = 0
    // La vuelta del vehículo: ángulo a ángulo, con todos dentro, y mirando otra vez al este antes de que baje nadie.
    const turn = { was: x.leg.yaw, jump: 0, out: 0, west: 0, east: 0, foot: 0 }
    run(w, 160, () => {
      if (x.leg.rolling && x.leg.facing < 0) west++
      const yaw = x.leg.yaw
      turn.jump = Math.max(turn.jump, Math.abs(yaw - turn.was))
      if (yaw > turn.was) turn.west++
      if (yaw < turn.was) turn.east++
      const inside = w.cast.members.every((p) => p.aboard)
      if (yaw > 0 && yaw < 1 && !inside) turn.out++
      if (yaw > 0 && w.cast.members.some((p) => !p.aboard)) turn.foot++
      turn.was = yaw
      return x.trip.there
    })
    check('también se vuelve sobre los pasos: el vehículo da la vuelta', x.trip.kind === 'harbor' && west > 60 && x.pos < from, `${west}`)
    const steps = m.JOURNEY.drive.turn / 0.05
    check('el vehículo se vuelve poco a poco, a la ida y al llegar', turn.jump < 0.06 && turn.west >= steps * 0.8 && turn.east >= steps * 0.8 && x.leg.yaw === 0, `salto ${turn.jump.toFixed(3)}, ${turn.west} y ${turn.east} pasos`)
    check('mientras da la vuelta van todos dentro', turn.out === 0 && turn.foot === 0, `${turn.out}/${turn.foot}`)
    run(w, 0.2)
    check('en el embarcadero se recuperan las fuerzas', x.squad.hp > x.squad.stats.maxHp * 0.95, `${x.squad.hp}`)
    // Otra guarida.
    run(w, 20)
    const ring = (x.site + 3) % 6
    check('a una guarida se llega por sus estaciones', x.goToLair(ring) && ringOf(x.lair) === ring && x.state.destination === x.island.lairKind(ring))
    check('y es la que se explora', run(w, 700, () => x.exploring) && ringOf(x.explored) === ring)
    // Dejar un encargo a medias.
    run(w, 20)
    x.visit('ground', x.pos + 5000)
    run(w, 14)
    const mid = x.pos
    w.cancelOrder()
    check('un encargo se puede dejar a medias', run(w, 90, () => !x.leg.on && x.event.active) && !x.trip.on && x.pos >= mid - 5)
    x.event.fever = true
    check('en plena Fiebre de Ámbar no se aceptan encargos', !x.canOrder && !x.visit('harbor', 0) && !x.goToLair(0))
  }
  // La vista libre.
  {
    const V = m.ISLAND_VIEW
    const v = new m.IslandView()
    const d = ISLAND_LENGTH * 100 + 500
    v.step(1, d, 1280)
    for (let i = 0; i < 60; i++) v.update(0.05, d, 1280)
    check('una flecha da una zancada', Math.abs(v.off - 1280 * V.stride) < 1, `${v.off}`)
    v.update(0.05, d + 300, 1280)
    check('la vista se queda en el terreno aunque el equipo ande', Math.abs(v.off - (1280 * V.stride - 300)) < 1)
    v.push(-1, d)
    for (let i = 0; i < 40; i++) v.update(0.05, d, 1280)
    v.push(0, d)
    let top = 0
    for (let i = 0; i < 40; i++) { const w0 = v.off; v.update(0.05, d, 1280); top = Math.max(top, Math.abs(v.off - w0) / 0.05) }
    check('mantenida, corre con suavidad y frena al soltarla', v.off < 0 && top < V.run && v.drive === 0, `${top.toFixed(0)} px/s`)
    v.set(ISLAND_LENGTH - 300, d, 1280)
    check('da la vuelta por el lado corto', v.off < 0 && v.off > -2200, `${v.off}`)
    const jumps = v.jumps
    v.look(14000, d, 1280)
    check('a un sitio lejano se va con un fundido', v.jumps === jumps + 1)
    for (let i = 0; i < (V.idle + 6) / 0.05; i++) v.update(0.05, d, 1280)
    check('sin tocarla, vuelve sola con el equipo', !v.away && v.off === 0)
  }
  // Mundo nuevo.
  {
    const w = world(4)
    const x = w.expedition
    run(w, 200, () => x.state.stage >= 2 && x.event.active)
    const lv = { ...x.state.level }
    const was = x.island
    check('cambiar de semilla cambia la isla y se desembarca otra vez', x.setSeed(5) && x.island !== was && Math.abs(x.pos % ISLAND_LENGTH - ISLAND.harbor.stand) < 1 && x.state.cleared === 0 && JSON.stringify(x.state.level) === JSON.stringify(lv))
    check('volver a la de antes es volver al mismo mundo', !x.setSeed(5) && x.setSeed(4) && print(x.island) === print(was) && islandOf(x.biome, 4) === x.island)
  }
}

if (section('Tamaño de la franja: medidas, guardado y nitidez')) {
  const { STRIP_SIZES, STRIP_HEIGHTS, DEFAULT_STRIP, windowHeight, sanitizeWindowPrefs, isTrayPref, parseSettings, WINDOW_PROFILES, profileOf, densityFor } = m
  check('cinco tamaños, de menor a mayor', STRIP_SIZES.map((id) => STRIP_HEIGHTS[id]).join() === '48,96,140,175,210')
  check('de serie, la franja grande', DEFAULT_STRIP === 'large' && parseSettings({}).strip === 'large' && sanitizeWindowPrefs(null).strip === 'large')
  check('quien tenía la franja compacta la conserva', parseSettings({ compact: true }).strip === 'compact' && sanitizeWindowPrefs({ compact: true }).strip === 'compact')
  check('quien no la tenía estrena la grande', parseSettings({ compact: false }).strip === 'large')
  check('el tamaño elegido manda sobre el ajuste antiguo', parseSettings({ compact: true, strip: 'huge' }).strip === 'huge')
  check('un tamaño roto vuelve al de serie', ['toString', 'xl', 210, null, {}].every((v) => parseSettings({ strip: v }).strip === 'large'))
  for (const id of STRIP_SIZES) {
    const back = parseSettings(JSON.parse(JSON.stringify(parseSettings({ strip: id }))))
    check(`${id}: se guarda, llega a la ventana y deja sitio al panel`, back.strip === id && windowHeight(sanitizeWindowPrefs({ strip: id, uiScale: 1.5 })) === STRIP_HEIGHTS[id] + 420)
    check(`${id}: se puede elegir desde la bandeja`, isTrayPref({ kind: 'strip', value: id }))
  }
  check('la bandeja no acepta tamaños inventados', !isTrayPref({ kind: 'strip', value: 'enorme' }) && !isTrayPref({ kind: 'strip', value: true }) && !isTrayPref({ kind: 'compact', value: true }))
  check('cada perfil de ventana se reconoce a sí mismo', Object.entries(WINDOW_PROFILES).every(([id, p]) => profileOf({ ...parseSettings({}), ...p }) === id))
  // Píxeles enteros por píxel del juego: 1 si la franja mide 140 o menos, 2 si mide más (también con la pantalla al 125 o 150 %).
  check('densidad entera y suficiente', densityFor(96) === 1 && densityFor(140) === 1 && densityFor(175) === 2 && densityFor(210) === 2 && densityFor(140 * 1.25) === 2 && densityFor(210 * 2) === 2)
}

if (section('Modo Esquina: ventana, equipo a la vista, mina, cielo y franja completa como siempre')) {
  const { overlayBounds, windowHeight, WINDOW_ANCHORS, STRIP_SIZES, STRIP_HEIGHTS, CORNER_SCENE, CORNER_PANEL, sanitizeWindowPrefs, isTrayPref, parseSettings, ANCHORS, WAVE_VIEW, TEAM_LAYOUT, VEHICLE_GAP, FIELD_PROPS, PET_IDS } = m
  const CORNERS = ['cornerLeft', 'cornerRight']
  // La ventana.
  const areas = [{ x: 0, y: 0, width: 1920, height: 1032 }, { x: 0, y: 0, width: 1280, height: 680 }, { x: -2560, y: 40, width: 2560, height: 1400 }, { x: 60, y: 0, width: 1306, height: 768 }, { x: 0, y: 0, width: 500, height: 900 }]
  const all = areas.flatMap((area) => WINDOW_ANCHORS.flatMap((anchor) => STRIP_SIZES.flatMap((strip) => [1, 1.25, 1.5].flatMap((uiScale) => ['bottom', 'top'].map((edge) => {
    const p = sanitizeWindowPrefs({ anchor, strip, uiScale, edge })
    return { p, area, b: overlayBounds(p, area) }
  })))))
  const inside = ({ p, area, b }) => (b.x >= area.x && b.x + b.width <= area.x + area.width && b.height === windowHeight(p) && (p.edge === 'top' ? b.y === area.y : b.y + b.height === area.y + area.height))
  check(`la ventana queda dentro de la pantalla y pegada a su borde (${all.length} casos)`, all.every(inside))
  const right = (a) => a === 'right' || a === 'cornerRight'
  check('cada una, a su lado', all.every(({ p, area, b }) => p.anchor === 'center' ? Math.abs(b.x - area.x - (area.width - b.width) / 2) <= 1 : right(p.anchor) ? b.x + b.width === area.x + area.width : b.x === area.x))
  const was = (a, w) => Math.min(w, a === 'full' ? w : Math.max(640, Math.round(a === 'center' ? w * 0.6 : w / 2)))
  check('la franja completa, las mitades y el centro miden lo de siempre', all.every(({ p, area, b }) => CORNERS.includes(p.anchor) || b.width === was(p.anchor, area.width)))
  const corner = all.filter(({ p }) => CORNERS.includes(p.anchor))
  check('en la esquina caben la Tableta y una escena entera', corner.every(({ p, area, b }) => b.width === area.width || (b.width >= CORNER_PANEL * p.uiScale && (b.width * 140) / STRIP_HEIGHTS[p.strip] >= CORNER_SCENE - 1)))
  check('a escala 100 %: 376 (también la cinta), 480, 600 y 720 px de ancho', STRIP_SIZES.map((strip) => overlayBounds(sanitizeWindowPrefs({ anchor: 'cornerRight', strip }), areas[0]).width).join() === '376,376,480,600,720')
  // El ajuste.
  check('se guarda, llega a la ventana y se elige desde la bandeja', CORNERS.every((a) => ANCHORS.includes(a) && parseSettings(JSON.parse(JSON.stringify(parseSettings({ anchor: a })))).anchor === a && sanitizeWindowPrefs({ anchor: a }).anchor === a && isTrayPref({ kind: 'anchor', value: a })))
  check('de serie, la franja completa; uno inventado vuelve a ella', parseSettings({}).anchor === 'full' && ['corner', 'esquina', 4, null].every((a) => parseSettings({ anchor: a }).anchor === 'full' && sanitizeWindowPrefs({ anchor: a }).anchor === 'full' && !isTrayPref({ kind: 'anchor', value: a })))
  // El equipo, el todoterreno y la mascota.
  const small = [480, 548, 564, 600, 640, 720]
  {
    const w = newWorld(3)
    for (const id of PET_IDS) w.album.state.entries[id].rescued = 1
    const bad = []
    for (const width of small) for (const pet of [null, ...PET_IDS]) {
      w.resize(width)
      w.update(0.05)
      w.setPet(pet)
      const left = w.vehicleHome - VEHICLE_GAP - FIELD_PROPS.jeep.w
      if (left < 8) bad.push(`${width}/${pet}: vehículo en ${left}`)
      if (w.specialistX(5) < TEAM_LAYOUT.hitWidth / 2 || w.specialistX(0) > width * 0.55) bad.push(`${width}/${pet}: fila ${w.specialistX(5)}–${w.specialistX(0)}`)
      if (pet && w.petX < 12) bad.push(`${width}/${pet}: mascota en ${w.petX}`)
    }
    check('en una ventana pequeña se ven enteros el vehículo, la fila y la mascota', bad.length === 0, bad.join('; '))
    const moved = []
    for (const width of [980, 1100, 1280, 1536, 1920, 2560, 3440]) for (const pet of [null, ...PET_IDS]) {
      w.resize(width)
      w.setPet(pet)
      const front = Math.round(Math.min(WAVE_VIEW.frontMax, Math.max(WAVE_VIEW.frontMin, width * WAVE_VIEW.frontRatio)))
      if (w.expedition.teamFrontX !== front || w.vehicleHome !== w.specialistX(5) - (pet ? m.PETS[pet].room : 0)) moved.push(`${width}/${pet}`)
    }
    check('en la franja completa, cada cual donde estaba', moved.length === 0, moved.join('; '))
  }
  // Media hora en la ventana más pequeña: el trabajo queda a la vista y la expedición avanza igual.
  const play = (width, seconds, each) => {
    const w = newWorld(77)
    w.skipOnboarding()
    w.resize(width)
    w.setMode('expedition')
    let now = NOW
    for (let i = 0; i < seconds * 20; i++) {
      now += 50
      w.presence.seen?.()
      w.update(0.05, now)
      if (i % 10 === 0) w.events.drain()
      each(w)
    }
    return w
  }
  {
    let at = 0, seen = 0, people = 0, out = 0
    const w = play(CORNER_SCENE, 1500, (w) => {
      const e = w.expedition
      // Siguiendo un rastro el animal aún no se ve: de eso se trata («El Acecho» lo comprueba desde el puesto).
      const tracking = e.stalk.phase === 'trail' || e.stalk.phase === 'creep'
      if (e.phase !== 'walk' && e.hasEvent && e.event.active && !tracking) {
        at++
        if (e.event.x > 40 && e.event.x < CORNER_SCENE - 30) seen++
      }
      if (w.mineVisit.on || w.skyVisit.on || w.view.away) return
      for (const p of w.cast.members) if (!p.aboard) {
        people++
        if (p.x < 0 || p.x > CORNER_SCENE) out++
      }
    })
    const wide = play(1280, 1500, () => undefined)
    check(`lo que se estudia queda a la vista (${Math.round((100 * seen) / Math.max(1, at))} % del tiempo)`, at > 500 && seen / at > 0.97)
    check(`y la gente también (${(100 - (100 * out) / Math.max(1, people)).toFixed(1)} %)`, people > 5000 && out / people < 0.12)
    const done = (x) => m.totalCompleted(x.expedition.state) * 6 + x.expedition.state.stage
    check(`avanza como en la franja completa (${done(w)} y ${done(wide)} etapas)`, done(w) >= done(wide) * 0.7 && done(w) <= done(wide) * 1.4)
  }
  // Mina y cielo: quienes trabajan, dentro de la ventana.
  for (const [name, order, key] of [['mina', 'orderMine', 'mineVisit'], ['cielo', 'orderSky', 'skyVisit']]) {
    let n = 0, out = 0
    play(CORNER_SCENE, 520, (w) => {
      const v = w[key]
      if (!v.on && !w.expedition.trip.on) w[order]()
      if (v.phase !== 'work') return
      for (const p of v.crew.members) if (!p.aboard) {
        n++
        const x = p.x - v.view.px
        if (x < 0 || x > CORNER_SCENE) out++
      }
    })
    check(`${name}: la gente trabaja a la vista (${(100 - (100 * out) / Math.max(1, n)).toFixed(1)} %)`, n > 3000 && out / n < (key === 'mineVisit' ? 0.03 : 0.2))
  }
}

if (section('La mina: terreno por semilla, excavación, visita, herramientas y guardado')) {
  const { MINE, MINE_COLS, MINE_TILES, MineField, newMineIsle, mineIndex, colOf, rowOf, topRow, floorRow, floorY, galleryOf, ORE, AMBER_VEIN, BONE, PLAIN, MINERAL_IDS, MINERAL_TIER, BIOME_MINERALS, MINE_TOOLS, PLAYABLE_BIOMES, toolCost, stock, parseMine, saveMine, newMineState, TILE = MINE.tile } = m
  // Minerales.
  check('quince minerales de tres categorías, todos en alguna isla', MINERAL_IDS.length === 15 && new Set(MINERAL_IDS).size === 15 && [0, 1, 2].every((q) => MINERAL_IDS.filter((id) => MINERAL_TIER[id] === q).length >= 3) && MINERAL_IDS.every((id) => PLAYABLE_BIOMES.some((b) => BIOME_MINERALS[b].includes(id))))
  check('cada isla tiene cinco: dos comunes, dos raros y uno precioso', PLAYABLE_BIOMES.every((b) => BIOME_MINERALS[b].map((id) => MINERAL_TIER[id]).join() === '0,0,1,1,2' && new Set(BIOME_MINERALS[b]).size === 5))
  // El terreno.
  const print = (f) => JSON.stringify([[...f.rock], [...f.what], [...f.room], f.caves, f.bones])
  check('la misma semilla da la misma mina; otra, otra', print(new MineField('fern_valley', newMineIsle(77))) === print(new MineField('fern_valley', newMineIsle(77))) && print(new MineField('fern_valley', newMineIsle(77))) !== print(new MineField('fern_valley', newMineIsle(78))))
  check('agotada, la nueva veta de la misma isla es otra mina', print(new MineField('fern_valley', newMineIsle(77, 0))) !== print(new MineField('fern_valley', newMineIsle(77, 1))))
  let bad = ''
  let amber = [0, 0]
  const tierAt = Array.from({ length: MINE.galleries }, () => [0, 0, 0])
  for (const b of PLAYABLE_BIOMES) for (let seed = 0; seed < 40; seed++) {
    const f = new MineField(b, newMineIsle(seed * 7919 + 3))
    const fail = (why) => { bad ||= `${b} ${seed}: ${why}` }
    if (f.bones.length !== MINE.galleries || f.bones.some((q, g) => q.gallery !== g)) fail('un esqueleto por galería')
    if (m.isSea(b) ? f.bones.some((q) => !['mosasaurus', 'sarcosuchus', 'spinosaurus'].includes(q.id)) : f.bones.some((q) => q.id === 'mosasaurus')) fail('esqueleto de otro sitio')
    if (f.caves.length < MINE.galleries) fail(`${f.caves.length} cavidades`)
    f.caves.forEach((v, k) => { if (v.c - 1 < -MINE.half || v.c + v.w > MINE.half || Math.abs(v.c) <= MINE.shaft + MINE.station) fail(`cavidad ${k} fuera`) })
    let ores = 0
    for (let i = 0; i < MINE_TILES; i++) {
      const c = colOf(i), r = rowOf(i), w = f.what[i]
      if (mineIndex(c, r) !== i) fail('índices')
      if (w === PLAIN) continue
      if (Math.abs(c) <= MINE.shaft + MINE.station) fail('veta en el pozo')
      if (f.room[i] !== 0) fail('veta dentro de una cavidad')
      if (w === AMBER_VEIN) amber[b === 'amber_canyon' ? 1 : 0]++
      if (w >= ORE) { ores++; const id = f.mineral(i); if (!id) fail('mineral desconocido'); else tierAt[galleryOf(r)][MINERAL_TIER[id]]++ }
    }
    if (ores < 80) fail(`solo ${ores} casillas de mineral`)
  }
  check('560 minas: esqueletos, cavidades y vetas en su sitio', bad === '', bad)
  check('en el Cañón de Ámbar hay el doble de ámbar', amber[1] / (amber[0] / 11) > 1.5, `${(amber[1] / (amber[0] / 11)).toFixed(2)} veces`)
  const share = tierAt.map((q) => q[2] / (q[0] + q[1] + q[2]))
  check('cuanto más hondo, más preciosos', share.every((v, g) => g === 0 || v > share[g - 1]) && share[4] > 0.08 && share[MINE.galleries - 1] > 0.2, share.map((v) => (v * 100).toFixed(1)).join(' / '))
  // Excavar.
  {
    const f = new MineField('fern_valley', newMineIsle(5))
    const face = mineIndex(f.east[0] + 1, topRow(0) + 1)
    const inside = mineIndex(f.east[0] + 3, topRow(0) + 1)
    check('se entra por el pozo y se pica lo que da al aire', f.open(0, 0) && f.exposed(colOf(face), rowOf(face)) && !f.exposed(colOf(inside), rowOf(inside)))
    const v = f.version, east = f.east[0]
    for (let r = topRow(0); r < floorRow(0); r++) f.dig(mineIndex(east + 1, r))
    check('abrir una columna entera hace avanzar la galería', f.version > v && f.east[0] >= east + 1 && f.advance(0) >= 1)
    const cave = f.caves.find((q) => q.gallery === 0)
    const from = cave.c > 0 ? cave.c - 1 : cave.c + cave.w
    check('al romper la pared de una cavidad se abre entera', f.dig(mineIndex(from, topRow(0) + 1)) === f.caves.indexOf(cave) && [...f.room].every((id, i) => id !== f.caves.indexOf(cave) + 1 || f.isle.dug[i] === 1))
    check('cada galería abre la siguiente hasta la última', Array.from({ length: MINE.galleries - 1 }, (_, k) => k + 1).every((g) => f.deepen() === g && f.open(0, floorRow(g) - 1)) && f.deepen() === -1)
    // Todo excavado.
    for (let i = 0; i < MINE_TILES; i++) if (rowOf(i) >= topRow(0) && !f.open(colOf(i), rowOf(i))) f.isle.dug[i] = 1
    const g = new MineField('fern_valley', f.isle)
    check('una mina entera excavada se da por agotada', g.spent && g.progress(2) === 1)
  }
  // Niveles.
  {
    const { levelText, mineLevel, zoneOf } = m
    check('diez niveles, del −1 al −10, y uno de cada cosa por nivel', MINE.galleries === 10 && levelText(mineLevel(0)) === '−1' && levelText(mineLevel(MINE.galleries - 1)) === '−10' && levelText(0) === '0' && levelText(3) === '+3' && [MINE.tough, MINE.rock, MINE.tiers].every((q) => q.length === MINE.galleries) && MINE.unlock.length === MINE.galleries - 1 && floorRow(MINE.galleries - 1) < MINE.rows)
    check('cada dos niveles cambia el terreno', Array.from({ length: MINE.galleries }, (_, g) => zoneOf(g)).join() === 'roots,roots,stone,stone,crystal,crystal,ember,ember,amber,amber')
    // Huella de los cinco primeros niveles tal y como eran cuando la mina solo tenía cinco: las partidas empezadas no cambian.
    let print5 = 2166136261
    for (const b of PLAYABLE_BIOMES.slice(0, 12)) for (const seed of [3, 7922, 4000000000]) {
      const f = new MineField(b, newMineIsle(seed, seed % 2))
      for (let i = 0; i < MINE_COLS * (floorRow(4) + 1); i++) print5 = Math.imul(print5 ^ (f.rock[i] * 64 + f.what[i] * 8 + f.room[i]), 16777619) >>> 0
    }
    check('los cinco primeros niveles son los de siempre', print5 === 2335534365, `${print5}`)
    const kinds = new Set()
    for (let seed = 0; seed < 30; seed++) for (const c of new MineField('fern_valley', newMineIsle(seed)).caves) kinds.add(`${zoneOf(c.gallery)}:${c.kind}`)
    check('las grutas de ámbar solo están al fondo y los lagos, de la mitad para abajo', kinds.has('amber:amber') && kinds.has('ember:ember') && kinds.has('crystal:lake') && !['roots', 'stone'].some((z) => kinds.has(`${z}:amber`) || kinds.has(`${z}:lake`)))
  }
  // Guardado.
  {
    const s = newMineState()
    s.islands.fern_valley = newMineIsle(4000000000)
    const f = new MineField('fern_valley', s.islands.fern_valley)
    for (let k = 0; k < 30; k++) f.dig(mineIndex(8 + k, topRow(0) + (k % 3)))
    f.isle.torches.push(mineIndex(9, topRow(0) + 1))
    Object.assign(s.tools, { pick: 3, lamp: 1 })
    s.minerals.quartz = 4
    s.found.quartz = 9
    s.tiles = 30
    s.auto = false
    const text = JSON.stringify(saveMine(s))
    const back = parseMine(JSON.parse(text))
    check('lo excavado, las antorchas y el almacén se guardan', JSON.stringify(saveMine(back)) === text && back.islands.fern_valley.dug.every((v, i) => v === s.islands.fern_valley.dug[i]) && back.auto === false)
    check('una isla ocupa menos de 1 KB en la partida', text.length < 2200 && JSON.stringify(saveMine(s).islands).length < 1024, `${JSON.stringify(saveMine(s).islands).length}`)
    const odd = [null, 7, 'mina', [], { minerals: 4, tools: null, islands: { fern_valley: { seed: 'x', dug: 5 }, atlantis: { seed: 1, dug: '' } } }, { wait: -9, minerals: { quartz: -4, jade: 1e99 }, tools: { pick: 99, lamp: NaN }, count: 'a', islands: { fern_valley: { seed: 1e20, cycle: -4, deep: 90, dug: '!!??ñ'.repeat(4000), torches: [1, 1, -4, 1e9, 'a', 2.5], frames: {} } } }].map((raw) => parseMine(raw))
    check('una mina dañada se corrige y nunca rompe la partida', odd.every((q) => broken(saveMine(q)).length === 0 && MINE_TOOLS.every((id) => q.tools[id] >= 0 && q.tools[id] <= MINE.tools.max) && MINERAL_IDS.every((id) => q.found[id] >= q.minerals[id])) && odd[5].islands.fern_valley.deep === MINE.galleries && odd[5].islands.fern_valley.torches.join() === '1' && odd[4].islands.fern_valley === undefined)
  }
  // Herramientas.
  {
    const w = newWorld(3)
    w.funds = 1e9
    check('sin minerales no hay mejora', w.upgradeMineTool('pick') === 'materials')
    w.mine.minerals.quartz = 5000
    w.mine.found.quartz = 5000
    const rare = MINERAL_IDS.find((id) => MINERAL_TIER[id] === 1)
    const fine = MINERAL_IDS.find((id) => MINERAL_TIER[id] === 2)
    w.mine.minerals[rare] = w.mine.minerals[fine] = 1000
    const cost = toolCost(w.mine, 'pick')
    const had = [0, 1, 2].map((q) => stock(w.mine, q))
    const f0 = w.funds
    check('la mejora cobra minerales de su categoría y fondos', w.upgradeMineTool('pick') === 'ok' && [0, 1, 2].every((q) => stock(w.mine, q) === had[q] - cost.tiers[q]) && w.funds === f0 - cost.funds && w.mine.tools.pick === 1)
    for (let k = 0; k < 4; k++) w.upgradeMineTool('pick')
    check('cinco niveles y ni uno más', w.mine.tools.pick === MINE.tools.max && w.upgradeMineTool('pick') === 'max' && toolCost(w.mine, 'pick') === null)
    w.funds = 0
    check('sin fondos, tampoco', w.upgradeMineTool('lamp') === 'funds' && w.mine.tools.lamp === 0)
    check('la colección no baja al gastar', w.mine.found.quartz === 5000)
  }
  // Una bajada de verdad.
  const down = (seed, biome = 'fern_valley') => {
    const w = newWorld(500 + seed)
    w.skipOnboarding()
    w.resize(1280)
    w.setMode('expedition')
    Object.assign(w.expedition.state, { seed, biome })
    w.expedition.arrive()
    w.cast.clear?.()
    return w
  }
  const run = (w, seconds, stop = () => false, each = () => undefined) => {
    for (let i = 0; i < seconds * 30; i++) {
      w.now = (w.now ?? NOW) + 1000 / 30
      w.presence.seen?.()
      w.update(1 / 30, w.now)
      if (i % 10 === 0) w.events.drain()
      each(w)
      if (stop(w)) return true
    }
    return false
  }
  for (const biome of ['fern_valley', 'coral_lagoon']) {
    const w = down(9, biome)
    const v = w.mineVisit
    check(`${biome}: se manda al equipo a la mina`, run(w, 200, () => w.orderMine()) && w.expedition.trip.kind === 'mine' && !w.orderMine())
    check(`${biome}: llega y sube a la jaula`, run(w, 240, () => v.on) && v.phase === 'board')
    // La cámara: ni saltos al bajar ni al andar.
    let jumpX = 0, jumpY = 0, x = v.view.px, y = v.view.py
    const watch = () => { jumpX = Math.max(jumpX, Math.abs(v.view.px - x)); jumpY = Math.max(jumpY, Math.abs(v.view.py - y)); x = v.view.px; y = v.view.py }
    check(`${biome}: el ascensor baja hasta la galería`, run(w, 90, () => v.phase === 'work', watch) && v.view.y === floorY(v.gallery) && w.mineShown)
    const tiles = w.mine.tiles, funds = w.totalFunds, xp = w.team.state.members.tracker.level
    let far = 0
    run(w, 150, () => false, () => { watch(); for (const p of v.crew.members) if (!p.aboard && v.phase === 'work' && (p.x < (v.field.west[v.gallery] - 0.5) * TILE || p.x > (v.field.east[v.gallery] + 0.5) * TILE)) far++ })
    check(`${biome}: en dos minutos y medio se abre galería y se cobra`, w.mine.tiles - tiles >= 15 && w.totalFunds > funds && xp >= 1, `${w.mine.tiles - tiles} casillas, ${w.totalFunds - funds} fondos`)
    check(`${biome}: nadie se mete en la roca`, far === 0, `${far}`)
    check(`${biome}: la vista se mueve sin saltos`, jumpX <= MINE.view.speed / 30 + 1.5 && jumpY <= MINE.lift.speed / 30 + 1.5, `${jumpX.toFixed(1)} y ${jumpY.toFixed(1)} px`)
    check(`${biome}: el equipo cuelga antorchas y entiba`, v.field.isle.torches.length >= 1 && v.field.isle.frames.length >= 1, `${v.field.isle.torches.length} y ${v.field.isle.frames.length}`)
    // Los clics.
    if (run(w, 60, () => v.phase === 'work')) {
      const at = (i) => [Math.round(colOf(i) * TILE - v.view.px), Math.round((rowOf(i) + 0.5) * TILE - v.view.py + m.GROUND_Y)]
      const c = v.side === 1 ? v.field.east[v.gallery] + 1 : v.field.west[v.gallery] - 1
      const r = [0, 1, 2].map((k) => topRow(v.gallery) + k).find((q) => v.field.exposed(c, q))
      const near = at(mineIndex(c, r))
      const deep = at(mineIndex(c + v.side * 4, topRow(v.gallery) + 1))
      const wear = v.field.wear[mineIndex(c, r)]
      const n = w.mine.tiles
      check(`${biome}: un clic en la roca pica`, w.isInteractiveAt(...near) && (w.click(...near), v.field.wear[mineIndex(c, r)] > wear || w.mine.tiles > n))
      check(`${biome}: y más adentro deja un encargo que se puede quitar`, w.isInteractiveAt(...deep) && (w.click(...deep), v.marks.includes(mineIndex(c + v.side * 4, topRow(v.gallery) + 1))) && (w.isInteractiveAt(...deep), w.click(...deep), !v.marks.includes(mineIndex(c + v.side * 4, topRow(v.gallery) + 1))))
      check(`${biome}: el pozo y el suelo dejan pasar los clics`, !w.isInteractiveAt(Math.round(-v.view.px), m.GROUND_Y - 30) && !w.isInteractiveAt(near[0], 2))
      w.resources.wood = 0
      const lit = v.field.isle.torches.length
      let spot = null
      for (let q = MINE.shaft + 1; q <= v.field.east[v.gallery] && !spot; q++) { const i = mineIndex(q, topRow(v.gallery) + 1); if (v.canLight(i)) spot = i }
      if (spot === null) for (let q = -MINE.shaft - 1; q >= v.field.west[v.gallery] && spot === null; q--) { const i = mineIndex(q, topRow(v.gallery) + 1); if (v.canLight(i)) spot = i }
      if (spot !== null) {
        const [tx, ty] = at(spot)
        v.manual = true
        w.isInteractiveAt(tx, ty)
        w.click(tx, ty)
        const none = v.field.isle.torches.length === lit
        w.resources.wood = 3
        w.isInteractiveAt(tx, ty)
        w.click(tx, ty)
        check(`${biome}: una antorcha cuesta una madera`, none && v.field.isle.torches.length === lit + 1 && w.resources.wood === 3 - MINE.torchWood)
      }
    }
    // Volver.
    v.leave()
    check(`${biome}: vuelven arriba y la expedición sigue`, run(w, 200, () => !v.on) && !w.mineShown && run(w, 120, () => !w.expedition.trip.on && w.expedition.event.active) && w.mine.wait > 0)
    const save = parseSaveText(saveText(w))
    check(`${biome}: la partida guarda la mina`, save.mine.tiles === w.mine.tiles && JSON.stringify(saveMine(save.mine)) === JSON.stringify(saveMine(w.mine)) && broken(w.toSaveData(NOW)).length === 0)
  }
  // El cartel de nivel y elegir a cuál se baja.
  {
    const w = down(9)
    const v = w.mineVisit
    const f = v.fieldOf('fern_valley', w.expedition.island.seed)
    while (f.isle.deep < 7) f.deepen()
    check('en la superficie, el nivel es el 0', v.level === 0 && run(w, 200, () => w.canMine))
    const seen = []
    const note = () => { if (seen.at(-1) !== v.level) seen.push(v.level) }
    check('se les puede mandar a un nivel concreto', w.orderMine(5) && run(w, 400, () => v.phase === 'work', note) && v.gallery === 5)
    check('al bajar, el cartel cuenta los niveles uno a uno', seen.join() === '0,-1,-2,-3,-4,-5,-6', seen.join())
    check('desde abajo se va a cualquier nivel al que llegue el pozo, y a ninguno más', !v.travel(7) && !v.travel(-1) && v.travel(2) && run(w, 200, () => v.phase === 'work' && v.gallery === 2, note) && v.level === -3)
    v.leave()
    run(w, 200, () => !v.on, note)
    check('y al subir, la cuenta termina en 0', seen.at(-1) === 0 && seen.at(-2) === -1, seen.join())
    // Una partida de cuando el pozo terminaba en el nivel −5, con ese nivel ya abierto de sobra.
    const old = down(9)
    const g = old.mineVisit.fieldOf('fern_valley', old.expedition.island.seed)
    while (g.isle.deep < 5) g.deepen()
    for (let c = 8; c < 60; c++) for (let r = topRow(4); r < floorRow(4); r++) if (!g.open(c, r)) g.dig(mineIndex(c, r))
    run(old, 200, () => old.orderMine())
    run(old, 400, () => old.mineVisit.phase === 'work')
    check('una mina de cinco niveles ya abierta sigue bajando', g.isle.deep >= 6 && old.mineVisit.gallery >= 4)
  }
  // Por su cuenta y casos raros.
  {
    const w = down(12)
    const v = w.mineVisit
    w.mine.wait = 0
    check('al pasar por delante, bajan solos y vuelven solos', run(w, 3000, () => v.on) && !v.manual && run(w, 600, () => !v.on) && w.mine.wait > MINE.auto.every - 60, `${w.mine.wait}`)
    check('no vuelven a bajar hasta que toca', !run(w, 300, () => v.on))
    w.setMineAuto(false)
    w.mine.wait = 0
    check('con «bajan solos» apagado, no bajan', !run(w, 1200, () => v.on))
    run(w, 200, () => w.orderMine())
    run(w, 240, () => v.phase === 'ride')
    w.expedition.setSeed(13)
    run(w, 1)
    check('cambiar de mundo a mitad de bajada los saca', !v.on && !w.mineShown)
    check('la mina de la isla nueva está por estrenar', w.mineField === null)
    run(w, 200, () => w.orderMine())
    run(w, 240, () => v.phase === 'work')
    w.setHidden?.(true)
    const tiles = w.mine.tiles
    for (let i = 0; i < 200; i++) { w.now += 1000; w.presence.seen?.(); w.hiddenTick ? w.hiddenTick(1, w.now) : w.update(0.1, w.now) }
    check('oculto, la mina sigue sin dibujarse', w.mine.tiles > tiles && Number.isFinite(v.view.x))
    w.load(parseSaveText(saveText(w)), w.now)
    check('al abrir una partida no hay nadie dentro', !v.on && !w.mineShown)
  }
}

// ---------------------------------------------------------------- las catorce maravillas
if (section('Las catorce maravillas: una por isla, a la vista y con su premio')) {
  const { Island, LandmarkTrail, WONDERS, WONDER, LANDMARKS, LANDMARK, PLAYABLE_BIOMES, ISLAND, ISLAND_LENGTH, DESTINATION, CROSSROADS, FIELD_STATIONS, isWonder, sightKey } = m
  check('catorce islas, catorce maravillas distintas', PLAYABLE_BIOMES.length === 14 && new Set(PLAYABLE_BIOMES.map((b) => WONDERS[b])).size === 14)
  check('una maravilla no es un paraje, y cada una tiene su nombre', PLAYABLE_BIOMES.every((b) => isWonder(WONDERS[b]) && sightKey(WONDERS[b]) === `wonder.${WONDERS[b]}` && LANDMARKS[b].every((k) => !isWonder(k) && sightKey(k) === `landmark.${k}`)))
  let bad = ''
  const regions = new Set()
  const spots = new Set()
  for (const b of PLAYABLE_BIOMES) for (let s = 0; s < 150; s++) {
    const i = new Island(b, s * 7919 + 3)
    const q = i.wonder
    const fail = (why) => { bad ||= `${b} ${s}: ${why}` }
    if (q.kind !== WONDERS[b] || q.w !== WONDER.span || JSON.stringify(new Island(b, s * 7919 + 3).wonder) !== JSON.stringify(q)) fail('no es la suya')
    const solid = [[i.harborX, i.harborX + ISLAND.harbor.w, 'embarcadero'], [i.mineX - ISLAND.mine.w / 2, i.mineX + ISLAND.mine.w / 2, 'mina'], [i.padX - ISLAND.pad.w / 2, i.padX + ISLAND.pad.w / 2, 'helipuerto'], ...i.marks.map((k) => [k.x, k.x + k.w, k.kind])]
    for (let n = -1; n < 7; n++) {
      solid.push([i.lairAt(n), i.lairAt(n) + DESTINATION.span[i.lairKind(n)], 'guarida'])
      const g = i.signAt(n, FIELD_STATIONS.siteGap)
      solid.push([g - CROSSROADS.offscreen / 2, g + CROSSROADS.offscreen / 2, 'cartel'])
    }
    for (const [from, to, what] of solid) for (const o of [-ISLAND_LENGTH, 0, ISLAND_LENGTH]) if (q.x < to + o + WONDER.room && q.x + q.w > from + o - WONDER.room) fail(`sin aire junto a ${what}`)
    const home = i.herds.filter((h) => Math.abs(h.x - q.x - q.w / 2) <= 1)
    if (home.length !== 1) fail('fuera de una pradera')
    for (const h of i.herds) for (let k = 0; k < h.at.length; k++) {
      const x = i.grazeX(h, k)
      if (h === home[0] ? Math.abs(x - h.x) < WONDER.span / 2 : x !== h.x + h.at[k]) fail('la manada la tapa o se ha movido otra')
    }
    if (i.sight(i.marks.length) !== q || i.sight(0) !== i.marks[0] || i.sight(i.marks.length + 1) !== undefined) fail('numeración')
    regions.add(Math.floor(q.x / ISLAND.region))
    spots.add(`${b} ${q.x}`)
  }
  check(`2.100 islas: en una pradera, con ${WONDER.room} px libres a cada lado y la manada apartada`, bad === '', bad)
  check('la semilla decide en qué región está', regions.size === 6 && spots.size > 1000, `${regions.size} regiones, ${spots.size} sitios`)
  // En una vuelta a la isla se pasa una vez por ella.
  {
    let odd = ''
    for (const b of PLAYABLE_BIOMES) {
      const isle = new Island(b, 77)
      const tr = new LandmarkTrail()
      tr.update(isle, ISLAND_LENGTH * 20, 0, 1280, 420)
      let n = 0
      for (let d = ISLAND_LENGTH * 20; d < ISLAND_LENGTH * 21; d += 9) if (isWonder(tr.update(isle, d, 0, 1280, 420)?.kind ?? 'log')) n++
      if (n !== 1) odd ||= `${b}: ${n}`
    }
    check('en una vuelta a la isla se pasa una vez por su maravilla', odd === '', odd)
  }
  // Descubrirla, volver a verla y verlas todas.
  {
    const w = newWorld(88)
    w.skipOnboarding()
    w.resize(1280)
    w.setMode('expedition')
    w.update(0.1, NOW)
    const b = w.expedition.biome
    const spot = (biome) => ({ active: true, kind: WONDERS[biome], bit: -1, x: 500, w: WONDER.span, serial: w.expedition.island.marks.length, passed: true, studied: false, side: 0 })
    const dna = () => Object.values(w.incubator.state.dna).reduce((n, v) => n + (v ?? 0), 0)
    const at = { kind: 'mark', ref: w.expedition.island.marks.length, x: 0 }
    const before = w.placeName(at)
    let d0 = dna()
    const f0 = w.funds
    w.meetLandmark(spot(b))
    check('verla por primera vez: Atlas, ADN y fondos', w.atlas.wonders() === 1 && w.atlas.state.wonders[b] && dna() - d0 === WONDER.dna && w.funds - f0 >= WONDER.funds && w.atlas.landmarks(b) === 0, `${dna() - d0} ADN, ${Math.round(w.funds - f0)} fondos`)
    check('hasta entonces no se dice cuál es', before !== w.placeName(at) && w.placeName(at).length > 3, `${before} → ${w.placeName(at)}`)
    d0 = dna()
    w.meetLandmark(spot(b))
    check('volver a verla paga como un paraje y no cuenta dos veces', w.atlas.wonders() === 1 && dna() - d0 === LANDMARK.dna)
    // El sitio se puede señalar y el equipo se queda delante.
    const q = w.expedition.island.wonder
    const p = w.spotAt(q.x + q.w / 2)
    check('se puede mandar al equipo a verla', p.kind === 'mark' && p.ref === w.expedition.island.marks.length && Math.abs(p.x - q.x - q.w * LANDMARK.stand) < 1)
    const went = w.canWonder && w.orderWonder()
    check('desde el Atlas se les manda a verla', went && !w.canWonder && w.expedition.trip.kind === 'mark' && w.placeName(w.expedition.trip) === w.placeName(at))
    const raw = JSON.parse(saveText(w))
    check('queda guardada', parseSaveText(JSON.stringify(raw)).atlas.wonders[b] === true)
    raw.atlas.wonders = { [b]: 'x', amber_canyon: 1, tar_marsh: true, luna: true }
    const odd = parseSaveText(JSON.stringify(raw)).atlas.wonders
    delete raw.atlas.wonders
    const old = parseSaveText(JSON.stringify(raw)).atlas.wonders
    check('partida anterior o dañada: sin ver, o solo lo que es seguro', PLAYABLE_BIOMES.every((k) => old[k] === false && odd[k] === (k === 'tar_marsh')))
    for (const k of PLAYABLE_BIOMES) if (k !== b && k !== 'mirror_salt') w.atlas.behold(k)
    for (const k of Object.keys(w.expedition.state.completed)) w.expedition.state.completed[k] = 60
    w.expedition.state.riftOpen = true
    w.setBiome('mirror_salt')
    w.update(0.1, NOW + 100)
    d0 = dna()
    w.meetLandmark(spot('mirror_salt'))
    check('las catorce: premio aparte, una sola vez', w.expedition.biome === 'mirror_salt' && w.atlas.wonders() === 14 && dna() - d0 === WONDER.dna + WONDER.allDna, `${w.expedition.biome} ${w.atlas.wonders()} ${dna() - d0}`)
  }
  // El equipo la descubre caminando, sin que nadie toque nada.
  {
    const w = newWorld(4)
    w.skipOnboarding()
    w.resize(1280)
    w.setMode('expedition')
    let t = NOW
    let h = 0
    while (w.atlas.wonders() === 0 && h < 6 * 3600) { w.update(0.1, t); t += 100; h += 0.1 }
    check('jugando sin tocar nada, el equipo la encuentra', w.atlas.wonders() >= 1, `a los ${Math.round(h / 60)} min`)
  }
}

// ---------------------------------------------------------------- la semilla, nivel por nivel
if (section('La semilla manda en todos los niveles, del −10 al +5')) {
  const { Island, MineField, SkyField, newMineIsle, newSkyIsle, MINE, SKY, PLAYABLE_BIOMES, colOf, rowOf, topRow, floorRow, mineIndex, galleryOf, levelText, mineLevel, skyLevel, MINE_COLS } = m
  // Todo lo que hay en un nivel de una isla de un mundo.
  const print = (biome, world, level) => {
    const isle = new Island(biome, world)
    if (level === 0) return JSON.stringify([isle.marks, isle.terrain, isle.herds, isle.mineX, isle.padX, [0, 1, 2, 3, 4, 5].map((n) => [isle.lairKind(n), isle.lairAt(n), [1, 2, 3, 4, 5].map((s) => isle.siteAt(n, s))])])
    if (level > 0) return JSON.stringify(new SkyField(biome, newSkyIsle(isle.seed)).row(level - 1).peaks)
    const g = -level - 1
    const f = mines.get(`${biome} ${world}`) ?? new MineField(biome, newMineIsle(isle.seed))
    mines.set(`${biome} ${world}`, f)
    const out = []
    for (let r = g === 0 ? 0 : floorRow(g - 1); r < floorRow(g); r++) for (let c = -MINE.half; c <= MINE.half; c++) { const i = mineIndex(c, r); out.push(f.rock[i], f.what[i], f.room[i] > 0 ? 1 : 0) }
    return `${out.join('')}|${JSON.stringify([f.bones.filter((q) => q.gallery === g), f.caves.filter((q) => q.gallery === g)])}`
  }
  const mines = new Map()
  const levels = [...Array.from({ length: MINE.galleries }, (_, g) => mineLevel(g)).reverse(), 0, ...Array.from({ length: SKY.levels }, (_, q) => skyLevel(q))]
  check('dieciséis niveles seguidos, del −10 al +5', levels.map(levelText).join() === '−10,−9,−8,−7,−6,−5,−4,−3,−2,−1,0,+1,+2,+3,+4,+5')
  const worlds = [...Array.from({ length: 22 }, (_, k) => k * 7919 + 3), 2024, 2025]
  // Las doce primeras islas y las dos que llegaron después llevan cada una su huella: sumar islas no toca las de siempre.
  const FIRST = new Set(PLAYABLE_BIOMES.slice(0, 12))
  let hash = 2166136261, late = 2166136261
  for (const level of levels) {
    let same = true
    let unlike = ''
    const all = new Set()
    for (const b of PLAYABLE_BIOMES) {
      const seen = new Set()
      for (const s of worlds) {
        const p = print(b, s, level)
        if (s === worlds[1]) { const keep = mines.get(`${b} ${s}`); mines.delete(`${b} ${s}`); if (print(b, s, level) !== p) same = false; if (keep) mines.set(`${b} ${s}`, keep) }
        if (seen.has(p)) unlike ||= `${b} ${s}`
        seen.add(p)
        all.add(p)
        if (s === 2024) { if (FIRST.has(b)) hash = fnv(hash, p); else late = fnv(late, p) }
      }
    }
    check(`nivel ${levelText(level)}: misma semilla, lo mismo; otra semilla, otro contenido`, same && unlike === '' && all.size === worlds.length * PLAYABLE_BIOMES.length, `${unlike} ${all.size} distintos de ${worlds.length * PLAYABLE_BIOMES.length}`)
  }
  // Las partidas empezadas no pueden cambiar de terreno con una actualización.
  check('el mundo 2024 es el de siempre en sus dieciséis niveles', hash === 535755765, `${hash}`)
  check('y el Bosque Dorado y el Jardín Abisal también, desde que existen', late === 2398873837, `${late}`)
  check('en una misma isla no hay dos niveles iguales', PLAYABLE_BIOMES.every((b) => new Set(levels.map((l) => print(b, 2024, l))).size === levels.length))
  // Desde la partida: escribir una semilla cambia la isla, la mina y el cielo a la vez; y volver a escribir la de antes los devuelve.
  {
    const w = newWorld(77)
    w.skipOnboarding()
    w.setMode('expedition')
    const at = (seed) => {
      w.expedition.setSeed(seed)
      const e = w.expedition
      return [JSON.stringify([e.island.marks, e.island.mineX, e.island.padX]), JSON.stringify([...w.mineVisit.fieldOf(e.biome, e.island.seed).what]), JSON.stringify(w.skyVisit.fieldOf(e.biome, e.island.seed).rows)]
    }
    const a = at(31), b = at(32), c = at(31)
    check('cambiar la semilla cambia el suelo, la mina y el cielo; repetirla los repite', a.every((v, i) => v !== b[i] && v === c[i]) && a[0].includes(String(w.expedition.island.padX)))
  }
}

// ---------------------------------------------------------------- el paisaje de la isla
if (section('El paisaje de la isla: zonas, plantas y mezcla por semilla')) {
  const { Island, PLAYABLE_BIOMES, Scape, scapeOf, ZONES, ZONES_PER_BIOME, SCAPES, LAND, FLORA, SCAPE, ISLAND_LENGTH, planeLength, zoneSpot } = m
  const text = (s, layers) => JSON.stringify([s.zones, layers.map((l, i) => l.tiers.map((t, j) => s.plant(planeLength(l.plane), i * 8 + j, t.of, t.gap)))])
  let bad = '', recipe = '', hash = 2166136261, full = 2166136261, late = 2166136261, order = '', sown = ''
  const mix = []
  for (const b of PLAYABLE_BIOMES) {
    const layers = SCAPES[b]
    // Las recetas: cada peso y cada separación, para las cinco zonas; un suelo que se pueda pisar y un horizonte.
    if (new Set(ZONES[b]).size !== ZONES_PER_BIOME) recipe ||= `${b}: zonas`
    for (const id of ['far', 'hills', 'mid', 'ground', 'near']) if (!layers.some((l) => l.plane === id)) recipe ||= `${b}: falta el plano ${id}`
    if (!layers.find((l) => l.plane === 'ground')?.base?.length) recipe ||= `${b}: sin suelo`
    for (const l of layers) {
      if (!(l.haze >= 0 && l.haze < 1)) recipe ||= `${b} ${l.plane}: bruma ${l.haze}`
      for (const t of l.tiers) {
        if (t.gap.length !== ZONES_PER_BIOME || t.gap.some((g) => !(g > 0.2))) recipe ||= `${b} ${l.plane}: separación ${t.gap}`
        for (const k of t.of) if (k.at.length !== ZONES_PER_BIOME || k.at.some((v) => !(v >= 0)) || !k.at.some((v) => v > 0) || !(k.w > 0)) recipe ||= `${b} ${l.plane}: pesos ${k.at}`
      }
    }
    const seen = new Set()
    for (let world = 0; world < 60; world++) {
      const isle = new Island(b, world * 7919 + 5)
      const s = new Scape(isle)
      const fail = (why) => { bad ||= `${b} ${world}: ${why}` }
      const n = s.zones.length
      if (n < SCAPE.zones[0] || n > SCAPE.zones[1]) fail(`${n} zonas`)
      if (new Set(s.zones.map((z) => z.kind)).size !== ZONES_PER_BIOME) fail('no salen las cinco')
      if (s.zones.some((z, i) => z.kind === s.zones[(i + 1) % n].kind)) fail('dos iguales seguidas')
      if (Math.abs(s.zones.reduce((a, z) => a + z.span, 0) - 1) > 1e-9) fail('las zonas no dan la vuelta entera')
      for (let i = 0; i < 400; i++) {
        s.mixAt(i / 400, mix)
        if (Math.abs(mix.reduce((a, v) => a + v, 0) - 1) > 1e-9 || mix.some((v) => v < 0)) fail(`mezcla en ${i / 400}`)
        if (!(mix[s.zoneAt(i / 400).kind] >= 0.5 - 1e-9)) fail(`en ${i / 400} manda otra zona`)
      }
      layers.forEach((l, i) => l.tiers.forEach((t, j) => {
        const long = planeLength(l.plane)
        const list = s.plant(long, i * 8 + j, t.of, t.gap)
        if (list.length < 3) fail(`${l.plane} casi vacío (${list.length})`)
        for (const q of list) if (!(q.x >= 0 && q.x <= long + 12 && q.pick >= 0 && q.pick < 1 && t.of[q.kind])) fail(`${l.plane}: planta fuera (${q.x})`)
        t.of.forEach((k, kind) => { if (k.few && list.filter((q) => q.kind === kind).length > k.few) fail(`${l.plane}: demasiados hitos`) })
        // Lo que solo crece en una zona no aparece en medio de otra.
        for (const q of list) { s.mixAt(q.x / long, mix); if (mix.every((v, z) => v === 0 || t.of[q.kind].at[z] === 0) && Math.abs(q.x % long) > 40 && (s.mixAt((q.x - t.of[q.kind].w / 2) / long, mix), mix.every((v, z) => v === 0 || t.of[q.kind].at[z] === 0))) fail(`${l.plane}: planta de otra zona en ${q.x}`) }
      }))
      const p = text(s, layers)
      if (text(new Scape(new Island(b, world * 7919 + 5)), layers) !== p) fail('otra vez, otro paisaje')
      if (seen.has(p)) fail('repetido')
      seen.add(p)
    }
    const old = new Scape(new Island(b, 2024))
    const p = text(old, LAND[b]), q = text(old, layers)
    if (PLAYABLE_BIOMES.indexOf(b) < 12) { hash = fnv(hash, p); full = fnv(full, q) } else late = fnv(late, q)
    // La flora se suma detrás de lo que había: ocho hileras por plano como mucho, y ninguna de antes cambia de número.
    layers.forEach((l, i) => {
      if (l.tiers.length > 8 || LAND[b][i].tiers.some((t, j) => l.tiers[j] !== t)) order ||= `${b} ${l.plane}`
      for (const t of l.tiers) if (t.under !== undefined && !(t.under >= 0 && t.under < LAND[b][i].tiers.length)) order ||= `${b} ${l.plane}: detrás de ${t.under}`
    })
    // Hay plantas nuevas en los cuatro planos con vida y en cada una de las cinco zonas.
    for (const id of ['hills', 'mid', 'ground', 'near']) if (!FLORA[b][id]?.length) sown ||= `${b}: ${id}`
    for (let z = 0; z < ZONES_PER_BIOME; z++) if (Object.values(FLORA[b]).flat().flatMap((t) => t.of).filter((k) => k.at[z] >= 0.2).length < 3) sown ||= `${b}: poca variedad en ${ZONES[b][z]}`
    if (Object.values(FLORA[b]).flat().flatMap((t) => t.of).length < 9) sown ||= `${b}: pocas plantas`
  }
  check('las catorce recetas están completas', recipe === '', recipe)
  check('840 islas: zonas, mezcla y plantas en su sitio, iguales con la misma semilla y distintas con otra', bad === '', bad)
  // Los planos dan la vuelta a la vez que la isla y sus láminas de 480 px cierran sin salto.
  check('todos los planos cierran al dar la vuelta', Object.values(SCAPE.plane).every((v) => Math.abs((ISLAND_LENGTH * v) % 480) < 1e-6 || Math.abs((ISLAND_LENGTH * v) % 480 - 480) < 1e-6))
  check('la zona que se ve recorre la isla entera una sola vez', zoneSpot(0, 0) === 0 && Math.abs(zoneSpot(ISLAND_LENGTH / 2, 0) - 0.5) < 1e-9 && Math.abs(zoneSpot(ISLAND_LENGTH, 0)) < 1e-9)
  const isle = new Island('fern_valley', 3)
  check('el paisaje de una isla se calcula una vez', scapeOf(isle) === scapeOf(isle) && scapeOf(isle) !== scapeOf(new Island('fern_valley', 3)))
  // Las partidas empezadas conservan su paisaje.
  check('el paisaje del mundo 2024 es el de siempre', hash === 3298482345, `${hash}`)
  check('la flora nueva no mueve ni un árbol de los que ya estaban', order === '', order)
  check('cada isla tiene flora nueva en todos los planos y en sus cinco zonas', sown === '', sown)
  check('y crece siempre en el mismo sitio (mundo 2024)', full === 3962136706, `${full}`)
  check('las dos islas nuevas, también', late === 3089222531, `${late}`)
}

// ---------------------------------------------------------------- el cielo
if (section('El cielo: pilares por semilla, helicóptero, puentes, hallazgos, mejoras y guardado')) {
  const { SKY, SKY_FINDS, SKY_TOOLS, SKY_GOODS, SkyField, SkyVisit, newSkyIsle, newSkyState, parseSky, saveSky, skyCost, skyY, skyMetres, skyZoneOf, dipAt, flyersOf, ISLAND, Island, PLAYABLE_BIOMES, SPECIES, FIELD_PROPS, PX_PER_METRE, SPECIALIST_IDS, DESTINATION, TERRAIN } = m
  // El terreno.
  let bad = ''
  const at = Object.fromEntries(SKY_FINDS.map((k) => [k, [0, 0, 0, 0, 0]]))
  for (const b of PLAYABLE_BIOMES) for (let seed = 0; seed < 100; seed++) {
    const f = new SkyField(b, newSkyIsle(new Island(b, seed * 7919 + 3).seed))
    const fail = (why) => { bad ||= `${b} ${seed}: ${why}` }
    if (f.rows.length !== SKY.levels) fail('alturas')
    f.rows.forEach((r, tier) => {
      const n = r.peaks.length
      if (n < SKY.side[0] * 2 + 1 || n > SKY.side[1] * 2 + 1) fail(`${n} cimas`)
      const kinds = r.peaks.map((p) => p.kind)
      kinds.forEach((k) => at[k][tier]++)
      if (kinds.filter((k) => k === 'camp').length !== 1 || kinds[r.home] !== 'camp') fail('campamento')
      const end = tier === SKY.levels - 1 ? 'summit' : 'beacon'
      if (kinds.filter((k) => k === 'beacon' || k === 'summit').join() !== end || (kinds[0] !== end && kinds[n - 1] !== end)) fail('la baliza no está en una punta')
      if (kinds.some((k, i) => k === kinds[i + 1])) fail('dos hallazgos iguales seguidos')
      if (kinds.includes('geode') && tier === 0) fail('geoda en el primer nivel')
      r.peaks.forEach((p, i) => {
        if (i < n - 1) { const [a, z] = f.gap(tier, i); if (z - a < SKY.gap[0] - 2 || z - a > SKY.gap[1] + 2) fail(`vacío de ${z - a}`) }
        if (Math.abs(p.site - p.x) > p.w / 2 - 90) fail('hallazgo en el borde')
        if (p.kind === 'nest' && SPECIES[p.species].diet !== 'flyer') fail('nido de quien no vuela')
        if (p.picks.some((x) => Math.abs(x - p.x) > p.w / 2 - 30 || Math.abs(x - p.site) < 90)) fail('algo que recoger fuera de sitio')
        if (f.peakAt(tier, p.x) !== i) fail('peakAt')
      })
      const h = r.peaks[r.home]
      if (Math.abs(r.pad - h.x) + FIELD_PROPS.heli.w / 2 > h.w / 2 - 40) fail('el helicóptero no cabe en su cima')
      if (Math.abs(r.pad - h.site) < FIELD_PROPS.heli.w / 2 + 40) fail('el campamento, bajo el helicóptero')
    })
  }
  check('7.000 alturas: cimas, vacíos, campamento y hallazgos en su sitio', bad === '', bad)
  check('todos los hallazgos salen, y cada altura tiene los suyos', SKY_FINDS.every((k) => at[k].some((v) => v > 0)) && at.nest[3] === Math.max(...at.nest) && at.geode[4] === Math.max(...at.geode) && at.geode[0] === 0 && at.summit.slice(0, 4).every((v) => v === 0))
  check('en los nidos hay voladores de la isla, si los tiene', PLAYABLE_BIOMES.every((b) => flyersOf(b).length > 0 && flyersOf(b).every((id) => SPECIES[id].diet === 'flyer')))
  check('cinco paisajes, a 30, 50, 70, 90 y 110 m', [0, 1, 2, 3, 4].map(skyMetres).join() === '30,50,70,90,110' && [0, 1, 2, 3, 4].map(skyZoneOf).join() === 'jungle,spires,clouds,nests,floating')
  // El helipuerto.
  {
    let tight = 0, under = ''
    for (const b of PLAYABLE_BIOMES) for (let seed = 0; seed < 100; seed++) {
      const i = new Island(b, seed * 7919 + 3)
      const half = ISLAND.pad.w / 2
      const air = (a, z) => Math.max(a - (i.padX + half), i.padX - half - z)
      const solid = [[i.harborX, i.harborX + ISLAND.harbor.w], [i.mineX - ISLAND.mine.w / 2, i.mineX + ISLAND.mine.w / 2], ...Array.from({ length: 6 }, (_, n) => [i.lairAt(n), i.lairAt(n) + DESTINATION.span[i.lairKind(n)]])]
      if (solid.some(([a, z]) => air(a, z) < 0)) under ||= `${b} ${seed}`
      if (i.marks.some((q) => air(q.x, q.x + q.w) < 0)) tight++
    }
    check('1.400 islas: el helipuerto nunca pisa la mina, el embarcadero ni una guarida', under === '', under)
    check('y casi nunca un paraje', tight <= 6, `${tight}`)
    check('el helicóptero cabe en su plataforma y la gente, en el helicóptero', FIELD_PROPS.heli.w < ISLAND.pad.w && FIELD_PROPS.heli.heightM > 1.75 * 1.2 && Math.abs(FIELD_PROPS.heli.w / PX_PER_METRE - FIELD_PROPS.heli.lengthM) < 0.3)
  }
  // Puentes y hallazgos.
  {
    const f = new SkyField('fern_valley', newSkyIsle(8))
    check('un puente se tiende poco a poco y avisa una sola vez', !f.span(0, 0, 60) && f.bridge(0, 0) === 60 && f.span(0, 0, 60) && f.bridge(0, 0) === 100 && !f.span(0, 0, 5))
    check('los puentes cuelgan en el medio y no en los bordes', dipAt(0, 300, 100, 1, 0) === 0 && dipAt(1, 300, 100, 1, 0) === 0 && dipAt(0.5, 300, 100, 1, 0) > 4 && dipAt(0.5, 300, 30, 1, 0) > 4 && dipAt(0.5, SKY.gap[1], 40, 1, 0) < 22)
    for (let q = 0; q < SKY.levels; q++) f.row(q).peaks.forEach((_, i) => f.study(q, i, 100))
    check('sin abrir todas las alturas no se da por completado', f.finished(0) && !f.spent && [1, 2, 3, 4].every((q) => f.rise() === q) && f.rise() === -1 && f.spent)
    const again = new SkyField('fern_valley', { ...f.isle, cycle: 1, sites: [] })
    check('completado, quedan los mismos pilares con otros hallazgos', again.rows.every((r, q) => r.peaks.every((p, i) => p.x === f.rows[q].peaks[i].x && p.w === f.rows[q].peaks[i].w)) && JSON.stringify(again.rows) !== JSON.stringify(f.rows) && again.progress(0) === 0)
  }
  // Guardado.
  {
    const s = newSkyState()
    s.islands.ash_peaks = newSkyIsle(4000000000)
    const f = new SkyField('ash_peaks', s.islands.ash_peaks)
    f.rise()
    f.span(0, 1, 100)
    f.study(1, 0, 99.9)
    Object.assign(s.goods, { fiber: 9, stone: 2 })
    Object.assign(s.tools, { rope: 3 })
    s.peaks = 4
    s.auto = false
    const text = JSON.stringify(saveSky(s))
    const back = parseSky(JSON.parse(text))
    check('puentes, hallazgos, materiales y mejoras se guardan', JSON.stringify(saveSky(back)) === text && back.islands.ash_peaks.high === 2 && back.islands.ash_peaks.bridges[0][1] === 100 && back.islands.ash_peaks.sites[1][0] === 99 && back.auto === false && back.tools.rope === 3)
    check('una isla ocupa menos de 400 bytes', JSON.stringify(saveSky(s).islands).length < 400, `${JSON.stringify(saveSky(s).islands).length}`)
    const odd = [null, 7, 'cielo', [], { goods: 4, tools: null, islands: { fern_valley: { seed: 'x' }, atlantis: { seed: 1 } } }, { wait: -9, goods: { fiber: -4, stone: 1e99 }, tools: { wing: 99, rope: NaN }, count: 'a', islands: { fern_valley: { seed: 1e20, cycle: -4, high: 90, bridges: [[900, 'a', null, -3]], sites: 'no' } } }].map((raw) => parseSky(raw))
    check('un cielo dañado se corrige y nunca rompe la partida', odd.every((q) => broken(saveSky(q)).length === 0 && SKY_TOOLS.every((id) => q.tools[id] >= 0 && q.tools[id] <= SKY.tools.max) && SKY_GOODS.every((id) => q.goods[id] >= 0)) && odd[5].islands.fern_valley.high === SKY.levels && new SkyField('fern_valley', odd[5].islands.fern_valley).bridge(0, 0) === 100 && new SkyField('fern_valley', odd[5].islands.fern_valley).bridge(0, 1) === 0 && odd[4].islands.fern_valley === undefined)
    const old = JSON.parse(saveText(newWorld(5)))
    delete old.sky
    check('una partida de antes del cielo se abre con el cielo por estrenar', Object.keys(parseSaveText(JSON.stringify(old)).sky.islands).length === 0)
  }
  // Mejoras.
  {
    const w = newWorld(4)
    w.funds = 1e9
    check('sin materiales no hay mejora', w.upgradeSkyTool('wing') === 'materials')
    for (const g of SKY_GOODS) w.sky.goods[g] = 1000
    const cost = skyCost(w.sky, 'wing')
    check('la mejora cobra lo que se trae de arriba y fondos', w.upgradeSkyTool('wing') === 'ok' && SKY_GOODS.every((g, i) => w.sky.goods[g] === 1000 - cost.goods[i]) && w.funds === 1e9 - cost.funds && w.sky.tools.wing === 1)
    for (let k = 0; k < 4; k++) w.upgradeSkyTool('wing')
    check('cinco niveles y ni uno más', w.sky.tools.wing === SKY.tools.max && w.upgradeSkyTool('wing') === 'max' && skyCost(w.sky, 'wing') === null)
    w.funds = 0
    check('sin fondos, tampoco', w.upgradeSkyTool('rope') === 'funds' && w.sky.tools.rope === 0)
  }
  // Una subida de verdad.
  const up = (seed, biome = 'fern_valley') => {
    const w = newWorld(700 + seed)
    w.skipOnboarding()
    w.resize(1280)
    w.setMode('expedition')
    Object.assign(w.expedition.state, { seed, biome })
    w.expedition.arrive()
    return w
  }
  const run = (w, seconds, stop = () => false, each = () => undefined) => {
    for (let i = 0; i < seconds * 30; i++) {
      w.now = (w.now ?? NOW) + 1000 / 30
      w.presence.seen?.()
      w.update(1 / 30, w.now)
      if (i % 10 === 0) w.events.drain()
      each(w)
      if (stop(w)) return true
    }
    return false
  }
  for (const biome of ['fern_valley', 'coral_lagoon', 'geothermal_rift']) {
    const w = up(9, biome)
    const v = w.skyVisit
    check(`${biome}: se manda al equipo al helipuerto`, run(w, 200, () => w.orderSky()) && w.expedition.trip.kind === 'sky' && !w.orderSky())
    check(`${biome}: llega y embarca`, run(w, 260, () => v.on) && v.phase === 'board' && v.level === 0)
    let jumpX = 0, jumpY = 0, x = v.view.px, y = v.view.py, fall = '', aboard = 0
    const watch = () => {
      jumpX = Math.max(jumpX, Math.abs(v.view.px - x))
      jumpY = Math.max(jumpY, Math.abs(v.view.py - y))
      x = v.view.px
      y = v.view.py
      if (v.phase === 'ride') aboard = Math.max(aboard, v.crew.members.filter((c) => !c.aboard).length)
      if (v.phase !== 'work' && v.phase !== 'gather') return
      // Nadie anda por el aire: o está en una cima, o en la parte ya armada de un puente, o vuela con el ala.
      for (const c of v.crew.members) {
        if (c.aboard || c === v.crew.flyer || v.field.peakAt(v.tier, c.x) >= 0) continue
        const g = v.row.peaks.findIndex((p) => p.x > c.x) - 1
        if (m.wayOf(v.field, v.tier, g) === 'zip') {
          if (!c.hung || v.field.bridge(v.tier, g) < 100) fall ||= `${c.id} ${c.move} sin colgar, canopy al ${v.field.bridge(v.tier, g).toFixed(0)}`
          continue
        }
        const [a, z] = v.field.gap(v.tier, g)
        const u = ((c.x - a) / (z - a)) * 100
        const built = v.field.bridge(v.tier, g)
        if (built < 100 && !(v.dir === 1 ? u < built + 4 : u > 96 - built)) fall ||= `${c.id} ${c.move} en ${u.toFixed(0)} de ${built.toFixed(0)}`
      }
    }
    check(`${biome}: el helicóptero sube con todo el equipo y se posa en su cima`, run(w, 90, () => v.phase === 'work', watch) && v.heli.x === v.row.pad && v.heli.y === skyY(0) && v.level === 1 && w.skyShown && aboard === 0)
    const funds = w.totalFunds
    run(w, 300, () => v.phase !== 'work' && v.phase !== 'gather', watch)
    check(`${biome}: en cinco minutos exploran cimas, tienden puentes o canopys y cobran`, w.sky.peaks >= 2 && w.sky.bridges + w.sky.zips >= 2 && w.totalFunds > funds && SKY_GOODS.some((g) => w.sky.goods[g] > 0), `${w.sky.peaks} cimas, ${w.sky.bridges} puentes, ${w.sky.zips} canopys`)
    check(`${biome}: nadie anda por el aire`, fall === '', fall)
    check(`${biome}: la vista se mueve sin saltos`, jumpX <= SKY.heli.long / 30 + 1.5 && jumpY <= SKY.heli.long / 30 + 1.5, `${jumpX.toFixed(1)} y ${jumpY.toFixed(1)} px`)
    // Los clics.
    if (v.phase === 'work') {
      const ground = v.screenY(skyY(v.tier))
      const all = v.row.peaks.flatMap((p, i) => p.picks.map((px, k) => [px, i * 8 + k])).filter(([, id]) => !v.picked.has(id))
      const [px, id] = all[0] ?? [0, -1]
      const goods = SKY_GOODS.reduce((n, g) => n + w.sky.goods[g], 0)
      v.view.look?.(px, 1280)
      run(w, 2, () => Math.abs(px - v.view.x - 640) < 500)
      const sx = Math.round(px - v.view.x)
      if (id >= 0 && sx > 0 && sx < 1280) check(`${biome}: lo que brilla se recoge con un clic, una vez`, w.isInteractiveAt(sx, ground - 8) && (w.click(sx, ground - 8), SKY_GOODS.reduce((n, g) => n + w.sky.goods[g], 0) > goods) && v.touchAt(px, 8)?.what !== 'pick')
      check(`${biome}: el cielo vacío deja pasar los clics`, !w.isInteractiveAt(Math.round(v.row.pad - v.view.x), ground - 130))
    }
    // Volver.
    v.leave()
    let last = -1
    check(`${biome}: vuelven a la isla y la expedición sigue`, run(w, 260, () => !v.on, () => { if (v.on) last = v.level }) && last === 0 && !w.skyShown && run(w, 120, () => !w.expedition.trip.on && w.expedition.event.active) && w.sky.wait > 0)
    const save = parseSaveText(saveText(w))
    check(`${biome}: la partida guarda el cielo`, JSON.stringify(saveSky(save.sky)) === JSON.stringify(saveSky(w.sky)) && save.sky.peaks === w.sky.peaks && broken(w.toSaveData(NOW)).length === 0)
  }
  // Varias alturas, el cartel y las tres capas de la isla.
  {
    const w = up(9)
    const v = w.skyVisit
    const f = v.fieldOf('fern_valley', w.expedition.island.seed)
    f.rise()
    f.rise()
    const seen = []
    const note = () => { if (seen.at(-1) !== v.level) seen.push(v.level) }
    check('se les puede mandar a una altura concreta', run(w, 200, () => w.orderSky(2)) && run(w, 400, () => v.phase === 'work', note) && v.tier === 2)
    check('al subir, el cartel cuenta los niveles uno a uno', seen.join() === '0,1,2,3', seen.join())
    check('desde arriba se va a cualquier altura abierta y a ninguna más', !v.travel(3) && !v.travel(-1) && v.travel(0) && run(w, 200, () => v.phase === 'work' && v.tier === 0, note) && v.level === 1)
    v.leave()
    run(w, 260, () => !v.on, note)
    check('y al volver, la cuenta termina en 0', seen.at(-1) === 0 && seen.at(-2) === 1, seen.join())
    check('de vuelta en la isla se puede bajar a la mina: tres mundos en uno', run(w, 300, () => w.orderMine()) && run(w, 400, () => w.mineVisit.phase === 'work') && w.mineVisit.level === -1 && !w.canSky)
  }
  // La baliza abre la altura siguiente.
  {
    const w = up(14)
    const v = w.skyVisit
    const f = v.fieldOf('fern_valley', w.expedition.island.seed)
    const r = f.row(0)
    r.peaks.forEach((p, i) => { if (p.kind !== 'beacon') f.study(0, i, 100); if (i < r.peaks.length - 1) f.span(0, i, 100) })
    run(w, 200, () => w.orderSky())
    check('encendida la baliza se abre el nivel +2 y suben solos', run(w, 700, () => v.phase === 'work' && v.tier === 1) && f.isle.high === 2 && v.level === 2)
  }
  // Por su cuenta y casos raros.
  {
    const w = up(12)
    const v = w.skyVisit
    w.sky.wait = 0
    w.setMineAuto(false)
    check('al pasar por delante, suben solos y vuelven solos', run(w, 4000, () => v.on) && !v.manual && run(w, 600, () => !v.on) && w.sky.wait > SKY.auto.every - 60, `${w.sky.wait}`)
    w.setSkyAuto(false)
    w.sky.wait = 0
    check('con «suben solos» apagado, no suben', !run(w, 1200, () => v.on))
    run(w, 200, () => w.orderSky())
    run(w, 260, () => v.phase === 'ride')
    run(w, 4)
    w.expedition.setSeed(13)
    run(w, 1)
    check('cambiar de mundo en pleno vuelo los devuelve a la isla nueva', !v.on && !w.skyShown && w.skyField === null)
    run(w, 200, () => w.orderSky())
    run(w, 300, () => v.phase === 'work')
    const done = w.sky.peaks
    for (let i = 0; i < 260; i++) { w.now += 1000; w.presence.seen?.(); w.hiddenTick ? w.hiddenTick(1, w.now) : w.update(0.1, w.now) }
    check('oculto, el cielo sigue sin dibujarse', w.sky.peaks > done && Number.isFinite(v.view.x), `${w.sky.peaks - done}`)
    w.load(parseSaveText(saveText(w)), w.now)
    check('al abrir una partida no hay nadie arriba', !v.on && !w.skyShown)
  }
  {
    const w = up(21)
    const p = w.presence
    run(w, 200, () => w.orderSky())
    run(w, 300, () => w.skyVisit.phase === 'work')
    const left = w.skyVisit.left
    p.armed = true
    const nap = (s) => { for (let i = 0; i < s * 30; i++) { w.now += 1000 / 30; p.report(3600, false); w.update(1 / 30, w.now) } }
    nap(90)
    const at = w.skyVisit.left
    nap(60)
    check('sin nadie en la computadora el cielo se queda en pausa y no tapa el campamento', w.resting && !w.skyShown && w.skyVisit.phase === 'work' && w.skyVisit.left === at && at <= left)
    p.seen()
    w.now += 33
    w.update(1 / 30, w.now)
    check('y al volver siguen donde estaban', !w.resting && w.skyShown && w.skyVisit.phase === 'work' && w.skyVisit.left < at)
    const v = new SkyVisit(newSkyState())
    check('una visita sin empezar no hace nada', !v.on && !v.above && v.level === 0 && (v.update(1, null, SPECIALIST_IDS, 1280), !v.on))
  }
}

if (section('7 bis. Enciclopedia de datos reales')) {
  {
    const runs = m.mapRuns()
    const on = new Set(runs.map((r) => r.at))
    const codes = [...new Set(m.SPECIES_IDS.flatMap((id) => m.PALEO_FACTS[id].at))]
    check('el mapamundi cabe en su cuadrícula y tiene todos los países de las fichas', runs.every((r) => r.x >= 0 && r.w > 0 && r.x + r.w <= m.MAP_W && r.y >= 0 && r.y < m.MAP_H) && codes.every((c) => on.has(c)), codes.filter((c) => !on.has(c)).join())
    const near = (code, lon, lat) => runs.some((r) => r.at === code && Math.abs(r.y - ((81 - lat) / 159) * m.MAP_H) <= 2 && r.x - 2 <= ((lon + 180) / 360) * m.MAP_W && r.x + r.w + 2 >= ((lon + 180) / 360) * m.MAP_W)
    check('los países están en su sitio', near('US', -100, 40) && near('MN', 104, 46) && near('AR', -65, -35) && near('AU', 135, -25) && near('BE', 4.5, 50.6) && near('MA', -6, 32) && !runs.some((r) => r.at === 'FR' && r.x < 130))
  }
  const { SPECIES_IDS, PALEO, PALEO_FACTS, TIMELINE, TIMELINE_START, timelineSpan, weightLike, yearsBeforeRex, isDinosaur, isWingspan, eats } = m
  const F = (id) => PALEO_FACTS[id]
  check('las 108 especies tienen ficha real', SPECIES_IDS.length === 108 && SPECIES_IDS.every((id) => F(id) !== undefined) && Object.keys(PALEO_FACTS).length === 108)
  check('nombre científico: «Género especie», sin repetidos', new Set(SPECIES_IDS.map((id) => F(id).sci)).size === 108 && SPECIES_IDS.every((id) => /^[A-Z][a-z]+ [a-z]+$/.test(F(id).sci)))
  check('edades, pesos y años en orden', SPECIES_IDS.every((id) => F(id).ma[0] >= F(id).ma[1] && F(id).ma[1] >= 66 && F(id).ma[0] < TIMELINE_START && (F(id).kg === null || (F(id).kg[0] > 0 && F(id).kg[0] <= F(id).kg[1] && F(id).kg[1] <= 80000)) && F(id).year >= 1820 && F(id).year <= 2026 && F(id).by.length > 2))
  // La edad tiene que caer (al menos en parte) dentro del periodo que ya mostraba el Álbum.
  const era = Object.fromEntries(TIMELINE.map(([n, a, b]) => [n, [a, b]]))
  const off = SPECIES_IDS.filter((id) => { const [a, b] = era[PALEO[id][0]]; return F(id).ma[1] >= a || F(id).ma[0] <= b })
  check('la edad coincide con el periodo geológico', off.length === 0, off.join(', '))
  check('la escala del tiempo es continua hasta hoy', TIMELINE[0][1] === TIMELINE_START && TIMELINE.at(-1)[2] === 0 && TIMELINE.every((s, i) => i === 0 || s[1] === TIMELINE[i - 1][2]))
  check('la franja cabe en la escala', SPECIES_IDS.every((id) => { const [a, b] = timelineSpan(id); return a >= 0 && b <= 100 && a <= b }))
  const regions = new Intl.DisplayNames(['es'], { type: 'region' })
  check('países con código ISO válido y sin repetir', SPECIES_IDS.every((id) => F(id).at.length > 0 && new Set(F(id).at).size === F(id).at.length && F(id).at.every((c) => /^[A-Z]{2}$/.test(c) && regions.of(c) !== c)))
  check('lo que no es dinosaurio queda dicho', ['pteranodon', 'mosasaurus', 'dimetrodon', 'dunkleosteus', 'deinosuchus', 'archelon', 'eryops', 'scutosaurus'].every((id) => !isDinosaur(id)) && ['trex', 'archaeopteryx', 'pachycephalosaurus', 'argentinosaurus', 'yi_qi'].every(isDinosaur))
  check('comparaciones: elefantes, personas y T-Rex', weightLike('argentinosaurus')[0] === 'elephants' && weightLike('trex')[1] === 1.5 && weightLike('dilophosaurus')[0] === 'people' && weightLike('compsognathus') === null && yearsBeforeRex('triceratops') === 0 && yearsBeforeRex('stegosaurus') === 77)
  check('dieta real y envergadura', eats('spinosaurus') === 'fish' && eats('trex') === 'meat' && eats('helicoprion') === 'shells' && isWingspan('quetzalcoatlus') && !isWingspan('trex'))
}

// ---------------------------------------------------------------- 7 ter. destello de impacto
if (section('Destello de impacto suave')) {
  const w = new m.GameWorld({ rng: rngOf(77) })
  w.resize(1280)
  w.skipOnboarding()
  const e = w.expedition.event
  let on = 0, starts = 0, fights = 0, prev = 0, last = -9, close = 99
  for (let i = 0; i < 30 * 120; i++) {
    w.update(1 / 30, 1e9 + i * 33)
    w.events.length = 0
    if (!e.active || e.subdue >= 0) { prev = 0; last = -9; continue }
    // Mucho aguante y mucha cadencia: el peor caso para el parpadeo.
    e.maxHp = e.hp = 1e9
    w.expedition.squad.hp = w.expedition.squad.stats.maxHp
    w.expedition.squad.stats.aps = 4
    fights++
    if (e.hitFlash > 0) on++
    if (e.hitFlash > prev) { starts++; if (last > 0) close = Math.min(close, i / 30 - last); last = i / 30 }
    prev = e.hitFlash
  }
  check('el animal sigue acusando los golpes', starts > 20, `${starts} destellos`)
  check('nunca más de dos destellos por segundo', close >= m.HIT_FLASH.gap - 0.05 && starts / (fights / 30) <= 2, `mínimo ${close.toFixed(2)} s`)
  check('el dibujo se ve limpio la mayor parte del tiempo', on / fights < 0.3, `${Math.round((on / fights) * 100)} % con destello`)
}

// ---------------------------------------------------------------- Fase 7: santuario avanzado
if (section('Fase 7: distritos, guardería, clínica, niveles 7–8, inspectores, encuesta, orden, Ronda General y Safari')) {
  const { ParkSystem, NurserySystem, InspectionSystem, preferredHabitat, districtId, surveyFamily, vocalFamily, SPECIES, SPECIES_IDS } = m
  const world = (ids, n = 2, seed = 33) => {
    const w = newWorld(seed)
    w.skipOnboarding()
    w.settings = { ...w.settings, parkView: 'classic', peaceful: true }
    for (const id of ids) for (let i = 0; i < n; i++) w.park.addDino(id, false)
    w.setMode('park')
    w.funds = 1e9
    w.resources.wood = w.resources.stone = w.resources.rations = 1e6
    w.update(0.05)
    return w
  }
  const run = (w, seconds, dt = 0.05) => { for (let i = 0; i < seconds / dt; i++) { w.update(dt); w.events.length = 0 } }

  // 61. Distritos: tres vecinos seguidos con el mismo hábitat preferido y puesto.
  const forest = SPECIES_IDS.filter((id) => ParkSystem.prototype && preferredHabitat(id) === 'forest' && SPECIES[id].diet !== 'flyer' && SPECIES[id].diet !== 'swimmer').slice(0, 4)
  const d = world(forest.slice(0, 3))
  const before = forest.slice(0, 3).map((id) => d.park.districtOf(id))
  const appeal0 = d.park.appealOf ? d.park.appealOf(forest[0]) : null
  for (const id of forest.slice(0, 3)) d.setHabitat ? d.setHabitat(id, 'forest') : (d.park.enclosure(id).habitat = 'forest')
  d.park.markRosterDirty()
  check('(61) tres recintos seguidos con su hábitat forman un Distrito', before.every((x) => x === null) && forest.slice(0, 3).every((id) => d.park.districtOf(id) === 'forest') && d.park.districtCount === 1, forest.slice(0, 3).map((id) => d.park.districtOf(id)).join())
  check('(61) el letrero va solo en el primero', forest.slice(0, 3).filter((id) => d.park.isDistrictHead(id)).length === 1)
  if (appeal0 !== null) check('(61) y suben su atractivo un 15 %', near4(d.park.appealOf(forest[0]) / appeal0, 1 + m.THEME.appeal) || d.park.appealOf(forest[0]) > appeal0)
  const two = world(forest.slice(0, 2))
  for (const id of forest.slice(0, 2)) two.park.enclosure(id).habitat = 'forest'
  two.park.markRosterDirty()
  check('(61) con dos no basta', two.park.districtCount === 0)
  check('(61) los voladores forman su propio distrito', districtId('pteranodon') === 'sky' && districtId('mosasaurus') === 'water')

  // 62. Guardería.
  const n = world(['triceratops', 'velociraptor', 'mosasaurus'], 2)
  n.park.state.level = m.NURSERY.level - 1
  check('(62) la guardería pide Parque Nv. 3', n.buyNursery() === 'locked')
  n.park.state.level = m.NURSERY.level
  const paid = n.funds
  check('(62) se construye una sola vez, pagando', n.buyNursery() === 'ok' && n.funds === paid - m.NURSERY.cost.funds && n.buyNursery() === 'max' && n.park.plots().some((p) => p.kind === 'nursery'))
  n.park.addDino('triceratops', false, 'normal', true)
  n.park.addDino('mosasaurus', false, 'normal', true)
  n.update(0.05)
  const crib = n.park.walkers.filter((w) => w.crib)
  check('(62) las crías de tierra juegan allí; las del mar, en su recinto', crib.length === 1 && crib[0].species === 'triceratops' && n.park.nurseryBusy)
  const nur = n.park.plots().find((p) => p.kind === 'nursery')
  n.park.camera.set(nur.left - 100, n.park.worldWidth, n.park.width)
  n.settings = { ...n.settings, parkTour: false }
  let kicked = false
  let splashed = false
  let inside = true
  let hop = 0
  for (let i = 0; i < 20 * 120; i++) {
    n.update(0.05)
    n.events.length = 0
    n.park.camera.set(nur.left - 100, n.park.worldWidth, n.park.width)
    const c = n.park.walkers.find((w) => w.crib)
    if (!c) break
    if (n.park.nursery.balls.some((b) => Math.abs(b.vx) > 20)) kicked = true
    if (n.park.nursery.splashes.some((x) => x.t < 0.4)) splashed = true
    if (c.x < nur.left || c.x > nur.right || n.park.nursery.balls.some((b) => b.x < nur.left || b.x > nur.right || b.up < 0)) inside = false
    hop = Math.max(hop, NurserySystem.hop(c))
  }
  check('(62) patean la bola, saltan en los charcos y no se salen', kicked && splashed && inside && hop > 2, `${kicked} ${splashed} ${inside} ${hop.toFixed(1)}`)
  const out = []
  check('(62) el Safari sabe qué crías enseñar', n.park.cribSpecies(out, 3) === 1 && out[0] === 'triceratops')
  n.park.enclosure('triceratops').babyAge = m.NURSERY.seconds + 1
  n.park.enclosure('mosasaurus').babyAge = m.NURSERY.seconds + 1
  n.park.markRosterDirty()
  n.update(0.05)
  check('(62) a los 20 minutos vuelven con los suyos', !n.park.nurseryBusy && n.park.walkers.every((w) => !w.crib))

  // 63. Clínica y vacunas.
  const c = world(['triceratops', 'trex', 'stegosaurus'])
  const slow = c.park.autoSeconds
  c.park.state.level = m.CLINIC.level
  check('(63) sin clínica no se vacuna', c.vaccinate('trex') !== 'ok')
  const built = c.buyClinic()
  c.update(0.05)
  check('(63) la clínica resuelve los incidentes un 30 % antes', built === 'ok' && near4(c.park.autoSeconds / slow, m.CLINIC.autoMult))
  const f0 = c.funds
  check('(63) la vacuna dura cuatro horas y se paga', c.vaccinate('trex') === 'ok' && c.park.enclosure('trex').vaccine === 4 * 3600 && f0 - c.funds === m.CLINIC.vaccineCost * c.park.state.level)
  run(c, 20)
  check('(63) y se va gastando', c.park.enclosure('trex').vaccine < 4 * 3600 && c.park.enclosure('trex').vaccine > 4 * 3600 - 40)
  check('(63) vacunar todos cubre los que faltan', c.vaccinateAll() === 'ok' && ['triceratops', 'trex', 'stegosaurus'].every((id) => c.park.enclosure(id).vaccine > 0) && c.vaccinateAll() === 'max')
  const saved = parseSaveText(saveText(c))
  check('(62 y 63) se guardan', saved && saved.park.clinic === true && saved.park.enclosures.trex.vaccine > 0, saved ? '' : 'no se abre')

  // 64. Niveles 7 y 8.
  const l = world(SPECIES_IDS.slice(0, 16))
  l.park.state.level = 6
  const w6 = l.park.worldWidth
  check('(64) del 6 se pasa al 7 y al 8, y ahí acaba', l.upgradePark() === 'ok' && l.park.state.level === 7 && l.upgradePark() === 'ok' && l.park.state.level === 8 && l.upgradePark() === 'max')
  const kinds = l.park.plots().map((p) => p.kind)
  check('(64) el parque gana la plaza de Genómica y la de la Reserva', kinds.includes('genomics') && kinds.includes('heritage') && kinds.indexOf('heritage') === kinds.length - 3 && l.park.worldWidth > w6)
  check('(64) hasta 12 recintos fijados', l.park.maxPins === 12)

  // 68. Orden de los recintos.
  const row = SPECIES_IDS.filter((id) => SPECIES[id].diet !== 'flyer' && SPECIES[id].diet !== 'swimmer' && l.park.enclosure(id)).slice(0, 4)
  l.park.state.pinned.length = 0
  for (const id of row) l.park.togglePin(id)
  const at = () => l.park.plots().filter((p) => p.kind === 'land').map((p) => p.id).filter((id) => row.includes(id))
  const a0 = at().join()
  check('(68) los fijados salen en el orden elegido', a0 === row.join() && l.movePin(row[0], 1) && at().join() === [row[1], row[0], row[2], row[3]].join(), at().join())
  check('(68) en el borde no se mueve', !l.movePin(row[1], -1))
  check('(68) el orden se guarda', parseSaveText(saveText(l)).park.pinned.slice(0, 2).join() === [row[1], row[0]].join())

  // 65. Inspectores.
  const v = world(['triceratops', 'trex', 'mosasaurus', 'pteranodon'])
  check('(65) vienen miércoles y sábado', [0, 1, 2, 3, 4, 5, 6].filter((x) => InspectionSystem.visitDay(x)).join() === '2,5')
  const ins = v.inspection
  ins.state.contracts = 0
  check('(65) o tras tres contratos', !ins.check(1000, 0, 2, v.park) && ins.check(1000, 0, 3, v.park) && ins.active && ins.crew.length === 3)
  for (const id of ['triceratops', 'trex', 'mosasaurus', 'pteranodon']) {
    const e = v.park.enclosure(id)
    e.welfare = 100
    e.fence = 5
    e.habitat = preferredHabitat(id)
  }
  v.park.addDino('stegosaurus', false)
  v.park.enclosure('stegosaurus').habitat = 'snow'
  v.park.enclosure('stegosaurus').fence = 5
  v.park.enclosure('stegosaurus').welfare = 100
  v.park.enclosure('triceratops').habitat = 'forest'
  v.park.enclosure('trex').habitat = 'plains'
  const rep = ins.measure(v.park)
  check('(65) puntúan bienestar, cercas y hábitats de 0 a 3', rep.points.fences === 3 && rep.points.habitats === 3 && rep.points.welfare >= 2 && rep.score === rep.points.welfare + rep.points.fences + rep.points.habitats, JSON.stringify(rep.points))
  const medals = v.contracts.state.medals
  const cash = v.funds
  let noted = false
  let span = 0
  while (ins.active && span < 400) { v.update(0.05); v.events.length = 0; span += 0.05; if (ins.noting > 0) noted = true }
  check('(65) la visita dura tres minutos, toman notas y dejan rango, subvención y Medallas', Math.abs(span - m.INSPECTION.seconds) < 2 && noted && ins.state.last >= 2 && ins.state.wins[ins.state.last] === 1 && v.funds > cash && v.contracts.state.medals > medals, `${span.toFixed(0)} s, rango ${ins.state.last}`)
  check('(65) los trofeos se guardan', parseSaveText(saveText(v)).inspection.wins.join() === ins.state.wins.join())

  // 66. Encuesta semanal.
  const fams = Array.from({ length: 60 }, (_, i) => surveyFamily(2900 + i))
  check('(66) la encuesta cambia cada semana y pasa por todas las familias', fams.every((f, i) => i === 0 || f !== fams[i - 1]) && new Set(fams).size === m.DINO_FAMILIES.length)
  const sv = world(['triceratops', 'trex'])
  sv.park.survey = vocalFamily('trex')
  check('(66) la familia pedida se reconoce en su recinto', sv.park.inDemand('trex') && !sv.park.inDemand('triceratops'))
  const rate = sv.fundsPerMinute()
  sv.park.survey = null
  check('(66) y da más fondos', rate > sv.fundsPerMinute() || sv.fundsPerMinute() === 0)

  // 69. Ronda General (suministros del parque, no los insumos de campo).
  const PENS = Object.keys(world(['trex']).park.state.supplies)
  const g = world(['triceratops', 'trex', 'stegosaurus'])
  for (const k of PENS) g.park.state.supplies[k] = 0
  for (const id of ['triceratops', 'trex', 'stegosaurus']) g.park.enclosure(id).fence = 1
  const todo = { ...g.roundPending() }
  check('(69) la Ronda ve lo que falta', todo.supplies === PENS.length && todo.fences > 0, JSON.stringify(todo))
  g.generalRound()
  check('(69) y con un clic lo deja al día', PENS.every((k) => g.park.state.supplies[k] >= m.SUPPLIES.cap * m.ROUND.low) && ['triceratops', 'trex', 'stegosaurus'].every((id) => g.park.enclosure(id).fence >= SPECIES[id].fenceReq) && g.generalRound() === 'max')
  const poor = world(['triceratops', 'trex'])
  for (const k of PENS) poor.park.state.supplies[k] = 0
  for (const id of ['triceratops', 'trex']) poor.park.enclosure(id).fence = 1
  poor.funds = 0
  poor.resources.wood = poor.resources.stone = poor.resources.rations = 0
  check('(69) sin recursos no inventa nada', poor.generalRound() !== 'ok' && poor.funds === 0 && poor.park.enclosure('trex').fence === 1)

  // 70. Safari a mano.
  const sa = world(['triceratops', 'trex', 'stegosaurus', 'brachiosaurus', 'mosasaurus', 'pteranodon'])
  sa.settings = { ...sa.settings, parkView: 'safari' }
  sa.park.state.favorite = 'mosasaurus'
  run(sa, 2)
  const from = sa.safari.island
  check('(70) [Isla >] y [< Isla] saltan una isla', sa.safariJump('next') && sa.safari.island === from + 1 && sa.safariJump('prev') && sa.safari.island === from)
  check('(70) al Laboratorio y a la isla favorita', (sa.safari.atStop('lab') || sa.safariJump('lab')) && sa.safari.env === 'lab' && sa.safariJump('favorite') && sa.safari.atStop('favorite') && !sa.safariJump('favorite'))
  run(sa, 30)
  check('(70) y el recorrido sigue solo después', Number.isFinite(sa.safari.camX) && Number.isFinite(sa.safari.roverX))

  // Todo junto: guardar y abrir es idéntico.
  const z = world(SPECIES_IDS.slice(0, 20))
  z.park.state.level = 8
  z.buyNursery()
  z.buyClinic()
  z.vaccinateAll()
  z.inspection.start(z.park)
  run(z, 5)
  const text = saveText(z)
  const back = parseSaveText(text)
  check('la partida con todo se abre igual', back !== null && broken(back).length === 0 && back.park.level === 8 && back.park.nursery === true, back ? broken(back).slice(0, 3).join() : 'null')
}

// ---------------------------------------------------------------- Cuarta lista · Fase 8
if (section('Fase 8: I+D, Barco de Suministros, subvenciones, Simulacro, Sin Fin, retos, reciclaje, hitos, Visitantes y retorno')) {
  const { TECH_IDS, TECH_TREE, TECH_BRANCHES, techCost, parseTech, TECH, BARTER, RAID, RETO, RECYCLE, BUDGET, GRANTS, GRANT_IDS, WEEKLY_MODS, BIOME_IDS, SPECIES_IDS, SPECIES, FIELD_SUPPLIES } = m
  const world = (ids = [], seed = 41) => {
    const w = newWorld(seed)
    w.skipOnboarding()
    w.settings = { ...w.settings, parkView: 'classic', peaceful: true }
    for (const id of ids) for (let i = 0; i < 2; i++) w.park.addDino(id, false)
    w.update(0.05, NOW)
    return w
  }
  const rich = (w) => {
    w.funds = 1e9
    w.resources.wood = w.resources.stone = w.resources.rations = 1e5
    w.contracts.state.fossils = w.contracts.state.medals = w.lab.state.pureAmber = 5000
    return w
  }
  const openAll = (w) => {
    const s = w.expedition.state
    s.riftOpen = s.permianOpen = true
    s.completed.fern_valley = 400
    w.update(0.05, NOW)
    return w
  }
  const goods = (w) => ({ funds: w.funds, wood: w.resources.wood, stone: w.resources.stone, rations: w.resources.rations, fossils: w.contracts.state.fossils, amber: w.lab.state.pureAmber, ...w.supplies })
  const reopen = (w) => {
    const g = parseSaveText(saveText(w))
    const v = newWorld(5)
    v.load(g, NOW)
    return v
  }

  // 71. Centro de I+D.
  check('(71) 15 tecnologías en 3 ramas de 5, sin repetir', TECH_IDS.length === 15 && new Set(TECH_IDS).size === 15 && TECH_BRANCHES.length === 3 && TECH_BRANCHES.every((b) => TECH_TREE[b].length === 5))
  check('(71) cada escalón cuesta más que el anterior', TECH_BRANCHES.every((b) => TECH_TREE[b].every((id, i) => i === 0 || Object.entries(techCost(id)).every(([k, v]) => v > techCost(TECH_TREE[b][i - 1])[k]))))
  const t1 = world(['triceratops'])
  t1.funds = t1.resources.wood = t1.resources.stone = 0
  check('(71) sin fondos no se investiga, y sin la anterior tampoco', t1.buyTech('solar') === 'funds' && t1.buyTech('feeders') === 'locked')
  rich(t1)
  const base = { food: t1.park.foodUse, cap: t1.park.supplyCap, q: t1.incubator.queueMax, rat: t1.rationCap }
  const cost = techCost('solar')
  const had = goods(t1)
  check('(71) se paga con fondos, fósiles, madera y piedra, una sola vez', t1.buyTech('solar') === 'ok' && t1.funds === had.funds - cost.funds && t1.contracts.state.fossils === had.fossils - cost.fossils && t1.resources.wood === had.wood - cost.wood && t1.resources.stone === had.stone - cost.stone && t1.buyTech('solar') === 'max')
  check('(71) los Paneles Solares gastan un 30 % menos', near4(t1.park.powerUse, 1 - TECH.solar) && TECH.solar === 0.3)
  for (const b of TECH_BRANCHES) for (const id of TECH_TREE[b]) if (id !== 'solar') check(`(71) ${id} se investiga en orden`, t1.buyTech(id) === 'ok')
  check('(71) Drones: +20 % de tope; Cápsulas: +2 huecos; Depósito: más raciones', near4(t1.park.supplyCap, base.cap * 1.2) && t1.incubator.queueMax === base.q + 2 && t1.rationCap === base.rat + TECH.depot && t1.park.foodUse < base.food)
  check('(71) el edificio aparece en el Parque', t1.park.plots().some((p) => p.kind === 'rnd') && t1.techMask === 2 ** 15 - 1)
  check('(71) la lista guardada se limpia: huecos, repetidas y basura', parseTech(['feeders', 'cryo', 'cryo', 'thermal', 'x', null, 3]).join() === 'cryo,thermal' && parseTech('x').length === 0 && parseTech(null).length === 0)
  check('(71) y al abrir la partida sigue todo puesto', reopen(t1).techMask === t1.techMask && near4(reopen(t1).park.powerUse, 1 - TECH.solar))

  // 72. Barco de Suministros.
  const key = (o) => JSON.stringify(o)
  let same = true, good = true, arbitrage = 0
  const seen = new Set()
  for (let block = 0; block < 600; block++) for (const park of [1, 4, 8]) {
    const a = m.offersFor(block, park, 5000)
    if (key(a) !== key(m.offersFor(block, park, 5000))) same = false
    if (a.length !== BARTER.slots || a.some((o) => o.give.good === o.get.good || !(o.give.n > 0) || !(o.get.n > 0) || !Number.isInteger(o.give.n) || !Number.isInteger(o.get.n))) good = false
    for (const o of a) seen.add(`${o.give.good}>${o.get.good}`)
  }
  check('(72) mismos 3 trueques para el mismo bloque, siempre enteros y entre cosas distintas', same && good)
  check('(72) salen los del enunciado: madera por piedra, fósiles por ámbar, fondos por insumos', ['wood>stone', 'fossils>amber', 'funds>lure', 'funds>darts'].every((x) => seen.has(x)), [...seen].join())
  // Ir y volver con el mejor cambio posible nunca da ganancia.
  for (const park of [1, 2, 3, 4, 5, 6, 7, 8]) {
    const best = {}
    for (let block = 0; block < 400; block++) for (const o of m.offersFor(block, park, 5000)) best[`${o.give.good}>${o.get.good}`] = o.get.n / o.give.n
    for (const [a, b] of [['wood', 'stone'], ['fossils', 'amber']]) if (best[`${a}>${b}`] * best[`${b}>${a}`] >= 1) arbitrage++
  }
  check('(72) ida y vuelta no regala nada', arbitrage === 0, String(arbitrage))
  const b1 = rich(world(['triceratops']))
  b1.works.barter.lastSeen = 0
  b1.works.barter.block = -1
  for (let i = 0; i < 25; i++) b1.update(0.05, NOW)
  check('(72) el barco atraca con el reloj', b1.works.barter.block === Math.floor(NOW / BARTER.rotateMs) && b1.barterLeft(NOW) > 0 && b1.barterLeft(NOW) <= BARTER.rotateMs)
  // (L5·47) El lote de excedentes tiene su propia prueba.
  b1.works.barter.lot = null
  for (const k of Object.keys(b1.supplies)) b1.supplies[k] = 0
  let exact = true
  for (let i = 0; i < 3; i++) {
    const o = b1.barterOffers[i]
    const x = goods(b1)
    if (!b1.trade(i)) exact = false
    const y = goods(b1)
    if (y[o.give.good] !== x[o.give.good] - o.give.n || y[o.get.good] !== x[o.get.good] + o.get.n) exact = false
    if (b1.trade(i)) exact = false
  }
  check('(72) cada trueque da y quita lo justo, y solo una vez', exact)
  check('(72) con los tres hechos el barco zarpa', !m.docked(b1.works.barter))
  check('(72) atrasar el reloj no trae otro barco', !m.tickBarter(b1.works.barter, NOW - 86_400_000, 1, 0) && b1.works.barter.taken === 7)
  check('(72) dos horas después llega el siguiente', m.tickBarter(b1.works.barter, NOW + BARTER.rotateMs, 1, 0) && b1.works.barter.taken === 0 && m.docked(b1.works.barter))
  b1.funds = b1.resources.wood = b1.resources.stone = b1.resources.rations = b1.contracts.state.fossils = b1.lab.state.pureAmber = 0
  check('(72) sin material no hay trato', [0, 1, 2].every((i) => b1.barterBlock(i) === 'short' && !b1.trade(i)))
  const crateAt = Array.from({ length: 200 }, (_, i) => i).find((n) => m.offersFor(n, 1, 0)[2].get.good === 'lure')
  Object.assign(b1.works.barter, { block: crateAt, park: 1, income: 0, taken: 0 })
  rich(b1)
  b1.supplies.lure = FIELD_SUPPLIES.max
  check('(72) si no cabe, no se cobra', b1.barterBlock(2) === 'full' && !b1.trade(2) && b1.funds === 1e9)

  // 73. Subvenciones.
  check('(73) 10 proyectos de 3 etapas con premio propio', GRANT_IDS.length === 10 && GRANT_IDS.every((id) => { const g = m.grantGoals(id); return g[0] < g[1] && g[1] < g[2] }) && new Set(GRANT_IDS.map((id) => JSON.stringify(m.GRANT_PRIZE[id]))).size === 10)
  check('(73) las metas de censo caben en el catálogo', (() => { const p = m.newGrants().best; m.census(SPECIES_IDS, p); return ['marine', 'feathered', 'permian', 'sky'].every((id) => p[id] >= m.grantGoals(id)[2]) })())
  const g1 = world(SPECIES_IDS.filter((id) => SPECIES[id].diet === 'swimmer').slice(0, 11))
  for (let i = 0; i < 25; i++) g1.update(0.05, NOW)
  check('(73) el Proyecto Mesozoico Marino cuenta los del Oceanario', g1.works.grants.best.marine === 11 && g1.grantsReady >= 1)
  const pal = GRANT_IDS.filter((id) => 'palette' in m.GRANT_PRIZE[id])[0]
  g1.works.grants.best[pal] = 1e9
  const pn = m.GRANT_PRIZE[pal].palette
  const shop = m.SHOP_PALETTES_END ?? 12
  const paid = goods(g1)
  const before = [g1.claimGrant('marine'), g1.claimGrant('marine'), g1.claimGrant('marine'), g1.claimGrant('marine')]
  check('(73) se cobran las tres etapas, una vez cada una', before.join() === 'true,true,true,false' && g1.contracts.state.fossils === paid.fossils + GRANTS.fossils.reduce((a, b) => a + b, 0) && g1.funds > paid.funds)
  for (let i = 0; i < 3; i++) g1.claimGrant(pal)
  check('(73) la tercera abre su marco o su paleta', m.grantMask(g1.works.grants) === ((1 << GRANT_IDS.indexOf('marine')) | (1 << GRANT_IDS.indexOf(pal))) && m.palettePrize(m.grantMask(g1.works.grants), pn) && !m.palettePrize(0, pn) && shop > 0)
  const cheat = m.parseGrants({ claimed: { marine: 3, sky: 99, permian: -4 }, best: { marine: 4, sky: 'x' } })
  check('(73) no vale una etapa sin su meta', cheat.claimed.marine === 1 && cheat.claimed.sky === 0 && cheat.claimed.permian === 0)

  // 74. Simulacro de Contención.
  const open = () => true
  let roster = true
  for (let wk = 0; wk < 300; wk++) {
    const a = m.rushBosses(wk, open)
    if (a.length !== 5 || new Set(a).size !== 5 || a.some((id) => SPECIES[id].diet === 'swimmer') || a.join() !== m.rushBosses(wk, open).join() || m.isSea(m.rushBiome(wk, open))) roster = false
  }
  check('(74) 5 Jefes distintos y de tierra cada semana, siempre los mismos esa semana', roster)
  const plan = m.rushPlan(9, 4000, open)
  check('(74) cada Jefe es más duro que el anterior', plan.foes.length === 5 && RAID.rushPower.every((v, i) => i === 0 || v > RAID.rushPower[i - 1]))
  const locked = world()
  check('(74) y (75) cerrados al empezar', !locked.rushAvailable && !locked.startRush() && !locked.endlessAvailable && !locked.startEndless() && locked.expedition.raid === null)
  const run = (w, seconds, stop) => { for (let i = 0; i < seconds * 10 && !stop?.(); i++) { w.update(0.1, NOW); w.events.length = 0 } }
  const soften = (w, hp, atk) => { for (const f of w.expedition.raid.foes) { f.hp = hp; f.atk = atk } w.expedition.restartWave(true) }
  const r1 = openAll(world(['triceratops']))
  r1.expedition.state.level.fern_valley = 6
  r1.expedition.state.stage = 4
  const where = (s) => JSON.stringify([s.biome, s.level, s.destination, s.stage, s.completed])
  const home = where(r1.expedition.state)
  const kept = [r1.contracts.state.medals, r1.contracts.state.fossils]
  check('(74) se entra desde el Mapa', r1.startRush() && r1.expedition.raid?.kind === 'rush' && r1.expedition.state.destination === 'arena')
  const during = parseSaveText(saveText(r1))
  check('(74) guardar a mitad conserva la expedición de siempre, no la Arena', where(during.expedition) === home && broken(during).length === 0)
  soften(r1, 1e-6, 1e-6)
  const five = r1.expedition.raid
  run(r1, 400, () => r1.expedition.raid === null)
  check('(74) cinco Jefes seguidos y victoria', five.won && five.cleared === 5 && r1.works.raids.wins === 1 && r1.works.raids.best > 0 && r1.works.raids.weekBest === r1.works.raids.best)
  const sum = (l) => l.reduce((a, b) => a + b, 0)
  check('(74) paga medallas y fósiles', r1.contracts.state.medals - kept[0] === sum(RAID.rushMedals) && r1.contracts.state.fossils - kept[1] >= sum(RAID.rushFossils), `${r1.contracts.state.medals - kept[0]} ${r1.contracts.state.fossils - kept[1]}`)
  check('(74) y la expedición sigue donde estaba', r1.expedition.raid === null && where(r1.expedition.state) === home && r1.expedition.squad.healScale === 1)
  const med = r1.contracts.state.medals
  r1.startRush()
  soften(r1, 1e-6, 1e-6)
  run(r1, 400, () => r1.expedition.raid === null)
  check('(74) repetir la misma semana solo mejora la marca', r1.contracts.state.medals === med && r1.works.raids.wins === 2)
  r1.startRush()
  r1.expedition.squad.hp = r1.expedition.squad.stats.maxHp * 0.5
  const h0 = r1.expedition.squad.hp
  const healed = r1.expedition.squad.heal(0.2, 'vet', true)
  check('(74) dentro de la Arena las curas rinden menos', near4(healed / r1.expedition.squad.stats.maxHp, 0.2 * RAID.rushMedicine) && r1.expedition.squad.hp > h0)
  soften(r1, 1e6, 1e6)
  const lost = r1.expedition.raid
  run(r1, 120, () => r1.expedition.raid === null)
  check('(74) caer termina el Simulacro sin castigo', !lost.won && r1.expedition.raid === null && r1.works.raids.wins === 2 && where(r1.expedition.state) === home)
  {
    const starts = [['Simulacro', (w) => w.startRush()], ['Sin Fin', (w) => w.startEndless()], ['Reto', (w) => { const r = w.randomReto(); return w.startReto(w.makeReto(r.biome, r.mods, r.species)) === 'ok' }], ['Semanal', (w) => w.startWeekly()], ['Travesía', (w) => w.startTraverse()]]
    const seen = starts.map(([name, go]) => {
      const w = openAll(world(['triceratops']))
      w.setMode('park')
      return [name, go(w), w.mode]
    })
    check('un desafío empezado desde el Parque lleva la vista a la expedición', seen.every((x) => x[1] && x[2] === 'expedition'), JSON.stringify(seen))
  }
  check('(74) se puede abandonar', r1.startRush() && r1.leaveRaid() && !r1.leaveRaid() && where(r1.expedition.state) === home && r1.expedition.squad.healScale === 1)

  // 75. Expedición Sin Fin.
  let steeper = true
  for (let d = 1; d < 300; d++) {
    const p = (n) => { const f = m.endlessFoe(n); return Math.min(m.enemyHp('trex', 'geothermal_rift', f.level) * f.hp, 1e300) * m.enemyAtk('trex', 'geothermal_rift', f.level) * f.atk }
    if (!(p(d + 1) > p(d))) steeper = false
  }
  check('(75) cada oleada es más dura que la anterior, sin saltos atrás', steeper)
  check('(75) ámbar cada 5 oleadas, y el doble por mejorar el récord', m.isMark(5) && !m.isMark(6) && m.endlessPay(5, 0, 0) === 2 * m.markAmber(5) && m.endlessPay(5, 0, 5) === m.markAmber(5) && m.endlessPay(5, 5, 5) === 0 && m.endlessPay(10, 0, 5) === m.markAmber(5) + 2 * m.markAmber(10))
  check('(75) quien vuelve empieza más abajo, si puede con ello', m.endlessStart(0, 1e9) === 1 && m.endlessStart(40, 1e9) === 21 && m.endlessStart(40, 1) === 1)
  const e1 = openAll(world(['triceratops']))
  const e0 = e1.lab.state.pureAmber
  check('(75) se entra a la Sima', e1.startEndless() && e1.expedition.state.destination === 'shaft' && e1.expedition.biome === 'geothermal_rift')
  const deep = e1.expedition.raid
  run(e1, 900, () => { e1.expedition.squad.hp = e1.expedition.squad.stats.maxHp; const v = e1.expedition.event; if (v.active) { v.hp = Math.min(v.hp, 1); v.shield = 0 } return deep.cleared >= 6 })
  check('(75) se baja oleada a oleada y se cobra la marca', deep.cleared >= 6 && e1.works.raids.depth === deep.cleared && e1.lab.state.pureAmber - e0 >= m.endlessPay(5, 0, 0), `${deep.cleared} ${e1.works.raids.depth}`)
  run(e1, 200, () => { if (e1.expedition.raid && e1.expedition.raid.outro <= 0) e1.expedition.squad.hp = Math.min(e1.expedition.squad.hp, 0.01); return e1.expedition.raid === null })
  check('(75) al caer queda el récord y se vuelve a casa', e1.expedition.raid === null && e1.works.raids.depth >= 6 && reopen(e1).works.raids.depth === e1.works.raids.depth)

  // 76. Retos con código.
  let codes = 0, wrong = 0
  const all = new Set()
  for (const biome of BIOME_IDS) for (let i = 0; i < WEEKLY_MODS.length; i++) for (let j = i + 1; j < WEEKLY_MODS.length; j++) {
    if (!m.pairFits(WEEKLY_MODS[i], WEEKLY_MODS[j], biome)) continue
    for (const species of m.retoSpecies(biome)) for (const week of [0, 7, 15]) {
      const r = { biome, mods: [WEEKLY_MODS[i], WEEKLY_MODS[j]], species, week }
      const c = m.encodeReto(r)
      codes++
      all.add(c)
      if (c.length !== 4 || JSON.stringify(m.decodeReto(c)) !== JSON.stringify(r)) wrong++
    }
  }
  check('(76) todos los retos posibles van y vuelven en 4 letras', wrong === 0 && all.size === codes && codes > 5000, `${codes} códigos, ${wrong} mal`)
  let threw = false
  for (const x of ['', 'RETO-', 'RETO-OOOO', '????', 'ABCDE', '\u{1F995}', 'RETO-10IO', 'a'.repeat(5000)]) try { if (m.decodeReto(x) !== null || m.readReto(x) !== null) threw = true } catch { threw = true }
  check('(76) un código roto no es un reto', !threw)
  const c1 = openAll(world(['triceratops']))
  const reto = c1.randomReto()
  const code = c1.makeReto(reto.biome, reto.mods, reto.species)
  check('(76) se crea, se lee dentro de un texto con marca y se compara', code !== null && (() => { const r = c1.importReto(`Prueba mi reto reto-${code.toLowerCase()} · L12 · 3:41, a ver`); return r?.code === code && r.level === 12 && r.time === 221 })() && m.compareMarks({ level: 13, best: 900 }, { level: 12, time: 221 }) === 1 && m.compareMarks({ level: 12, best: 300 }, { level: 12, time: 221 }) === -1 && m.compareMarks({ level: 0, best: 0 }, { level: 12, time: 221 }) === 0)
  check('(76) se juega en su isla con sus dos modificadores', c1.startReto(code) === 'ok' && c1.retoInPlay && c1.expedition.biome === reto.biome && c1.currentReto.species === reto.species)
  const cb = reopen(c1)
  check('(76) sigue en marcha al volver a abrir', cb.works.reto.active === code && cb.currentReto?.biome === reto.biome)
  const mark = m.markOf(c1.works.reto, code)
  check('(76) manda el nivel y luego el tiempo', m.noteReto(mark, 5, 90) && !m.noteReto(mark, 5, 95) && m.noteReto(mark, 5, 80) && !m.noteReto(mark, 4, 10) && mark.level === 5 && mark.best === 80)
  const text = c1.retoShareText(code)
  check('(76) el texto para compartir lleva el código y se vuelve a leer', m.readReto(text)?.code === code && m.readReto(text)?.level === 5 && m.readReto(text)?.time === 80, text)
  c1.stopReto()
  check('(76) y se deja cuando se quiere', c1.currentReto === null && c1.works.reto.active === null && c1.startReto('ZZZZZ') === 'invalid')
  for (let i = 0; i < 40; i++) m.touchMark(c1.works.reto, m.encodeReto(c1.randomReto()))
  check('(76) solo se guardan los más recientes', c1.works.reto.marks.length <= RETO.kept)

  // 77. Seguro y reciclaje.
  const s1 = rich(world(['triceratops']))
  s1.supplies.lure = 1
  const sv = m.salvageOf('lure')
  const w0 = goods(s1)
  check('(77) desmontar devuelve parte del material y nunca más de lo que costó', s1.salvageSupply('lure') && s1.resources.wood === w0.wood + sv.wood && s1.resources.stone === w0.stone + sv.stone && !s1.salvageSupply('lure') && Object.keys(s1.supplies).every((id) => { const a = m.salvageOf(id), b = m.supplyCost(id); return a.wood <= b.wood && a.stone <= b.stone }))
  const cap = s1.rationCap
  s1.resources.rations = cap
  const w1 = goods(s1)
  s1.addResources(RECYCLE.batch * 2 + 3, 0, 0, 0, false)
  check('(77) lo que no cabe se cambia solo por material', s1.resources.rations === cap && s1.resources.wood === w1.wood + 2 * RECYCLE.wood && s1.resources.stone === w1.stone + 2 * RECYCLE.stone && s1.works.recycle.scrap === 3)
  s1.setInsurance('funds')
  const f0 = s1.funds
  s1.addResources(RECYCLE.batch, 0, 0, 0, false)
  check('(77) o por fondos de emergencia', s1.funds >= f0 + RECYCLE.fundsMin)
  s1.setInsurance('off')
  const w2 = goods(s1)
  s1.addResources(RECYCLE.batch * 3, 0, 0, 0, false)
  check('(77) o por nada, si se apaga', JSON.stringify(goods(s1)) === JSON.stringify(w2))
  s1.resources.rations = 25
  s1.resources.bought = 20
  check('(77) las raciones compradas no se reciclan', s1.spareRations === 5 && !s1.recycleRations('funds'))

  // 78. Hitos de presupuesto.
  check('(78) metas crecientes que se turnan las tres mejoras', BUDGET.marks.every((v, i) => i === 0 || v > BUDGET.marks[i - 1]) && ['speed', 'storage', 'queue'].every((p) => m.budgetCount(BUDGET.marks.length, p) === BUDGET.marks.length / 3))
  check('(78) la barra va de 0 a 1 en cada tramo', m.budgetProgress(0) === 0 && m.budgetProgress(BUDGET.marks[0]) === 0 && m.budgetProgress(1e15) === 1 && m.budgetReached(BUDGET.marks[2]) === 3)
  const u1 = world(['triceratops'])
  const q0 = [u1.incubator.queueMax, u1.park.supplyCap]
  u1.stats.totalFunds !== undefined && (u1.stats.totalFunds = BUDGET.marks[2])
  u1.totalFunds = BUDGET.marks[2]
  for (let i = 0; i < 25; i++) u1.update(0.05, NOW)
  check('(78) +2 % de Rover, +5 % de almacén y +1 huevo, y no se pierden', near4(u1.boons.speed, BUDGET.speed) && near4(u1.park.supplyCap, q0[1] * (1 + BUDGET.storage)) && u1.incubator.queueMax === q0[0] + 1 && reopen(u1).incubator.queueMax === q0[0] + 1)

  // 79. Santuario y Visitantes.
  const p1 = world(['triceratops', 'trex'])
  p1.prestige.patents = 500
  const rep = p1.reputation.score ?? p1.reputation.raw ?? null
  let ranks = 0
  while (ranks < 50 && p1.investPatent('visit')) ranks++
  p1.update(1.1, NOW)
  check('(79) la 4.ª rama sube reputación, propinas, cría y Safari', ranks > 0 && p1.boons.reputation > 0 && p1.boons.tips > 0 && p1.boons.breed > 0 && p1.boons.safari > 0 && p1.park.tipBonus === p1.boons.tips && p1.park.breedBonus === p1.boons.breed, `${ranks} ${rep}`)
  check('(79) y se conserva', reopen(p1).endgame.tree.visit === p1.endgame.tree.visit && near4(reopen(p1).boons.tips, p1.boons.tips))
  check('(79) una partida anterior empieza la rama en 0', (() => { const o = JSON.parse(saveText(p1)); delete o.endgame.tree.visit; delete o.works; const g = parseSaveText(JSON.stringify(o)); return g !== null && g.endgame.tree.visit === 0 && g.works.tech.length === 0 })())

  // 80. Retorno: el resumen de la última jornada (sin nadie delante no se gana nada).
  const o1 = openAll(world(['triceratops', 'velociraptor']))
  let clock = NOW
  for (let i = 0; i < 6000; i++) o1.update(0.1, (clock += 100))
  const day = { ...o1.session }
  check('(80) la jornada apunta lo conseguido', day.seconds > 590 && day.seconds < 610 && day.defeats > 0 && day.funds > 0 && day.dna > 0 && day.wood >= 0 && day.last > NOW, JSON.stringify(day))
  const left = saveText(o1, clock)
  const back = (hours) => { const v = newWorld(6); v.load(parseSaveText(left), clock + hours * 3_600_000); return v }
  const rp = back(6).returnReport
  check('(80) al volver tras horas, el resumen es el de la jornada', rp !== null && rp.day.defeats === day.defeats && rp.day.funds === Math.floor(day.funds) && rp.away === 6 * 3600 && Number.isInteger(rp.eggs) && Number.isInteger(rp.low))
  check('(80) una pausa corta no lo saca y sigue la misma jornada', back(0.5).returnReport === null && back(0.5).session.defeats === day.defeats)
  check('(80) tras el resumen empieza otra jornada', back(6).session.seconds === 0 && back(6).session.defeats === 0 && back(6).session.species.length === 0)
  const idle = newWorld(9)
  idle.load(m.emptyGame(NOW), NOW + 9 * 3_600_000)
  check('(80) sin nada jugado no hay resumen', idle.returnReport === null)

  // Todo junto: ida y vuelta exacta, basura y Nueva Reserva.
  const z = openAll(rich(world(['triceratops', 'trex'])))
  for (const id of ['solar', 'feeders', 'cryo', 'mapping']) z.buyTech(id)
  for (let i = 0; i < 25; i++) z.update(0.05, NOW)
  check('el barco comercia en una partida normal', z.trade(0) && z.works.barter.trades === 1)
  z.works.grants.best.births = 200
  z.claimGrant('births')
  z.importReto(`RETO-${code} · L3 · 2:00`)
  z.works.raids.depth = 33
  z.works.raids.best = 222
  const snap = JSON.stringify(z.works)
  const loaded = parseSaveText(saveText(z))
  check('la sección «works» va y vuelve igual', loaded !== null && JSON.stringify(loaded.works) === snap && broken(loaded).length === 0)
  let safe = true
  for (const junk of [null, 5, 'x', [], { tech: {}, barter: 'x', recycle: [], grants: 4, raids: { depth: -5, best: 'NaN' }, reto: { marks: [null, 3, { code: 'OOOO' }], active: 'ZZZZ' } }, { barter: { block: 1e400, taken: 99, park: 1e9 }, raids: { depth: 1e99 } }]) {
    const o = JSON.parse(saveText(z))
    o.works = junk
    const g = parseSaveText(JSON.stringify(o))
    if (!g || broken(g).length > 0 || g.works.tech.length !== 0 || g.works.raids.depth < 0 || g.works.barter.taken > 7 || g.works.reto.active !== null || g.funds !== loaded.funds) { safe = false; continue }
    const v = newWorld(8)
    v.load(g, NOW)
    for (let i = 0; i < 50; i++) v.update(0.1, NOW + i * 100)
    if (broken(v.toSaveData(NOW)).length > 0) safe = false
  }
  check('una sección «works» rota no afecta al resto', safe)
  z.chronicleComplete = true
  z.startEndless()
  check('la Nueva Reserva conserva I+D, subvenciones, marcas y retos', z.newReserve() && z.works.tech.length === 4 && z.works.grants.claimed.births >= 1 && z.works.raids.depth === 33 && z.works.reto.marks.length >= 1 && z.expedition.raid === null && z.park.plots().some((p) => p.kind === 'rnd') && near4(z.park.powerUse, 1 - TECH.solar))
}

// ---------------------------------------------------------------- la historia solo avanza con alguien delante
if (section('La historia solo avanza con la computadora en uso')) {
  const { PRESENCE, RETURN, BARTER, CONTRACTS, parsePresence } = m
  /** Todo lo que se guarda, salvo la hora del guardado. */
  const frozen = (w) => { const d = JSON.parse(saveText(w)); delete d.savedAt; delete d.lastSavedTimestamp; return JSON.stringify(d) }
  const g = parseSaveText(JSON.stringify(Object.assign({ ...base, version: SAVE.version }, ...layers)))
  const start = (seed = 21) => { const w = newWorld(seed); w.load(structuredClone(g), NOW); w.presence.armed = true; return w }
  /** Juega `seconds` s; `now` es el reloj real. */
  const play = (w, seconds, now, step = 0.1) => { for (let i = 0; i < Math.round(seconds / step); i++) w.update(step, (now += step * 1000)); return now }

  const w = start()
  let now = play(w, 60, NOW)
  check('con alguien delante, la partida avanza', !w.resting && w.session.seconds >= 59 && w.expedition.distance > 0)
  now = play(w, PRESENCE.minutes * 60 - 70, now)
  check('unos minutos de lectura no la paran', !w.resting)
  now = play(w, 11, now)
  check('tras el límite sin uso, el equipo vuelve a la base', w.resting)
  const before = frozen(w)
  const hp = w.expedition.squad.hp
  const t0 = w.time
  now = play(w, 1200, now)
  check('en la base no cambia nada de la partida', frozen(w) === before && w.expedition.squad.hp === hp)
  check('pero la escena sigue viva', w.time > t0 + 1199)
  check('no se puede tocar lo que no se ve', (() => { for (let x = 0; x < 1280; x += 8) for (let y = 20; y < 136; y += 8) if (w.isInteractiveAt(x, y) || w.click(x, y)) return false; return true })())
  for (let i = 0; i < 600; i++) w.hiddenTick(1, (now += 1000))
  check('con la ventana oculta tampoco', frozen(w) === before)
  w.presence.seen()
  // Cansado a propósito: así se ve que el descanso cura. En ese primer paso ya puede caerle un golpe, de ahí el margen.
  w.expedition.squad.hp = w.expedition.squad.stats.maxHp * 0.4
  now = play(w, 0.1, now)
  check('al volver sale enseguida, con el equipo descansado', !w.resting && w.expedition.squad.hp >= w.expedition.squad.stats.maxHp * 0.85, `${w.expedition.squad.hp} / ${w.expedition.squad.stats.maxHp}`)
  check('al volver se cuenta: con un aviso o, si hubo visita en el campamento, con su tarjeta', w.returnReport?.visit !== undefined || w.toasts.items.some((x) => x.title === m.t('toast.backToWork') || x.title === m.t('toast.bornAway')), JSON.stringify(w.toasts.items.map((x) => x.title)))
  now = play(w, 5, now)
  check('y la partida sigue donde estaba', frozen(w) !== before && w.session.seconds >= PRESENCE.minutes * 60)

  // Lo que dice el sistema operativo.
  const lk = start(22)
  now = play(lk, 5, NOW)
  lk.presence.report(0, true)
  now = play(lk, 0.1, now)
  check('al bloquear la sesión se van a la base en el acto', lk.resting)
  lk.presence.seen()
  now = play(lk, 0.1, now)
  check('y no vuelven hasta que se desbloquea', lk.resting)
  lk.presence.report(1, false)
  now = play(lk, 0.1, now)
  check('al desbloquear siguen', !lk.resting)
  const sl = start(23)
  now = play(sl, 5, NOW)
  const slept = frozen(sl)
  sl.update(0.1, (now += 3 * 3_600_000))
  check('la computadora suspendida cuenta como ausencia', sl.resting && frozen(sl) === slept)
  sl.presence.report(0, false)
  sl.update(0.1, (now += 1000))
  check('una ausencia de horas sin apenas haber jugado no saca resumen', !sl.resting && sl.returnReport === null)
  const pz = start(24)
  now = play(pz, 5, NOW)
  pz.endPause((now += 3 * 3_600_000))
  pz.update(0.1, (now += 100))
  check('volver de una pausa pedida a mano no manda a nadie a la base', !pz.resting)

  // Minutos elegidos en Ajustes.
  for (const min of PRESENCE.options) {
    const c = start(25)
    c.settings = { ...c.settings, restMinutes: min }
    let at = play(c, min * 60 - 1, NOW, 0.1)
    const on = !c.resting
    at = play(c, 2, at)
    check(`descanso a los ${min} min`, on && c.resting)
  }
  const sane = (v) => m.parseSettings({ restMinutes: v }).restMinutes
  check('los minutos rotos o desconocidos vuelven a 3', sane(5) === 5 && [0, 2, 99, '5', null, NaN, undefined].every((v) => sane(v) === PRESENCE.minutes))
  check('sin saber si hay alguien, se da por hecho que sí', (() => { const c = newWorld(26); c.load(structuredClone(g), NOW); play(c, 900, NOW); return !c.resting })())

  // Pomodoro: el foco espera; el descanso, no.
  const p = start(27)
  p.startPomodoro(NOW)
  now = play(p, 100, NOW)
  p.presence.report(0, true)
  now = play(p, 0.1, now)
  const leftBefore = p.pomodoro.remaining(now)
  const logged = JSON.stringify(p.focusLog.days)
  now = play(p, 3600, now, 0.1)
  check('el foco espera a que vuelvas', p.pomodoro.isFocus && Math.abs(p.pomodoro.remaining(now) - leftBefore) < 0.3 && JSON.stringify(p.focusLog.days) === logged, `${leftBefore} ${p.pomodoro.remaining(now)}`)
  p.presence.report(0, false)
  const left = p.pomodoro.remaining(now)
  for (let i = 0; i < left * 10 + 5; i++) { p.presence.seen(); p.update(0.1, (now += 100)) }
  check('y se completa al trabajar lo que faltaba', p.pomodoro.state === 'break' && p.pomodoro.completed === g.pomodoros + 1)
  p.presence.report(0, true)
  now = play(p, 400, now)
  check('el descanso del Pomodoro sí corre sin nadie', p.resting && p.pomodoro.remaining(now) === 0)
  p.presence.report(0, false)
  now = play(p, 0.2, now)
  check('y al volver ya se puede empezar otro', p.pomodoro.state === 'idle')

  // Encargos y barco: su reloj no cuenta las ausencias.
  const c1 = start(28)
  now = play(c1, 3, NOW)
  const block = [c1.contracts.state.block, c1.works.barter.block]
  const wait = c1.barterLeft(now)
  c1.presence.report(0, true)
  now = play(c1, 1, now)
  check('la cuenta del barco se para', Math.abs(c1.barterLeft(now + 3_600_000) - wait) < 1100)
  now += 9 * 3_600_000
  c1.presence.report(0, false)
  c1.presence.resume()
  now = play(c1, 2, now)
  check('nueve horas fuera no cambian los contratos ni se llevan el barco', c1.contracts.state.block === block[0] && c1.works.barter.block === block[1] && Math.abs(c1.barterLeft(now) - wait) < 6000, `${wait} ${c1.barterLeft(now)}`)
  const c2 = newWorld(29)
  c2.load(parseSaveText(saveText(c1, now)), now + 30 * 3_600_000)
  play(c2, 2, now + 30 * 3_600_000)
  check('ni con el juego cerrado', c2.contracts.state.block === block[0] && c2.works.barter.block === block[1])
  check('con la computadora en uso sí llegan', (() => { const at = now + 30 * 3_600_000 + BARTER.rotateMs + CONTRACTS.rotateMs; c2.update(1, at); play(c2, 1.5, at); return c2.contracts.state.block > block[0] && c2.works.barter.block > block[1] })())

  // Juego cerrado: ni fondos, ni bajas, ni gasto de suministros.
  const k = start(30)
  k.incubator.state.queue.length = 0
  for (const id of m.SPECIES_IDS) if (k.park.enclosure(id)) k.park.enclosure(id).egg = -1
  k.park.state.enclosures.triceratops.vaccine = 500
  now = play(k, 4, NOW)
  const shut = parseSaveText(saveText(k, now))
  const again = newWorld(31)
  again.load(structuredClone(shut), now + 20 * 3_600_000)
  const keep = ['funds', 'totalFunds', 'resources', 'incubator', 'supplies', 'genome', 'works', 'contracts']
  // Los contadores que no se guardan (la próxima ración) no cuentan: se comparan los dos guardados.
  const pick = (w2) => { const d = parseSaveText(saveText(w2, now)); return JSON.stringify([...keep.map((n) => d[n]), d.park.supplies, d.park.enclosures, Object.values(d.album.entries).map((e) => [e.rescued, e.photos])]) }
  check('con el juego cerrado no se gana ni se gasta nada', pick(again) === pick(k))

  // Los huevos no esperan a nadie.
  const { INCUBATOR, SPECIES } = m
  const eggs = (seed, queue, hatched = 1) => {
    const v = start(seed)
    v.incubator.state.hatched = hatched
    v.incubator.state.queue.length = 0
    for (const species of queue) v.incubator.state.queue.push({ species, progress: 0, rare: false, amber: false, catalyst: false, crystal: false })
    return v
  }
  const speed = (v) => (v.incubator.rate / (v.focused ? INCUBATOR.focusRate : INCUBATOR.restRate)) * INCUBATOR.restRate
  const e1 = eggs(32, ['trex', 'triceratops'])
  now = play(e1, 1.5, NOW)
  const pace = speed(e1)
  const p0 = e1.incubator.current.progress
  e1.presence.report(0, true)
  now = play(e1, 1800, now, 1)
  const same = e1.incubator.current.progress
  e1.presence.report(0, false)
  now = play(e1, 0.1, now)
  check('los huevos se incuban con el equipo en la base, a ritmo de reposo', same < p0 + 2 && Math.abs(e1.incubator.current.progress - p0 - 1800 * pace) < 1800 * pace * 0.02, `${e1.incubator.current.progress} ${p0 + 1800 * pace}`)
  const e2 = eggs(33, ['triceratops', 'velociraptor', 'trex'])
  now = play(e2, 1.5, NOW)
  e2.park.enclosure('triceratops').egg = 600
  const herd = e2.park.enclosure('triceratops').count
  const night = parseSaveText(saveText(e2, now))
  const open = (hours) => { const v = newWorld(34); v.load(structuredClone(night), now + hours * 3_600_000); return v }
  const dawn = open(10)
  check('tras una noche nacen los que han llegado, en su orden', dawn.returnReport !== null && dawn.returnReport.born.join() === 'triceratops,velociraptor,triceratops' && dawn.returnReport.eggs === 1, JSON.stringify(dawn.returnReport?.born))
  check('y el siguiente aprovecha lo que sobró', dawn.incubator.current.species === 'trex' && dawn.incubator.current.progress > 600 && dawn.incubator.current.progress < SPECIES.trex.incubationMinutes * 60)
  check('las crías llegan al Parque', dawn.park.enclosure('triceratops').count === herd + 2 && dawn.incubator.state.hatched === 3)
  check('la racha del día no se gana durmiendo', dawn.streak.state.count === open(0).streak.state.count)
  check('un rato fuera no abre nada antes de tiempo', open(0.1).incubator.state.queue.length === 3 && open(0.1).incubator.current.progress > night.incubator.queue[0].progress)
  const e3 = eggs(35, ['trex'], 0)
  check('el primer huevo de la partida es corto', e3.incubator.eggTime('trex') === INCUBATOR.firstEggMinutes * 60 && eggs(36, ['trex']).incubator.eggTime('trex') === SPECIES.trex.incubationMinutes * 60)
  check('los demás duran horas según su rareza', m.SPECIES_IDS.every((id) => SPECIES[id].incubationMinutes >= 60 && SPECIES[id].incubationMinutes <= 480))
  check('un guardado anterior conserva lo incubado', (() => { const o = JSON.parse(saveText(e2)); o.incubator.queue[0].progress = 400; const now2 = parseSaveText(JSON.stringify(o)).incubator.queue[0].progress; delete o.session; return now2 === 400 && parseSaveText(JSON.stringify(o)).incubator.queue[0].progress === 400 * INCUBATOR.legacyScale })())

  // Sección del guardado.
  const junk = [null, 7, [], 'x', { seconds: -3, funds: 1 / 0, species: ['nadie', 'trex', 'trex', 4], last: 'ayer', gone: -9 }, { species: {}, last: -1 }]
  check('una sección «session» rota se sanea sola', junk.every((v) => { const o = JSON.parse(saveText(w)); o.session = v; const r = parseSaveText(JSON.stringify(o)); return r !== null && broken(r).length === 0 && r.session.seconds === 0 && r.session.gone === 0 && r.session.species.length <= 1 && r.session.last >= 0 }))
  check('la jornada va y vuelve igual', JSON.stringify(parseSaveText(saveText(w)).session) === JSON.stringify(w.toSaveData(NOW).session))
  check('el mensaje de Windows se valida', parsePresence({ idle: 4, locked: 'x' }).locked === false && parsePresence({ idle: 4, locked: true }).locked && [null, 3, {}, { idle: -1 }, { idle: 'a' }, { idle: NaN }].every((v) => parsePresence(v) === null))
  check('el resumen pide una ausencia más larga que el descanso más largo', RETURN.awaySeconds > Math.max(...PRESENCE.options) * 60)
}

// ---------------------------------------------------------------- 8. textos dinámicos
// ---------------------------------------------------------------- los 6 bloques de balance
for (const [name, run] of BALANCE) if (section(name)) run({ m, check, say, row, rngOf, broken, newWorld, NOW, root })

// ---------------------------------------------------------------- Lista 4, Fase 9
if (section('Fase 9: gramola, capa Apex, campanas, accesos rápidos, tu día, Pomodoro a medida, descansos y novedades')) {
  const D = m.DEFAULT_SETTINGS
  const load = (settings) => parseSaveText(JSON.stringify({ ...newWorld(3).toSaveData(NOW), settings }))?.settings

  // (81) Gramola: tres nocturnos nuevos, pieza a mano y modo dinámico.
  const ms = new m.MusicSystem(rngOf(1))
  const night3 = [['ochre_dunes', 'dunes', 'oasis'], ['primordial_canopy', 'canopy', 'mist'], ['permian_basin', 'permian', 'tide']]
  for (const [biome, day, night] of night3) {
    ms.settle(null, biome, 0)
    check(`${day}: de día su pieza y de noche, en calma, la nueva`, ms.choose('calm', false) === day && ms.choose('calm', true) === night && ms.choose('focus', true) === night)
    check(`${day}: con acción sigue la suya, también de noche`, ms.choose('field', true) === day && ms.choose('boss', true) === day)
    const p = m.placesOf(night)
    check(`${night}: la gramola sabe dónde suena`, p.night && p.biomes.length === 1 && p.biomes[0] === biome && !m.placesOf(day).night)
  }
  check('las 18 piezas suenan en algún sitio', m.MUSIC_SCENES.every((s) => { const p = m.placesOf(s); return p.corner !== null || p.biomes.length > 0 }))
  ms.settle(null, 'fern_valley', 9)
  check('un lugar sin nocturno no cambia de noche', ms.choose('calm', true) === 'jungle')
  ms.applyPrefs({ ...ms.prefs, musicPiece: 'lagoon' })
  check('la pieza elegida suena en todas partes, de día y de noche', ['calm', 'focus', 'field', 'boss'].every((x) => ms.choose(x, false) === 'lagoon' && ms.choose(x, true) === 'lagoon'))
  check('y siempre por su cara tranquila', ms.moodFor({ park: false, boss: true, peaceful: false, focus: false }, 1) === 'calm' && ms.moodFor({ park: false, boss: false, peaceful: false, focus: true }, 2) === 'focus')
  check('al volver a «Dinámico» manda otra vez el lugar', (ms.applyPrefs({ ...ms.prefs, musicPiece: 'auto' }), ms.choose('calm', false) === 'jungle'))
  const mix = m.studyBeds([0.5, 0, 1, 0, 0], false)
  check('la mezcla: a cero, silencio; a media carrera, menos de la mitad', mix.fire === undefined && mix.sea > 0 && mix.rain > mix.sea * 0.2 && mix.rain < mix.sea * 0.5)

  // (82) Capa del Hito Apex: opcional, muy suave y con entrada y salida lentas.
  const climb = new m.MusicSystem(rngOf(2))
  let clock = 0
  const swell = (near, seconds) => { let max = 0; for (let i = 0; i < seconds * 5; i++) { const was = climb.apex; climb.swell(near, (clock += 0.2)); max = Math.max(max, Math.abs(climb.apex - was)) } return max }
  const inStep = swell(true, 30), up = climb.apex
  const outStep = swell(false, 6), half = climb.apex
  swell(false, 90)
  check('entra y sale sin escalones, y el alivio es más lento', up > 0.95 && inStep < 0.08 && outStep < inStep && half > 0.3 && climb.apex === 0, `${up.toFixed(2)} ${inStep.toFixed(3)} ${outStep.toFixed(3)} ${half.toFixed(2)}`)
  climb.applyPrefs({ ...climb.prefs, musicApex: false })
  check('se puede apagar', (swell(true, 30), climb.apex === 0))
  const band = (apex, mood = 'field', tension = 0.12, scene = 'jungle') => {
    const c = new m.Composer(rngOf(4), scene)
    const out = { drum: 0, tick: 0, shaker: 0, bass: 0, loud: 0, notes: 0 }
    for (let i = 0; i < 48; i++) for (const n of c.next(mood, false, tension, apex).notes) { out.notes++; if (n.voice in out) { out[n.voice]++; out.loud = Math.max(out.loud, n.voice === 'bass' ? 0 : n.velocity) } }
    return out
  }
  const off = band(0, 'calm', 0), on = band(1, 'calm', 0)
  check('sin Hito Apex la música en calma no lleva percusión', off.drum + off.tick + off.shaker === 0)
  check('con él se oyen bajo, bombo, aro y arena, muy flojos', on.drum > 40 && on.tick > 40 && on.shaker > 40 && on.bass > off.bass && on.loud < 0.4, JSON.stringify(on))
  check('en una contención no se añade nada: ya suena la suya', JSON.stringify(band(1, 'boss', 0.9)) === JSON.stringify(band(0, 'boss', 0.9)))
  check('todas las piezas la llevan a su compás', m.MUSIC_SCENES.every((s) => { const x = band(1, 'calm', 0, s); return x.drum >= 40 && x.shaker > 20 }))

  // (83/86) Sonidos propios: discretos y con la misma fuerza en las tres campanas.
  const loudness = (name) => { const x = m.bakeEffect(name), w = Math.floor(m.FX_RATE * 0.2); let best = 0; for (let i = 0; i + w < x.length; i += w >> 1) { let s = 0; for (let k = 0; k < w; k++) s += x[i + k] ** 2; best = Math.max(best, Math.sqrt(s / w)) } return best }
  const bells = ['bellField', 'bellHarp', 'bellSonar'].map(loudness)
  check('las tres campanas suenan igual de fuerte (±1,5 dB)', 20 * Math.log10(Math.max(...bells) / Math.min(...bells)) < 1.5, bells.map((x) => x.toFixed(3)).join(' '))
  check('cada momento tiene su sonido', ['tab', 'skeleton', 'inclusion', 'combo', 'eyeDone', 'bellField', 'bellHarp', 'bellSonar'].every((n) => m.SOUND_NAMES.includes(n)))
  check('pasar de pestaña es un roce brevísimo', m.bakeEffect('tab').length / m.FX_RATE < 0.2)

  // (84) Accesos rápidos.
  check('se eligen dos de ocho; el tercero echa al más antiguo', JSON.stringify(m.pickQuick(['mode', 'pomodoro'], 'photo')) === '["pomodoro","photo"]' && JSON.stringify(m.pickQuick(['mode', 'pomodoro'], 'mode')) === '["mode","pomodoro"]' && m.HUD_ACTIONS.length === 8)
  check('cualquier serie de clics deja siempre dos distintos', (() => { const r = rngOf(8); let q = D.hudQuick; for (let i = 0; i < 400; i++) { q = m.pickQuick(q, m.HUD_ACTIONS[Math.floor(r() * m.HUD_ACTIONS.length)]); if (q.length !== 2 || q[0] === q[1]) return false } return true })())
  check('durante el tutorial se ven los de partida', m.shownQuick(['photo', 'leader'], true, D.hudQuick) === D.hudQuick && m.shownQuick(['photo', 'leader'], false, D.hudQuick)[0] === 'photo')
  check('un guardado roto vuelve a los de partida', [undefined, 'mode', ['mode'], ['mode', 'mode'], ['mode', 'cheat'], [1, 2]].every((v) => JSON.stringify(load({ hudQuick: v })?.hudQuick) === JSON.stringify(D.hudQuick)) && JSON.stringify(load({ hudQuick: ['photo', 'peaceful'] })?.hudQuick) === '["photo","peaceful"]')

  // Ajustes nuevos: saneados y con la opción antigua heredada.
  const bad = load({ musicPiece: 'nada', mixRain: 7, mixFire: -2, mixSea: 'x', pomoPreset: 'eterno', pomoFocus: 900, pomoBreak: 0, pomoBell: 5, breakTip: 'pizza', theme: 'rosa' })
  check('valores fuera de rango se corrigen', bad && bad.musicPiece === 'auto' && bad.mixRain === 1 && bad.mixFire === 0 && bad.mixSea === 0 && bad.pomoPreset === D.pomoPreset && bad.pomoFocus === 90 && bad.pomoBreak === 2 && bad.pomoBell === 'field' && bad.breakTip === 'off' && bad.theme === 'slate', JSON.stringify(bad))
  const good = load({ musicPiece: 'tide', mixRain: 0.35, pomoPreset: 'custom', pomoFocus: 75, pomoBreak: 12, pomoBell: 'sonar', breakTip: 'both', theme: 'arctic', musicApex: false })
  check('y los buenos se conservan', good && good.musicPiece === 'tide' && good.mixRain === 0.35 && good.pomoPreset === 'custom' && good.pomoFocus === 75 && good.pomoBreak === 12 && good.pomoBell === 'sonar' && good.breakTip === 'both' && good.theme === 'arctic' && good.musicApex === false)
  check('quien oía la fogata la conserva en la mezcla', load({ musicCrackle: true })?.mixFire === 0.4 && load({})?.mixFire === 0)

  // (86) Pomodoro a medida.
  check('duraciones de cada perfil', JSON.stringify(['micro', 'short', 'long', 'custom'].map((pomoPreset) => m.pomodoroPlan({ pomoPreset, pomoFocus: 75, pomoBreak: 12 }))) === '[[900,180],[1500,300],[3000,600],[4500,720]]')
  {
    const w = newWorld(5)
    w.settings = { ...w.settings, pomoPreset: 'custom', pomoFocus: 10, pomoBreak: 2 }
    const t0 = Date.now()
    w.startPomodoro(t0)
    check('el reloj arranca con los minutos elegidos', w.pomodoro.state === 'focus' && Math.abs(w.pomodoro.remaining(t0) - 600) < 1)
  }

  // (85) Tu día frente a los 7 anteriores.
  {
    const today = new Date(2026, 5, 10, 12), key = (k) => m.dayKeyAt(today, -k)
    const log = new m.DayLog([])
    log.add(key(0), 'pomodoros', 3); log.add(key(0), 'rescued'); log.add(key(1), 'pomodoros', 2); log.add(key(3), 'rescued', 4); log.add(key(9), 'pomodoros', 50)
    const focus = [{ day: key(0), secs: [600, 300, 0, 0] }, { day: key(1), secs: [1200, 0, 0, 0] }, { day: key(5), secs: [0, 0, 2400, 0] }, { day: key(8), secs: [9999, 0, 0, 0] }]
    const r = log.report(focus, today, m.newDayReport())
    check('hoy: enfoque, Pomodoros y rescates', r.focus === 900 && r.pomodoros === 3 && r.rescued === 1)
    check('la media solo cuenta días de uso de los 7 anteriores', r.days === 3 && r.avgFocus === 1200 && near4(r.avgPomodoros, 2 / 3) && near4(r.avgRescued, 4 / 3), JSON.stringify(r))
    check('el objeto se reutiliza sin arrastrar nada', JSON.stringify(log.report(focus, today, r)) === JSON.stringify(log.report(focus, today, m.newDayReport())))
    const fresh = new m.DayLog([]).report([], today, m.newDayReport())
    check('recién instalado: sin media y sin NaN', fresh.days === 0 && Object.values(fresh).every((x) => x === 0))
    for (let k = 0; k < 500; k++) log.add(m.dayKeyAt(today, -k), 'rescued')
    check('el diario no crece sin límite', log.days.length === m.FOCUS_LOG.keepDays && log.days.at(-1).day === key(0))
    check('un diario roto se limpia', JSON.stringify(m.parseDayLog([null, { day: 'ayer' }, { day: '2026-06-01', pomodoros: -4, rescued: 2.9 }, { day: '2026-06-01', pomodoros: 9 }, { day: '2026-05-30', pomodoros: Infinity }])) === '[{"day":"2026-05-30","pomodoros":0,"rescued":0,"hatched":0},{"day":"2026-06-01","pomodoros":0,"rescued":2,"hatched":0}]' && m.parseDayLog('x').length === 0)
    const w = newWorld(6)
    w.dayLog.add(m.dateKey(new Date()), 'rescued', 2)
    const back = parseSaveText(saveText(w))
    check('se guarda y se carga', back?.dayLog.length === 1 && back.dayLog[0].rescued === 2)
    const old = JSON.parse(saveText(w)); delete old.dayLog; delete old.novelty
    const o = parseSaveText(JSON.stringify(old))
    check('una partida anterior carga sin la sección', o !== null && o.dayLog.length === 0 && o.novelty === null)
  }

  // (87) Agua y estiramientos.
  {
    const run = (want, seconds, busyUntil = 0, on = true) => { const c = new m.BreakCare(), seen = []; let shown = 0; for (let t = 0; t < seconds; t += 0.1) { const was = c.tip; c.update(0.1, on, t < busyUntil, want); if (c.tip && !was) seen.push([c.tip, t]); if (c.tip) shown += 0.1 } return { seen, shown } }
    const B = m.BREAK_CARE
    check('apagado de fábrica y apagado no molesta', D.breakTip === 'off' && run('off', 900).seen.length === 0 && run('water', 900, 0, false).seen.length === 0)
    const short = run('water', 180)
    check('en un descanso corto, un solo aviso breve', short.seen.length === 1 && Math.abs(short.shown - B.seconds) < 0.5, JSON.stringify(short))
    const both = run('both', 600)
    check('con «ambos» se turnan', both.seen.length >= 2 && both.seen[0][0] === 'water' && both.seen[1][0] === 'stretch')
    check('espera a que acabe la pausa visual', run('stretch', 60, 20).seen[0][1] >= 20 + B.delay - 0.3)
    const c = new m.BreakCare()
    let jump = 0, last = 0
    for (let t = 0; t < 40; t += 0.1) { c.update(0.1, true, false, 'water'); jump = Math.max(jump, Math.abs(c.alpha - last)); last = c.alpha }
    check('entra y sale con suavidad', jump < 0.25, jump.toFixed(2))
  }
  {
    // El equipo sale del Laboratorio, descansa en la plaza y hace lo que se recuerda.
    const team = new m.BreakTeam(), order = [...m.SPECIALIST_IDS]
    const right = 900
    let far = 0, out = 0
    const moves = new Set()
    const step = (seconds, want, tip = null, clear = true) => { for (let t = 0; t < seconds; t += 1 / 30) { const was = team.cast.members.map((x) => x.x); team.step(1 / 30, want, true, clear, right, order, tip); team.cast.members.forEach((x, i) => { if (!x.aboard) { if (was[i] !== undefined) far = Math.max(far, Math.abs(x.x - was[i])); if (x.x < 0 || x.x > right) out++; moves.add(x.move) } }) } }
    step(40, true)
    check('salen todos a la plaza, sin saltos y sin salirse', team.on && team.cast.members.every((x) => !x.aboard) && far < 4 && out === 0, `${far.toFixed(1)} px, ${out} fuera`)
    moves.clear(); step(6, true, 'stretch')
    check('con el aviso de estirarse, se estiran', moves.has('stretch'), [...moves].join())
    moves.clear(); step(2, true); step(6, true, 'water')
    check('con el de agua, beben', moves.has('drink'), [...moves].join())
    step(60, false)
    check('al acabar vuelven dentro', !team.on)
    team.step(1 / 30, true, true, true, right, order, null); step(3, true, null, false)
    check('una emergencia los retira sin cortes', !team.on || team.alpha === 0)
    // En la plaza más pequeña y en la mediana: a los 14 s ya están los seis fuera, separados y no en la puerta.
    for (const kind of ['base', 'centre']) {
      const t = new m.BreakTeam(), end = m.PARK_MAP.lab + m.PARK_MAP.entrance[kind]
      for (let k = 0; k < 14 * 30; k++) t.step(1 / 30, true, true, true, end, order, null)
      const by = (k) => t.cast.members.map((x) => x[k]).sort((a, b) => a - b), xs = by('x'), to = by('toX')
      // Al andar se cruzan; el sitio al que va cada cual sí está libre.
      const gap = Math.min(...to.slice(1).map((x, i) => x - to[i]))
      check(`plaza ${kind}: nadie se queda en la puerta`, xs[0] > m.BREAK_CARE.door + 200 && to[5] - to[0] > 220 && gap > 14, `${xs.map(Math.round).join()} → ${to.map(Math.round).join()}`)
    }
  }

  // (89) Novedades.
  {
    const zero = { hatched: 0, skeletons: 0, notes: 0, research: 0 }
    const now = (o = {}) => ({ ...zero, eggReady: false, claims: 0, researchReady: false, ...o })
    const lit = (seen, n) => { const f = m.noveltyOf(seen, n, m.newNoveltyFlags()); return m.NOVELTY_SPOTS.filter((k) => f[k]).join() }
    check('sin nada nuevo, ningún punto', lit(zero, now()) === '')
    check('nota de la Dra. Mar Arce → Mapa y Crónica', lit(zero, now({ notes: 1 })) === 'map,map.chronicle')
    check('huevo listo, cría o esqueleto → Laboratorio', ['eggReady', 'hatched', 'skeletons'].every((k) => lit(zero, now({ [k]: k === 'eggReady' ? true : 1 })) === 'lab,lab.lab'))
    check('algo por cobrar → Contratos, Hoy', lit(zero, now({ claims: 2 })) === 'contracts,desk.today' && lit(zero, now({ researchReady: true })) === 'contracts,desk.science')
    check('la pregunta del día sin contestar → Álbum, Enciclopedia', lit(zero, now({ question: true })) === 'album,album.lore')
    const seen = { ...zero }, n = now({ notes: 3, skeletons: 1, hatched: 2, claims: 1 })
    m.markSeen(seen, n, 'map.chronicle')
    check('mirar un sitio apaga solo lo suyo', lit(seen, n) === 'lab,lab.lab,contracts,desk.today')
    m.markSeen(seen, n, 'lab.lab'); m.markSeen(seen, n, 'desk.today')
    check('un cobro pendiente sigue avisando hasta cobrarlo', lit(seen, n) === 'contracts,desk.today' && lit(seen, { ...n, claims: 0 }) === '')
    const w = newWorld(9)
    w.atlas.state.notes = 4
    const old = JSON.parse(saveText(w)); delete old.novelty
    const w2 = newWorld(9); w2.load(parseSaveText(JSON.stringify(old)), NOW)
    check('una partida anterior no se llena de puntos', !w2.novelty['map.chronicle'])
    w2.atlas.state.notes++; w2.refreshNovelty()
    const lit2 = w2.novelty['map.chronicle']
    w2.seeNovelty('map.chronicle')
    const back = parseSaveText(saveText(w2))
    check('una nota nueva sí, y lo visto se guarda', lit2 && !w2.novelty['map.chronicle'] && back?.novelty?.notes === w2.atlas.state.notes)
  }
}
if (section('Fase 9: ayudas dentro de la Tableta, teclado y seis temas con contraste AA')) {
  // (88) La ayuda nunca se sale de los 360×270, esté donde esté la pieza.
  const frame = { left: 40, top: 30, right: 400, bottom: 300 }, r = rngOf(12), out = [], cover = []
  for (let i = 0; i < 6000; i++) {
    const w = 20 + r() * 330, h = 14 + r() * 120, x = frame.left + r() * 350, y = frame.top + r() * 262
    const at = { left: x, top: y, right: Math.min(frame.right, x + 8 + r() * 200), bottom: Math.min(frame.bottom, y + 8 + r() * 40) }
    const p = m.placeTip(at, w, h, frame)
    if (p.x < frame.left || p.y < frame.top || p.x + w > frame.right || p.y + h > frame.bottom) out.push([w, h, p])
    // Con sitio por encima o por debajo, no tapa su propia pieza.
    const room = Math.max(at.top - frame.top, frame.bottom - at.bottom) >= h + 10
    if (room && p.y < at.bottom && p.y + h > at.top) cover.push([w, h, p])
  }
  check('6000 ayudas: ninguna fuera del rectángulo', out.length === 0, JSON.stringify(out[0]))
  check('ni encima de su propia pieza si hay sitio', cover.length === 0, JSON.stringify(cover[0]))
  check('teclas 1–7, también las del bloque numérico', m.TAB_IDS.every((id, i) => m.tabForKey(`Digit${i + 1}`) === id && m.tabForKey(`Numpad${i + 1}`) === id) && ['Digit8', 'Digit0', 'KeyA', 'Escape', 'F1', 'Digit12'].every((k) => m.tabForKey(k) === null))
  const ui = files('src/ui', /\.ts$/).map((f) => [path.relative(root, f), readFileSync(f, 'utf8')])
  const native = ui.filter(([, s]) => /\b(?!this\b)\w+(?:\.\w+)*\.title\s*=[^=]|setAttribute\('title'/.test(s.replace(/this\.title\s*=/g, ''))).map(([f]) => f)
  check('ninguna pieza usa la ayuda del sistema: todas llevan la del juego', native.length === 0, native.join(', '))
  // El teclado de la Tableta no pasa por el gancho global ni guarda nada.
  const keys = ui.find(([f]) => f.endsWith('keyboard.ts'))[1]
  check('el teclado de la Tableta es de la página: sin IPC, sin gancho global, sin guardar', !/uiohook|bridge|ipc|localStorage|push\(/i.test(keys))
  const pre = readFileSync(path.join(root, 'electron/preload.ts'), 'utf8')
  check('por el puente solo viaja un sí o un no', /setKeyboard\(on\) \{\s*ipcRenderer\.send\(IpcChannel\.SetKeyboard, on === true\)/.test(pre))

  // (90) Contraste de los seis temas, leído del propio CSS.
  const css = readFileSync(path.join(root, 'src/ui/ui.css'), 'utf8')
  const vars = (sel) => Object.fromEntries([...(new RegExp(`(?:^|\\n)${sel.replace(/[[\]"]/g, '\\$&')}[^{]*\\{([^}]*)\\}`).exec(css)?.[1] ?? '').matchAll(/--([\w-]+):\s*([^;]+);/g)].map((x) => [x[1], x[2].trim()]))
  const rgb = (v) => { const h = /^#([0-9a-f]{6})$/i.exec(v ?? ''); if (h) return [0, 2, 4].map((i) => parseInt(h[1].slice(i, i + 2), 16)); const f = /^rgba?\(([^)]+)\)$/.exec(v ?? ''); return f ? f[1].split(',').map(Number) : null }
  const lum = (c) => { const [a, b, d] = c.map((x) => { x /= 255; return x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4 }); return 0.2126 * a + 0.7152 * b + 0.0722 * d }
  const ratio = (a, b) => { const [x, y] = [lum(a), lum(b)]; return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05) }
  const start = vars(':root, [data-theme="slate"]')
  const TEXT = ['amber', 'ink', 'muted', 'ok', 'bad', 'bad-soft', 'info', 'info-soft', 'teal-soft', 'gold', 'gold-soft', 'orange', 'orange-soft', 'violet', 'pink', 'cyan', 'blue-soft', 'r-common', 'r-uncommon', 'r-rare', 'r-legendary', 'u-epic', 'u-mythic', 's-tracker', 's-vet', 's-photographer', 's-paleontologist', 's-ranger', 's-engineer']
  const themed = m.UI_THEMES.map((id) => [id, id === 'slate' ? start : { ...start, ...vars(`[data-theme="${id}"]`) }])
  check('seis temas, cada uno con todas sus variables', themed.length === 6 && themed.every(([id]) => id === 'slate' || Object.keys(vars(`[data-theme="${id}"]`)).length > 0) && ['botanic', 'arctic'].every((id) => { const own = vars(`[data-theme="${id}"]`), ref = vars('[data-theme="parchment"]'); return Object.keys(ref).every((k) => k in own) }))
  for (const [id, v] of themed) {
    const low = []
    for (const ground of ['slate', 'slate-2', 'slate-3', 'inset']) for (const ink of TEXT) {
      const a = rgb(v[ink]), b = rgb(v[ground])
      if (!a || !b) low.push(`${ink}/${ground} sin color`)
      else if (ratio(a, b) < 4.5) low.push(`${ink} en ${ground} ${ratio(a, b).toFixed(2)}`)
    }
    // El texto de un botón encendido va sobre su color.
    const onAmber = ratio(rgb(v.slate), rgb(v.amber))
    if (onAmber < 4.5) low.push(`botón encendido ${onAmber.toFixed(2)}`)
    if (v['on-ok'] && rgb(v['ok-fill']) && ratio(rgb(v['on-ok']), rgb(v['ok-fill'])) < 4.5) low.push('botón de cobro')
    check(`tema ${id}: todo el texto a 4,5:1 o más`, low.length === 0, low.join('; '))
  }
  // (L5·10) Los temas de un paquete, sobre su tema de base: cada aviso y cada rareza se siguen leyendo.
  for (const th of m.parsePack(JSON.stringify(m.SAMPLE_PACK)).pack.themes) {
    const v = { ...themed.find(([id]) => id === m.baseTheme(th))[1], ...m.themeVars(th) }
    const low = ['slate', 'slate-2', 'slate-3', 'inset'].flatMap((g) => TEXT.filter((k) => ratio(rgb(v[k]), rgb(v[g])) < 4.5).map((k) => `${k} en ${g} ${ratio(rgb(v[k]), rgb(v[g])).toFixed(2)}`))
    check(`tema de paquete «${th.name}»: todo el texto a 4,5:1 o más`, low.length === 0, low.join('; '))
  }
}

// ---------------------------------------------------------------- Lista 5 · Fase 1
/** Un mundo con recintos hechos y sin nada que interrumpa. */
const park5 = (ids = [], seed = 51, n = 3) => {
  const w = newWorld(seed)
  w.skipOnboarding?.()
  w.expedition.state.opened = [...m.BIOME_IDS]
  for (const id of ids) {
    for (let i = 0; i < n; i++) w.park.addDino(id, false)
    w.park.state.enclosures[id].welfare = 90
  }
  return w
}
const run5 = (w, seconds, now = NOW, dt = 0.1) => { for (let i = 0; i < seconds / dt; i++) w.update(dt, now + i * dt * 1000); return now + seconds * 1000 }
/** Guarda, cambia el texto a mano y vuelve a abrir. */
const reopen5 = (w, edit = () => {}, now = NOW) => {
  const o = JSON.parse(saveText(w, now))
  edit(o)
  const g = parseSaveText(JSON.stringify(o))
  if (g === null) return null
  const v = newWorld(52)
  v.load(g, now)
  return v
}
const JUNK = [null, 7, 'x', [], {}, [[]], [null], { a: 1 }, [{ kind: 3 }], NaN, true]

if (section('Lista 5 · 1. Revelación progresiva de la Tableta')) {
  const G = m.ProgressionGates
  const facts = (o = {}) => ({ ...m.newPanelFacts(), ...o })
  const w = newWorld(61)
  run5(w, 2)
  check('una partida nueva empieza con todos los módulos avanzados tapados', m.PANEL_IDS.length === 21 && m.PANEL_IDS.every((id) => !w.panelShown(id)), w.panels.state.open.join())
  const goal = {
    calibration: { gear: m.PANELS.gear }, relics: { relics: 1 }, pets: { pets: 1 }, mine: { mine: true }, sky: { sky: true }, challenges: { challenges: 1 }, resonance: { pureAmber: m.PANELS.pureAmber },
    seeds: { traitSlots: 1 }, bones: { bones: 1 }, rd: { parkLevel: m.PANELS.rdPark }, services: { parkLevel: m.PANELS.servicesPark }, inspection: { species: m.PANELS.inspectSpecies }, trade: { runs: m.PANELS.tradeRuns },
    research: { research: true }, patents: { patents: true }, clades: { seen: m.PANELS.cladeSeen }, showcase: { showcase: 1 }, breeding: { pairs: 1 }, visit: { species: m.VISIT.species }, pedestals: { pieces: 1 }, nightWatch: { runs: m.PANELS.watchRuns },
  }
  const wrong = m.PANEL_IDS.filter((id) => { const g = new G(); g.check(facts(goal[id])); return !g.isOpen(id) })
  check('cada hito destapa su módulo', Object.keys(goal).length === m.PANEL_IDS.length && wrong.length === 0, wrong.join())
  const near = m.PANEL_IDS.filter((id) => { const g = new G(), [k, v] = Object.entries(goal[id])[0]; g.check(facts({ [k]: typeof v === 'number' ? v - 1 : false, ...(k === 'parkLevel' ? { parkLevel: v - 1 } : {}) })); return g.isOpen(id) })
  check('y un paso antes sigue tapado', near.length === 0, near.join())
  const g = new G()
  check('la primera pasada avisa del cambio y la segunda ya no', g.check(facts({ gear: 5, relics: 2, pets: 1 })) && !g.check(facts({ gear: 5, relics: 2, pets: 1 })))
  const first = g.next(); g.tell(first)
  check('se presentan de uno en uno', first === 'calibration' && g.next() === null)
  for (let i = 0; i < m.PANELS.gap; i++) g.second()
  check('y con un respiro entre uno y otro', g.next() === 'relics')
  g.check(facts())
  check('lo destapado no se vuelve a tapar', g.isOpen('relics') && g.isOpen('calibration'))
  const p = park5(['triceratops', 'velociraptor', 'stegosaurus'])
  run5(p, 2)
  check('con tres especies y parejas aparecen Inspección o Visita y Cría', p.panelShown('visit') && p.panelShown('breeding') && !p.panelShown('patents'), p.panels.state.open.join())
  const back = reopen5(p)
  check('se guarda qué está destapado y qué se ha presentado', JSON.stringify(back.panels.state) === JSON.stringify(p.panels.state))
  const older = reopen5(p, (o) => { delete o.panels })
  check('en una partida anterior lo cumplido ya está a la vista, sin tarjetas', older.panelShown('visit') && older.panels.next() === null && older.panels.state.told.length === older.panels.state.open.length && older.panels.state.open.length > 0)
  const all = newWorld(62)
  all.settings.allPanels = true
  check('«Mostrar todo» en Ajustes los enseña sin gastarlos', m.PANEL_IDS.every((id) => all.panelShown(id)) && all.panels.state.open.length === 0)
  p.atlas.state.epilogue = true
  p.park.state.level = 5
  const had = [...p.panels.state.open]
  if (p.canPrestige) p.newReserve()
  check('una Nueva Reserva no tapa nada', had.every((id) => p.panelShown(id)))
  const dirty = m.parsePanels({ open: ['relics', 'relics', 'nada', 4], told: ['relics', 'mine'] })
  check('un guardado roto se limpia', JSON.stringify(dirty) === '{"open":["relics"],"told":["relics"]}' && m.parsePanels(undefined) === null && JUNK.every((x) => { const r = m.parsePanels(x); return r === null || (Array.isArray(r.open) && r.open.length === 0) }))
}

if (section('Lista 5 · 2. Puente mina y cielo con el Parque')) {
  const w = park5(['triceratops', 'gallimimus'])
  run5(w, 1.2)
  check('sin minerales no hay ala', w.park.minerals === 0 && w.park.mineralCount === 0)
  const spec = (minerals) => m.buildMap({ species: ['triceratops'], pinned: [], meadows: [], level: 4, cafe: false, shop: false, museum: false, minerals, honour: false, viewpoint: false, nursery: false, rnd: false, view: 1200 })
  const width = (map) => map.find((q) => q.kind === 'entrance').right - map.find((q) => q.kind === 'entrance').left
  check('el edificio de entrada solo crece cuando hay algo que exponer', width(spec(true)) - width(spec(false)) === m.PARK_MAP.entrance.minerals)
  const [a, b] = m.MINERAL_IDS
  w.mine.found[a] = 3; w.mine.found[b] = 1
  run5(w, 1.2)
  check('cada mineral extraído entra en su vitrina, una vez', w.park.mineralCount === 2 && w.park.minerals === 3)
  for (const id of m.MINERAL_IDS) w.mine.found[id] = 1
  run5(w, 1.2)
  check('con los quince, el ala está completa', m.MINERAL_IDS.length === 15 && w.park.mineralCount === 15 && w.park.minerals === 2 ** 15 - 1)
  const goods = w.sky.goods
  goods.orchid = m.AERIAL.orchid - 1; goods.fiber = m.AERIAL.fiber
  check('sin bastantes orquídeas no se planta', !w.canPlantAerial && w.plantAerial('triceratops') === 'funds')
  goods.orchid = m.AERIAL.orchid + 1
  const was = [w.park.appeal('triceratops'), w.park.welfareTarget?.('triceratops') ?? 0]
  check('plantar gasta 2 orquídeas y 4 fibras', w.plantAerial('triceratops') === 'ok' && goods.orchid === 1 && goods.fiber === 0 && w.park.enclosure('triceratops').aerial)
  check('y da ×1,05 de atractivo', near4(w.park.appeal('triceratops') / was[0], 1 + m.AERIAL.appeal), `${w.park.appeal('triceratops') / was[0]}`)
  check('solo una vez por recinto, y nunca en uno que no existe', w.plantAerial('triceratops') === 'max' && w.plantAerial('trex') === 'locked')
  check('se guarda', reopen5(w).park.enclosure('triceratops').aerial && !reopen5(w).park.enclosure('gallimimus').aerial)
  check('una partida anterior empieza sin plantar', reopen5(w, (o) => { for (const e of Object.values(o.park.enclosures)) delete e.aerial }).park.enclosure('triceratops').aerial === false)
  // Los mismos segundos con y sin jardín: +4 de bienestar.
  const twin = (plant) => { const v = park5(['triceratops'], 77); if (plant) v.park.plantAerial('triceratops'); v.park.state.enclosures.triceratops.welfare = 40; v.settings.weatherEnabled = v.weather.enabled = false; run5(v, 120); return v.park.enclosure('triceratops').welfare }
  const [plain, green] = [twin(false), twin(true)]
  check('el bienestar sube con el jardín', green > plain && green - plain <= m.AERIAL.welfare + 0.5, `${plain.toFixed(1)} → ${green.toFixed(1)}`)
}

if (section('Lista 5 · 3. Travesía marítima')) {
  const start = (o = {}) => { const w = park5([], 71); w.settings.seaVoyage = o.setting ?? true; w.sails = o.sails ?? true; w.setMode('expedition'); return w }
  const go = (w, to = 'amber_canyon') => { const ok = w.setBiome(to); return ok && w.voyage.on }
  const w = start()
  const from = w.expedition.biome
  check('al cambiar de isla se zarpa', go(w) && w.voyage.from === from && w.voyage.to === 'amber_canyon' && w.voyage.leg === 0)
  const at = w.expedition.distance
  let now = run5(w, 3)
  check('la expedición espera a que acabe', w.expedition.distance === at && w.voyage.on && w.voyage.k > 0.4 && w.voyage.k < 0.46, `${w.voyage.k}`)
  now = run5(w, m.VOYAGE.seconds - 2.9, now)
  check('a los siete segundos se llega y se sigue', !w.voyage.on && (run5(w, 3, now), w.expedition.distance > at))
  const c = start(); go(c)
  check('un clic en el mar la salta; en el cielo no', !c.isInteractiveAt(300, 5) && c.isInteractiveAt(300, 90) && c.click(300, 5) === false && c.voyage.on && c.click(300, 90) === true && !c.voyage.on)
  check('apagada en Ajustes, o sin quien la pinte, no hay viaje', !go(start({ setting: false })) && !go(start({ sails: false })))
  const s = start()
  check('a la isla en la que se está no se viaja', (s.setBiome(s.expedition.biome), !s.voyage.on))
  const pk = start(); pk.setMode('park'); pk.setBiome('amber_canyon')
  check('mirando el Parque tampoco', !pk.voyage.on)
  const h = start(); go(h); h.setMode('park'); run5(h, 0.2)
  check('ir al Parque a mitad la da por terminada', !h.voyage.on)
  check('no se guarda', !('voyage' in JSON.parse(saveText(w))) && !reopen5(start()).voyage.on)
  const v = new m.SeaVoyage(), seeds = []
  for (const to of ['amber_canyon', 'tar_marsh', 'coral_lagoon']) { v.start('fern_valley', to, 2, 4); seeds.push(v.seed) }
  check('cada viaje es distinto, y la Travesía sabe por qué etapa va', new Set(seeds).size === 3 && v.leg === 2 && v.legs === 4 && v.update(m.VOYAGE.seconds) && !v.update(1) && !v.skip())
}

if (section('Lista 5 · 4. Cría dirigida y árbol familiar')) {
  const L = (morph = 'normal', region = null) => ({ morph, region })
  const w = park5(['triceratops'], 81, 2)
  const e = w.park.enclosure('triceratops')
  w.park.addDino('triceratops', false, 'albino')
  w.park.addDino('triceratops', false, 'normal', false, 'polar')
  w.incubator.state.dna.triceratops = 0
  const prof = w.park.adultProfiles('triceratops')
  check('los aspectos de los adultos cuadran con el recinto', prof.reduce((n, p) => n + p.n, 0) === e.count && prof.some((p) => p.morph === 'albino') && prof.some((p) => p.region === 'polar'), JSON.stringify(prof))
  check('dos iguales piden dos ejemplares', w.breedBlock('triceratops', L('albino'), L('albino')) === 'pair' && w.breedBlock('triceratops', L(), L()) !== 'pair' && w.breedBlock('trex', L(), L()) === 'pair')
  e.welfare = 20
  check('con poco bienestar no crían', w.breedBlock('triceratops', L(), L('albino')) === 'welfare')
  e.welfare = 90
  check('hace falta ADN', w.breedBlock('triceratops', L(), L('albino')) === 'dna')
  const cost = Math.ceil(m.SPECIES.triceratops.dnaForEgg * m.LINEAGE.dna)
  w.incubator.state.dna.triceratops = cost * 3
  check('cuesta una vez y media el ADN de un huevo', w.breedPair('triceratops', L(), L('albino')) && w.incubator.state.dna.triceratops === cost * 2)
  check('un solo huevo dirigido por especie', w.breedBlock('triceratops', L(), L('albino')) === 'queued' && !w.breedPair('triceratops', L(), L()))
  const pair = reopen5(w).incubator.state.queue.find((q) => q.pair !== null)?.pair
  check('el huevo recuerda a sus padres al guardar', pair?.[0].morph === 'normal' && pair[1].morph === 'albino')
  // Herencia: reparto y tiradas.
  const odds = m.inheritOdds(L('albino', 'polar'), L('albino', 'arid'))
  const one = m.inheritOdds(L('albino'), L('amber_crystal'))
  check('dos padres iguales heredan más, y el Ámbar Cristalino casi nunca', near4(odds.morphs[0].p, 1 - (1 - m.LINEAGE.morph) ** 2) && one.morphs.length === 2 && near4(one.morphs[0].p, m.LINEAGE.morph) && near4(one.morphs[1].p, m.LINEAGE.crystal))
  check('dos adaptaciones distintas se reparten sin pasar del 100 %', odds.regions.length === 2 && odds.regions.reduce((n, r) => n + r.p, 0) <= 1)
  const r = rngOf(5), hits = {}
  for (let i = 0; i < 40000; i++) { const k = m.pickInherited(one.morphs, r()) ?? 'nada'; hits[k] = (hits[k] ?? 0) + 1 }
  check('las tiradas salen con esas probabilidades', Math.abs(hits.albino / 40000 - m.LINEAGE.morph) < 0.01 && Math.abs(hits.amber_crystal / 40000 - m.LINEAGE.crystal) < 0.006, JSON.stringify(hits))
  // Linaje.
  const rows = []
  const a = m.recordBirth(rows, L('albino'), m.pairFrom(rows, L(), L('albino')), 2)
  const p2 = m.pairFrom(rows, L('albino'), L())
  const b = m.recordBirth(rows, L('albino', 'polar'), p2, m.nextGen(rows, p2))
  check('la cría de un nacido es de la generación siguiente', a.gen === 2 && b.gen === 3 && b.parents[0].kin === a.n && b.parents[1].kin === 0)
  check('nadie es padre y madre a la vez', (() => { const [x, y] = m.pairFrom(rows, L('albino'), L('albino')); return x.kin !== 0 && x.kin !== y.kin })())
  for (let i = 0; i < 40; i++) { const q = m.pairFrom(rows, L(), L()); m.recordBirth(rows, L(), q, m.nextGen(rows, q)) }
  check('el registro no crece sin límite y sigue en orden', rows.length === m.LINEAGE.keep && rows.every((x, i) => i === 0 || x[0] === rows[i - 1][0] + 1) && m.kinOf(rows, 1) === null)
  const clean = m.parseKin(rows)
  check('ida y vuelta exacta', JSON.stringify(clean) === JSON.stringify(rows))
  check('filas rotas fuera, y ningún padre posterior a su cría', m.parseKin([[1], 'x', [5, 0, 99, 99, 9, 0, 0, 2, 0, 0], [4, 2, 0, 0, 0, 0, 0, 0, 0, 0]]).length === 1 && m.parseKin([[5, 0, 99, 99, 9, 0, 0, 2, 0, 0]])[0][4] === 0 && JUNK.every((x) => m.parseKin(x).length === 0 && m.parsePair(x) === null))
  // Nacimiento de verdad: el huevo se abre y entra en el árbol.
  w.incubator.state.queue.forEach((q) => { q.progress = 1e9 })
  const n0 = e.count
  run5(w, 2)
  const kin = e.kin.map((x) => m.unpackKin(x))
  check('al nacer se apunta con sus dos padres', e.count === n0 + 1 && kin.length === 1 && kin[0].parents[1].morph === 'albino' && ['normal', 'albino'].includes(kin[0].morph), JSON.stringify(kin))
  check('el árbol se guarda', JSON.stringify(reopen5(w).park.enclosure('triceratops').kin) === JSON.stringify(e.kin))
  const old = reopen5(w, (o) => { for (const x of Object.values(o.park.enclosures)) delete x.kin; for (const q of o.incubator.queue) delete q.pair })
  check('una partida anterior empieza con el árbol vacío', old.park.enclosure('triceratops').kin.length === 0 && old.park.enclosure('triceratops').count === e.count && old.incubator.state.queue.every((q) => q.pair === null))
}

if (section('Lista 5 · 5. Cuatro fenómenos del archipiélago')) {
  const P = m.PHENOMENA
  const scene = (o = {}) => ({ sky: true, coast: false, phase: 'day', wet: false, distance: 0, width: 1200, ...o })
  const watch = (seed, s, seconds = 3600, dt = 0.5) => { const p = new m.PhenomenaSystem(); p.seed = seed; const out = []; for (let t = 0; t < seconds; t += dt) for (const o of p.update(dt, typeof s === 'function' ? s(t) : s)) out.push({ t, ...o }); return [p, out] }
  const starts = (out) => out.filter((o) => o.type === 'start')
  const firsts = Array.from({ length: 60 }, (_, i) => { const p = new m.PhenomenaSystem(); return p.state.wait })
  check('el primero espera entre 10 y 12 minutos', P.minSeconds === 600 && P.maxSeconds === 720 && firsts.every((t) => t >= 600 && t <= 720))
  const gaps = Array.from({ length: 8 }, (_, i) => starts(watch(i + 1, scene({ phase: 'dusk', coast: true }), 7200)[1])).flatMap((l) => l.slice(1).map((o, i) => o.t - l[i].t))
  check('y luego uno cada 10–12 minutos contados desde que se va el anterior', gaps.length > 40 && Math.min(...gaps) >= 600 && Math.max(...gaps) <= 720 + P.seconds.comets + 31, `${Math.min(...gaps)}–${Math.max(...gaps)} s`)
  const seenIn = (s) => new Set(Array.from({ length: 10 }, (_, i) => starts(watch(i + 1, s, 7200)[1]).map((o) => o.id)).flat())
  check('de día pasan bandadas, nunca estrellas fugaces', [...seenIn(scene())].join() === 'flock')
  check('de noche, estrellas fugaces y nunca bandadas', [...seenIn(scene({ phase: 'night' }))].join() === 'comets')
  check('la marea baja solo en la costa', seenIn(scene({ coast: true })).has('lowTide') && [...seenIn(scene({ sky: false, coast: true }))].join() === 'lowTide')
  check('bajo tierra o dentro no hay ninguno', seenIn(scene({ sky: false })).size === 0)
  const twice = starts(watch(3, scene({ phase: 'dusk', coast: true }), 40000)[1]).map((o) => o.id)
  check('no se repite el mismo dos veces seguidas', twice.length > 30 && twice.every((id, i) => i === 0 || id !== twice[i - 1]))
  const rain = (len) => starts(watch(2, (t) => scene({ wet: t > 350 && t < 350 + len }), 500)[1]).map((o) => o.id).join()
  check('el arcoíris sale al escampar, si ha llovido un rato', rain(60) === 'rainbow' && rain(10) === '')
  check('y no de noche', starts(watch(2, (t) => scene({ phase: 'night', wet: t > 350 && t < 420 }), 500)[1]).length === 0)
  const p = new m.PhenomenaSystem()
  p.start('comets', scene({ phase: 'night' }))
  let last = 0, jump = 0, shown = 0
  for (let t = 0; t < 200; t += 0.1) { p.update(0.1, scene({ phase: 'night' })); jump = Math.max(jump, Math.abs(p.alpha - last)); last = p.alpha; if (p.alpha > 0) shown += 0.1 }
  check('entra y se va despacio', jump < 0.03 && Math.abs(shown - P.seconds.comets) < 1, `${jump.toFixed(3)} ${shown.toFixed(0)} s`)
  let boon = 200
  while (p.has('comets') && boon < 400) { p.update(0.1, scene({ phase: 'night' })); boon += 0.1 }
  check('su efecto dura cinco minutos', Math.abs(boon - P.boonSeconds) < 1, boon.toFixed(1))
  const tide = new m.PhenomenaSystem(), finds = []
  tide.start('lowTide', scene({ coast: true }))
  for (let t = 0; t < 130; t += 0.1) for (const o of tide.update(0.1, scene({ coast: true, distance: t * 4 }))) if (o.type === 'find') finds.push(o)
  check('la marea deja siete hallazgos como mucho, y cada uno se recoge una vez', finds.length > 0 && finds.length <= P.finds && tide.finds.length === 0, `${finds.length}`)
  // En el juego: efectos medidos.
  const w = park5(['triceratops', 'velociraptor'], 91)
  w.weather.enabled = false; w.settings.weatherEnabled = false
  const speed = () => w.incubatorSpeed()
  const base = speed()
  w.phenomena.start('comets', w.phenomenaNow())
  check('estrellas fugaces: +20 % de incubación', near4(speed() / base, 1 + P.hatch) || near4(speed() - base, P.hatch), `${base} → ${speed()}`)
  w.phenomena.boon = null
  check('y se va con ellas', near4(speed(), base))
  const g = reopen5(w)
  check('se guarda cuánto falta y lo visto, no el fenómeno en marcha', g.phenomena.active === null && g.phenomena.state.seen[0] === 1 && Math.abs(g.phenomena.state.wait - w.phenomena.state.wait) < 1)
  check('una partida anterior espera su primer fenómeno', (() => { const v = reopen5(w, (o) => { delete o.phenomena }); return v.phenomena.state.seen.every((n) => n === 0) && v.phenomena.state.wait >= P.retry })())
  const q = new m.PhenomenaSystem()
  check('basura en el guardado no rompe nada', JUNK.every((x) => { q.load(x); return Number.isFinite(q.state.wait) && q.state.wait >= P.retry && q.state.seen.length === 4 && q.state.seen.every(Number.isInteger) }) && (q.load({ wait: -9, seen: [NaN, 1e99, -3, 2.7] }), q.state.seen.join() === '0,1000000,0,2'))
  check('no gasta la semilla del mundo: su azar es propio', !/world\.rng|this\.rng/.test(readFileSync(path.join(root, 'src/game/PhenomenaSystem.ts'), 'utf8')))
}

if (section('Lista 5 · 6. Quién viene al campamento')) {
  const V = m.CAMP_VISIT
  const away = (o = {}) => {
    const w = park5(o.ids ?? ['velociraptor', 'brachiosaurus'], 95)
    w.resize?.(1200)
    if (o.fav) w.park.setFavorite(o.fav)
    w.presence.armed = true
    let now = run5(w, 2)
    w.presence.report(0, true)
    const rest = (s) => { for (let i = 0; i < s * 10; i++) { now += 100; w.update(0.1, now) } }
    const back = () => { w.presence.report(0, false); w.presence.seen(); now += 100; w.update(0.1, now) }
    return { w, rest, back, step: (s) => { for (let i = 0; i < s * 10; i++) { now += 100; w.presence.seen(); w.update(0.1, now) } } }
  }
  const a = away({ fav: 'velociraptor' })
  a.rest(V.after - 5)
  check('antes de diez minutos no viene nadie', V.after === 600 && a.w.resting && !a.w.camp.here)
  a.rest(20)
  check('después viene el Favorito del Parque', a.w.camp.here && a.w.camp.guest.species === 'velociraptor' && !a.w.camp.guest.big)
  const acts = new Set(), xs = []
  for (let i = 0; i < 400; i++) { const x0 = a.w.camp.x; a.rest(0.5); acts.add(a.w.camp.act); xs.push(Math.abs(a.w.camp.x - x0)) }
  check('husmea, se acerca y se tumba, sin dar un salto', acts.has('sniff') && acts.has('curl') && Math.max(...xs) <= V.speed * 0.5 + 0.01, `${[...acts].join()} ${Math.max(...xs)}`)
  const stars = a.w.album.state.entries.velociraptor.stars, day = a.w.session.seconds
  a.back()
  const rp = a.w.returnReport
  check('al volver se cuenta lo que hizo', rp?.visit?.species === 'velociraptor' && rp.brief && rp.visit.act !== 'look' && Math.abs(rp.day.seconds - day) <= 1, JSON.stringify([rp?.visit, rp?.brief, rp?.day.seconds, day]))
  check('con una foto de tres estrellas o algo de ADN', stars < 3 ? rp.visit.photo && a.w.album.state.entries.velociraptor.stars === 3 : rp.visit.dna === V.dna)
  check('mientras se despide, los clics no tocan la escena', a.w.campShown && !a.w.isInteractiveAt(600, 90))
  a.step(Math.max(V.leave, m.HOMECOMING.seconds) + 0.5)
  check('y en unos segundos se ha ido', !a.w.campShown && !a.w.camp.here)
  const big = away({ fav: 'brachiosaurus' })
  big.rest(V.after + 120)
  check('uno enorme se queda en el borde del claro', big.w.camp.guest?.big === true && big.w.camp.act === 'look' && big.w.camp.x > 1000, `${big.w.camp.x}`)
  const none = away({ ids: [] })
  none.rest(V.after + 10)
  check('sin Favorito viene un pequeño de la isla', none.w.camp.here && m.SPECIES[none.w.camp.guest.species].size === 'small' && m.livesIn(m.SPECIES[none.w.camp.guest.species], none.w.expedition.biome))
  const sea = away({ ids: ['mosasaurus'], fav: 'mosasaurus' })
  sea.rest(V.after + 10)
  check('un Favorito del mar no sale del agua', sea.w.camp.guest !== null && m.SPECIES[sea.w.camp.guest.species].diet !== 'swimmer')
  const short = away({ fav: 'velociraptor' })
  short.rest(120); short.back()
  check('un descanso corto no trae visita ni resumen: solo unas palabras', short.w.returnReport === null && !short.w.camp.here && short.w.homecoming.left > 0)
  short.step(m.HOMECOMING.seconds + 0.5)
  check('y a la isla', !short.w.campShown)
  const l = reopen5(a.w)
  check('no se guarda a mitad de visita', !l.camp.here && l.camp.leaving === 0)
}

if (section('Lista 5 · 7. Bitácora de la Reserva')) {
  const S = m.ReserveLogSystem
  const f = (o = {}) => ({ ...m.newLogFacts(), ...o })
  const w = park5([], 97)
  run5(w, 2)
  check('una Reserva nueva la tiene vacía', w.reserveLog.list.length === 0, JSON.stringify(w.reserveLog.list))
  w.album.state.entries.triceratops.rescued = 1
  run5(w, 1.5)
  const e = w.reserveLog.list[0]
  check('el primer rescate se apunta con su especie y la fecha de hoy', w.reserveLog.list.length === 1 && e.kind === 'rescue' && e.ref === 'triceratops' && /^\d{4}-\d\d-\d\d$/.test(e.day), JSON.stringify(e))
  w.album.state.entries.velociraptor.rescued = 3
  run5(w, 2.5)
  check('y solo el primero', w.reserveLog.list.length === 1)
  const log = new S()
  const everything = f({ rescue: 'trex', hatch: 'trex', contained: 'trex', crystal: 'trex', wonder: 'fern_valley', apex: ['fern_valley', 'tar_marsh'], inspectS: true, clades: true, mineDeep: true, skyTop: true, allWonders: true, epilogue: true, reserves: 2 })
  check('cada hito entra una vez', log.check(everything, '2026-06-10') && log.list.length === 5 + 2 + 6 + 2 && !log.check(everything, '2026-06-11'), `${log.list.length}`)
  check('lo último va primero', log.newest()[0].kind === 'reserve' && log.newest()[0].ref === '2' && log.list[0].kind === 'rescue')
  log.check(f({ reserves: 200 }), '2026-06-12')
  check('tope de 40 sin perder la primera Reserva ni lo irrepetible', log.list.length === m.RESERVE_LOG.keep && log.has('reserve', '1') && log.has('reserve', '200') && log.has('rescue') && log.has('epilogue'))
  const old = park5(['triceratops'], 98)
  old.album.state.entries.triceratops.hatched = 2
  old.album.state.entries.triceratops.rescued = 2
  const g = reopen5(old, (o) => { delete o.reserveLog })
  check('una partida anterior trae lo ya logrado, sin fecha ni nombre inventados', g.reserveLog.has('hatch') && g.reserveLog.has('rescue') && g.reserveLog.list.every((x) => x.day === '' && (x.kind === 'apex' || x.ref === '')), JSON.stringify(g.reserveLog.list))
  check('ida y vuelta exacta', JSON.stringify(m.parseReserveLog(JSON.parse(JSON.stringify(log.list)))) === JSON.stringify(log.list))
  const dirty = m.parseReserveLog([{ kind: 'rescue', ref: 'trex', day: '2026-02-30' }, { kind: 'rescue', ref: 'trex', day: '2026-02-20' }, { kind: 'apex', ref: 'luna', day: '' }, { kind: 'reserve', ref: '-1', day: '' }, { kind: 'nada', ref: '', day: '' }, { kind: 'epilogue', ref: '<b>', day: '' }])
  check('fechas imposibles, repetidos y basura fuera', dirty.length === 1 && dirty[0].day === '' && m.parseReserveLog(undefined) === null && JUNK.every((x) => { const r = m.parseReserveLog(x); return r === null || r.length === 0 }), JSON.stringify(dirty))
}

if (section('Lista 5 · 8. Visita a otra Reserva por código')) {
  const crest = { shield: 'round', icon: m.CREST_ICONS[2], field: 3, mark: 0 }
  const pen = (species, nickname = '', o = {}) => ({ species, nickname, morph: 'normal', region: null, habitat: 'plains', fence: 1, ...o })
  const card = (pens, o = {}) => ({ crest, level: 5, museum: 0, pens, ...o })
  const same = (c) => JSON.stringify(m.readPark(m.encodePark(c))) === JSON.stringify(c)
  const one = card([pen('trex', 'Ñandú Güero'), pen('triceratops', '한국 恐竜'), pen('mosasaurus', 'O’Neil-7', { morph: 'albino', region: 'polar', fence: 3 })], { museum: 5 })
  const code = m.encodePark(one)
  check('ida y vuelta exacta, con acentos y otros alfabetos', same(one) && /^PARQUE-[0-9A-Z]+$/.test(code), code)
  const bad = []
  m.SPECIES_IDS.forEach((id, i) => { if (!same(card([pen(id, i % 3 ? '' : 'Lola', { morph: m.MORPH_IDS[i % m.MORPH_IDS.length], region: [null, ...m.REGION_IDS][i % (m.REGION_IDS.length + 1)], habitat: m.HABITAT_IDS[i % m.HABITAT_IDS.length], fence: 1 + (i % m.PARK.maxFence) })], { level: 1 + (i % m.PARK.maxParkLevel) }))) bad.push(id) })
  check('las 108 especies con todos los aspectos, hábitats y cercas', m.SPECIES_IDS.length === 108 && bad.length === 0, bad.slice(0, 4).join())
  check('el mismo parque da siempre el mismo código', m.encodePark(structuredClone(one)) === code)
  check('se encuentra dentro de un mensaje, en minúsculas también', m.readPark(`mira: ${code.toLowerCase()}, ¡ven!`) !== null)
  const digits = code.slice(7)
  let passed = 0, tried = 0
  for (let i = 0; i < digits.length; i++) for (const ch of '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ') { if (ch === digits[i]) continue; tried++; if (m.readPark(`PARQUE-${digits.slice(0, i)}${ch}${digits.slice(i + 1)}`)) passed++ }
  check('cambiar un solo signo lo invalida', passed === 0, `${passed} de ${tried}`)
  let swaps = 0
  for (let i = 0; i + 1 < digits.length; i++) if (digits[i] !== digits[i + 1] && m.readPark(`PARQUE-${digits.slice(0, i)}${digits[i + 1]}${digits[i]}${digits.slice(i + 2)}`)) swaps++
  check('también intercambiar dos, cortar o alargar', swaps === 0 && !m.readPark(code.slice(0, -1)) && !m.readPark(`${code}2`) && !m.readPark('PARQUE-') && !m.readPark('') && !m.readPark('AMBAR-1234'))
  check('un parque imposible no se acepta aunque esté bien escrito', !m.readPark(m.encodePark(card([pen('trex'), pen('trex')]))) && !m.readPark(m.encodePark(card([]))) && !m.readPark(m.encodePark(card([pen('trex')], { crest: { ...crest, mark: 3 } }))) && !m.readPark(m.encodePark(card([pen('trex')], { level: 0 }))))
  const r = rngOf(8)
  let odd = 0
  for (let i = 0; i < 20000; i++) if (m.readPark(`PARQUE-${Array.from({ length: 12 + Math.floor(r() * 60) }, () => '23456789ABCDEFGHJKLMNPQRSTUVWXYZ'[Math.floor(r() * 32)]).join('')}`)) odd++
  check('veinte mil códigos al azar: ninguno cuela', odd === 0, `${odd}`)
  // En el juego: se mira y nada más.
  const w = park5(['triceratops', 'velociraptor', 'stegosaurus', 'gallimimus', 'ankylosaurus', 'dilophosaurus', 'trex'], 103)
  w.park.setNickname('stegosaurus', 'Púas')
  w.park.setFavorite('ankylosaurus')
  const mine = w.parkCode(), shown = m.readPark(mine)
  check('el propio enseña seis recintos, con el Favorito y el del apodo delante', shown.pens.length === m.VISIT.pens && shown.pens[0].species === 'ankylosaurus' && shown.pens[1].species === 'stegosaurus' && shown.pens[1].nickname === 'Púas')
  check('sin recintos no hay código', newWorld(3).parkCode() === '')
  const twin = park5(['triceratops', 'velociraptor'], 104), guest = park5(['triceratops', 'velociraptor'], 104)
  twin.setMode('park'); guest.setMode('park')
  check('se va con el código de otra persona', guest.visitPark(`Mi parque: ${code}`) && guest.visit.on && guest.tour === guest.visit.safari && guest.tourShown)
  check('durante la visita no se toca nada', !guest.isInteractiveAt(400, 100) && guest.click(400, 100) === false)
  run5(twin, 60); run5(guest, 60)
  const theirs = ['trex', 'mosasaurus'], e = guest.album.state.entries
  // El migratorio de la semana sí puede cruzarse con la propia expedición, que sigue andando mientras se mira.
  const passing = guest.expedition.mods.migrant
  check('un minuto de visita no da nada de lo que se ve allí', theirs.every((id) => !guest.park.enclosure(id) && (id === passing || (!e[id].seen && e[id].photos === 0 && guest.incubator.state.dna[id] === 0))) && theirs.some((id) => id !== passing))
  // Con una sola semilla, un cofre antes o después ya son varios puntos: se comparan ocho partidas juntas.
  let away = guest.funds, home = twin.funds
  for (let k = 105; k < 112; k++) {
    const a = park5(['triceratops', 'velociraptor'], k), b = park5(['triceratops', 'velociraptor'], k)
    a.setMode('park'); b.setMode('park'); b.visitPark(code)
    run5(a, 60); run5(b, 60)
    home += a.funds; away += b.funds
  }
  check('y la propia Reserva sigue a su ritmo', Math.abs(away / home - 1) < 0.05 && guest.park.enclosure('triceratops').count === twin.park.enclosure('triceratops').count, `${away.toFixed(0)} y ${home.toFixed(0)}`)
  check('no se guarda', !saveText(guest).includes(code) && !reopen5(guest).visit.on)
  guest.setMode('expedition')
  check('salir a la expedición la termina', !guest.visit.on)
  check('un texto cualquiera no lleva a ningún sitio', !guest.visitPark('hola') && !guest.visit.on)
  const alarm = park5(['triceratops'], 105)
  Object.defineProperty(alarm.emergency, 'active', { get: () => true })
  check('con una contención en marcha el equipo no se va', !alarm.canVisit && !alarm.visitPark(code))
}

if (section('Lista 5 · 9. Mesa de ambiente y atenuación')) {
  const S = m.STUDY_LAYERS
  const only = (i, v = 1) => S.map((_, k) => (k === i ? v : 0))
  check('a cero, silencio', Object.keys(m.studyBeds([0, 0, 0, 0, 0], false)).length === 0 && m.studyCallers([0, 0, 0, 0, 0], true).length === 0)
  const sum = (b) => Math.sqrt(Object.entries(b).reduce((n, [k, v]) => n + (v * m.BED_RMS[k]) ** 2, 0))
  check('a media carrera, menos de la mitad', S.every((_, i) => { const a = sum(m.studyBeds(only(i, 0.5), false)), b = sum(m.studyBeds(only(i), false)); return a > b * 0.2 && a < b * 0.5 }))
  check('las cinco a tope no atruenan', sum(m.studyBeds([1, 1, 1, 1, 1], true)) <= 0.0751)
  check('cada capa trae lo suyo', m.studyBeds(only(0), false).rain > 0 && m.studyBeds(only(1), false).fire > 0 && m.studyBeds(only(2), false).sea > 0 && m.studyBeds(only(3), false).cavern > 0 && m.studyCallers(only(3), false)[0].call === 'echo')
  const calls = (night) => m.studyCallers(only(4), night).map((c) => c.call).join()
  check('la brisa: pájaros de día; búho, ranas y grillos de noche', calls(false).includes('dove') && !calls(false).includes('owl') && calls(true).includes('owl') && !m.studyBeds(only(4), false).crickets && m.studyBeds(only(4), true).crickets > 0)
  check('dos mezclas guardadas; la estropeada vuelve a la de fábrica', JSON.stringify(m.parseStudyPresets([[2, -1, 0.5, NaN, 1], 'x'])) === JSON.stringify([[1, 0, 0.5, 0, 1], m.STUDY_PRESETS[1]]) && JUNK.every((x) => m.parseStudyPresets(x).length === 2))
  const load = (settings) => parseSaveText(JSON.stringify({ ...newWorld(3).toSaveData(NOW), settings }))?.settings
  check('quien ya usaba la mezcla la sigue oyendo siempre; quien no, al concentrarse', load({ mixRain: 0.4 }).mixWhen === 'always' && load({}).mixWhen === 'focus' && load({ mixRain: 0.4, mixWhen: 'focus' }).mixWhen === 'focus' && load({ mixWhen: 'nunca' }).mixWhen === 'focus')
  const ms = new m.MusicSystem(rngOf(1)), full = ms.targetGain
  ms.dim = m.DUCK.level
  check('atenuar baja la música al 20 %, sin apagarla', m.DUCK.level === 0.2 && near4(ms.targetGain, full * 0.2) && ms.targetGain > 0)
  const w = newWorld(4)
  w.settings.ducked = true; w.settings.duckKey = m.DUCK_KEYS[1]
  check('se recuerda, y un atajo desconocido vuelve al de fábrica', reopen5(w).settings.ducked && reopen5(w).settings.duckKey === m.DUCK_KEYS[1] && load({ duckKey: 'ctrl_alt_supr', ducked: 'sí' }).duckKey === m.DEFAULT_SETTINGS.duckKey && load({ ducked: 'sí' }).ducked === false)
  const pr = m.sanitizeWindowPrefs({ ducked: true, duckKey: 'nada' })
  check('la ventana solo acepta un sí o un no y un atajo de la lista', pr.ducked === true && m.DUCK_KEYS.includes(pr.duckKey) && m.sanitizeWindowPrefs({ ducked: 1 }).ducked === false && m.isTrayPref({ kind: 'ducked', value: true }) && !m.isTrayPref({ kind: 'ducked', value: 'sí' }))
  check('los atajos son teclas de función: ninguno pisa la escritura', m.DUCK_KEYS.length >= 3 && m.DUCK_KEYS.every((k) => k === 'none' || /f\d+$/.test(k)))
  check('está entre los atajos de la barra', m.HUD_ACTIONS.includes('duck'))
}

if (section('Lista 5 · 10. Pedestales de la plaza y paquetes cosméticos')) {
  const s = m.newHonour(), out = []
  const goal = m.PEDESTAL.goal
  check('cuatro pedestales vacíos y ninguna pieza', s.slots.length === 4 && s.slots.every((x) => x === null) && s.earned.length === 0 && !m.anyPiece(s.slots))
  check('un paso antes de su meta no se gana', m.earnPieces(s, Object.fromEntries(m.PIECE_IDS.map((id) => [id, goal[id] - 1])), out).length === 0)
  check('en la meta, cada una una vez', m.earnPieces(s, { ...goal }, out).length === 4 && m.earnPieces(s, { ...goal }, out).length === 0)
  check('poner, cambiar de sitio y retirar', m.placePiece(s, 'trophy', 0) && m.placePiece(s, 'bell', 2) && m.placePiece(s, 'trophy', 2) && s.slots.join() === 'bell,,trophy,' && m.placePiece(s, 'bell', 0) && s.slots.join() === ',,trophy,')
  check('ni pedestales que no existen ni piezas sin ganar', !m.placePiece(s, 'bell', 4) && !m.placePiece(s, 'bell', 0.5) && !m.placePiece(m.newHonour(), 'bell', 0))
  const dirty = m.parseHonour({ earned: ['bell', 'bell', 'corona'], slots: ['bell', 'bell', 'trophy', 3, 'bell'] })
  check('un guardado roto se limpia', JSON.stringify(dirty) === '{"earned":["bell"],"slots":["bell",null,null,null]}' && m.parseHonour(undefined) === null && JUNK.every((x) => m.parseHonour(x).slots.length === 4))
  const w = park5(['triceratops'], 111)
  run5(w, 1.5)
  check('una Reserva nueva no tiene ninguna', w.honour.earned.length === 0 && !w.park.honoured)
  w.emergency.state.contained = goal.bell
  run5(w, 1.5)
  check('diez contenciones: la campana, con su aviso', w.honour.earned.join() === 'bell' && w.toasts.items.some((x) => /amp/i.test(x.title + x.text)), JSON.stringify(w.toasts.items.map((x) => x.text)))
  const plaza = (v) => { const q = v.park.plots().find((x) => x.kind === 'plaza'); return q.right - q.left }
  const before = plaza(w)
  check('se coloca en el pedestal elegido y la plaza se ensancha', w.placePiece('bell', 3) && w.park.honoured && (run5(w, 0.3), plaza(w) === before + m.PARK_MAP.plaza.honour))
  check('al retirarla vuelve a su ancho', w.placePiece('bell', 3) && !w.park.honoured && (run5(w, 0.3), plaza(w) === before))
  w.placePiece('bell', 1)
  check('se guarda dónde está', reopen5(w).honour.slots.join() === ',bell,,' && reopen5(w).park.honoured)
  const old = reopen5(w, (o) => { delete o.honour })
  check('una partida anterior la recibe sin aviso y sin colocar', old.honour.earned.join() === 'bell' && !old.park.honoured && !old.toasts.items.some((x) => /campana/i.test(x.text)))

  // Paquetes: el esquema no deja pasar nada que no sea un color, un nombre o un dibujo.
  const sample = () => structuredClone(m.SAMPLE_PACK)
  const read = (o) => m.parsePack(typeof o === 'string' ? o : JSON.stringify(o))
  const ok = read(sample())
  check('el paquete de muestra es válido', ok.ok && ok.pack.themes.length === 2 && ok.pack.uniforms.length === 2 && ok.pack.crests.length === 1, JSON.stringify(ok).slice(0, 120))
  check('escribir y volver a leer da lo mismo', JSON.stringify(read(m.writePack(ok.pack)).pack) === JSON.stringify(ok.pack))
  const with5 = (f) => { const o = sample(); f(o); return o }
  const cases = {
    size: `{"x":"${'a'.repeat(m.PACK.maxBytes)}"}`, json: '{', format: with5((o) => { o.format = 'otro' }), version: with5((o) => { o.version = 2 }), unknown: with5((o) => { o.script = 'alert(1)' }),
    missing: with5((o) => { delete o.themes[0].ink }), text: with5((o) => { o.name = '<img src=x onerror=1>' }), id: with5((o) => { o.id = '../../etc' }), color: with5((o) => { o.uniforms[0].main = 'url(http://x)' }),
    contrast: with5((o) => { o.themes[0].ink = '#203020' }), choice: with5((o) => { o.crests[0].icon = 'calavera' }), figure: with5((o) => { o.crests[0].figure[3] = 'demasiado larga para caber' }),
    limit: with5((o) => { o.crests = Array.from({ length: m.PACK.max.crests + 1 }, (_, i) => ({ ...o.crests[0], id: `c${i}` })) }), repeated: with5((o) => { o.uniforms[1].id = o.uniforms[0].id }), empty: with5((o) => { delete o.themes; delete o.uniforms; delete o.crests }),
  }
  const wrong = Object.entries(cases).filter(([e, o]) => { const r = read(o); return r.ok || r.error !== e }).map(([e, o]) => `${e}→${JSON.stringify(read(o)).slice(0, 60)}`)
  check('cada defecto se rechaza y se explica con su motivo', wrong.length === 0 && m.parsePack(5).error === 'read' && Object.keys(cases).length + 1 === m.PACK_ERRORS.length, wrong.join(' · '))
  const sneaky = [(o) => { o.themes[0].css = 'x' }, (o) => { o.themes[0].panel = '#1c2618;background:url(x)' }, (o) => { o.themes[0].name = 'a\u202eb' }, (o) => { o.crests[0].figure = 'x' }, (o) => { o.uniforms = { length: 1 } }, (o) => { o.author = 4 }, (o) => { o.themes[0] = null }, (o) => { o.themes[1].panel = '#808080' }]
  check('ni CSS, ni marcas invisibles, ni tipos cambiados', sneaky.every((f) => !read(with5(f)).ok) && !read('{"__proto__":{"format":"amber-frontier-pack"},"version":1}').ok && JUNK.every((x) => !read(x === undefined ? 'undefined' : x).ok))
  const reg = new m.PackRegistry(), file = (o, name = 'a.json') => ({ file: name, text: JSON.stringify(o), error: null, at: '' })
  reg.load([file(sample()), file(sample(), 'copia.json'), { file: 'x.json', text: null, error: 'size', at: '' }, { file: 'y.json', text: null, error: 'inventado', at: '' }])
  check('dos con el mismo id: entra el primero; los demás dicen qué les pasa', reg.packs.length === 1 && reg.issues.map((x) => x.error).join() === 'repeated,size,read')
  const p = park5([], 113)
  p.loadPacks([file(sample())])
  const n = m.TOTAL_PALETTES
  check('un uniforme y un emblema se visten', p.setPackUniform('ranger', 'helechal/helecho') && p.wardrobe.ranger.palette >= n && p.setPackCrest('helechal/brote') && p.crest !== p.livery.crest && !p.setPackUniform('vet', 'otro/pieza') && !p.setPackCrest('otro/pieza'))
  const text = saveText(p), saved = JSON.parse(text)
  check('en el guardado va la referencia, nunca un número de paleta que otro no tenga', saved.wardrobe.ranger.palette < n && text.includes('helechal/helecho') && text.includes('helechal/brote') && !text.includes('#5c7a34'))
  const v = newWorld(114)
  v.load(parseSaveText(text), NOW)
  check('sin el paquete se ve lo de serie, sin olvidar la elección', v.wardrobe.ranger.palette < n && v.wardrobe.ranger.pack === 'helechal/helecho' && v.crest === v.livery.crest && saveText(v).includes('helechal/brote'))
  v.loadPacks([file(sample())])
  check('al volver a ponerlo, todo sigue como estaba', v.wardrobe.ranger.palette >= n && v.crest !== v.livery.crest)
  v.setPalette('ranger', 0); v.setPackCrest('')
  check('elegir una paleta de serie o el propio emblema lo suelta', v.wardrobe.ranger.pack === '' && v.wardrobe.ranger.palette === 0 && v.crest === v.livery.crest)
  check('una referencia retorcida no se guarda', m.packKey('../x') === '' && m.packKey('a/b/c') === '' && m.packKey(`${'a'.repeat(25)}/b`) === '' && m.packKey(4) === '' && m.packKey('a/b') === 'a/b')
  const src = readFileSync(path.join(root, 'electron/cosmeticPacks.ts'), 'utf8')
  check('el proceso principal solo lee .json de su carpeta, sin enlaces ni subcarpetas', /isFile\(\)/.test(src) && /\.json/.test(src) && !/eval|require\(|import\(|recursive: true, withFileTypes/.test(src))
}

// ---------------------------------------------------------------- Lista 5 · Fase 2
/** Un mundo en el campo, con todo a la vista y sin prisa por ir a ningún sitio. */
const field5 = (seed, biome = 'fern_valley') => {
  const w = newWorld(500 + seed)
  w.skipOnboarding()
  w.resize(1280)
  w.settings.allPanels = true
  w.setMode('expedition')
  Object.assign(w.expedition.state, { seed, biome })
  w.expedition.arrive()
  w.now = NOW
  return w
}
const until5 = (w, seconds, stop = () => false, each = () => {}) => {
  for (let i = 0; i < seconds * 20; i++) {
    w.now += 50
    w.presence.seen?.()
    w.update(0.05, w.now)
    if (i % 10 === 0) w.events.drain()
    each(w)
    if (stop(w)) return true
  }
  return false
}
const mine5 = (w) => w.mineVisit.fieldOf(w.expedition.biome, w.expedition.island.seed)
const sky5 = (w) => w.skyVisit.fieldOf(w.expedition.biome, w.expedition.island.seed)
/** Abre una galería a mano, del pozo a la columna `to`. */
const bore5 = (f, g, to) => {
  while (f.isle.deep <= g) f.deepen()
  for (let c = 0; Math.abs(c) <= Math.abs(to); c += Math.sign(to)) for (let r = m.topRow(g); r < m.floorRow(g); r++) if (!f.open(c, r)) f.dig(m.mineIndex(c, r))
}
const down5 = (w, g) => until5(w, 200, () => w.orderMine(g)) && until5(w, 500, () => w.mineVisit.phase === 'work' && w.mineVisit.gallery === g)
const up5 = (w, tier) => until5(w, 200, () => w.orderSky(tier)) && until5(w, 500, () => w.skyVisit.phase === 'work' && w.skyVisit.tier === tier)
const islands5 = (n, f) => { for (const b of m.PLAYABLE_BIOMES) for (let q = 0; q < n; q++) f(b, new m.Island(b, q * 7919 + 3).seed) }

if (section('Lista 5 · 11. Vagoneta sobre raíles')) {
  const { RAIL, MINE, RailLine, linked, railOf, sidingOf, parting, LANDING } = m
  const f = new m.MineField('fern_valley', m.newMineIsle(77))
  check('una galería recién abierta no tiene cable, y una sin abrir tampoco', !linked(f, 0) && !linked(f, 5) && railOf(f, 5, 1) === 0)
  bore5(f, 0, RAIL.link + RAIL.lag - 1)
  const before = linked(f, 0, 1)
  bore5(f, 0, RAIL.link + RAIL.lag)
  check(`el cable se monta con ${RAIL.link} casillas de vía, y solo en su lado`, !before && linked(f, 0, 1) && !linked(f, 0, -1) && linked(f, 0) && railOf(f, 0, 1) === RAIL.link)
  // Las dos vagonetas del cable.
  const T = MINE.tile, edge = 40 * T
  for (const side of [1, -1]) {
    const q = new RailLine(side)
    q.settle(edge, true, true, true)
    q.cart.load = MINE.cart.room
    let hop = 0, cross = null, out = 0, a = q.cart.x, b = q.twin.x, trips = 0, t = 0
    const full = q.cart
    while (trips === 0 && t++ < 6000) {
      const c = q.cart, d = q.twin
      if (q.update(1 / 30, edge, true, true, true)) { trips++; break }
      hop = Math.max(hop, Math.abs(c.x - a), Math.abs(d.x - b))
      if (cross === null && Math.abs(d.x) >= Math.abs(c.x)) cross = Math.abs(c.x - q.siding)
      if (Math.abs(c.x) < LANDING - 1 || Math.abs(d.x) > edge || c.x * side < 0) out++
      a = c.x; b = d.x
    }
    check(`${side === 1 ? 'este' : 'oeste'}: la llena baja hasta el montacargas, se vacía y se cambian`, trips === 1 && q.twin === full && full.load === 0 && Math.abs(Math.abs(full.x) - LANDING) < 1, `${t}`)
    check('se cruzan en el apartadero, donde hay dos vías', cross !== null && cross < 26 && parting(cross) > 0.9, `a ${cross?.toFixed(1)} px`)
    check('ruedan sin saltos ni salirse de la vía', out === 0 && hop < (RAIL.speed * 3) / 30, `${hop.toFixed(2)} px por paso, ${out} fuera`)
  }
  check('el apartadero queda entre el pozo y el tajo a cualquier distancia', Array.from({ length: 60 }, (_, k) => (k + 22) * T).every((e) => sidingOf(e) > LANDING && sidingOf(e) < e - MINE.posts.cart))
  // Lo que se aprovecha de más.
  const ore = (deep) => {
    const w = field5(3)
    bore5(mine5(w), 0, deep)
    w.mineVisit.enter(w.expedition.biome, w.expedition.island.seed, 0, 1280, true, 0)
    w.mineVisit.out.length = 0
    for (let k = 0; k < 400; k++) {
      for (let j = 0; j < 20; j++) w.mineVisit.out.push({ type: 'ore', x: 0, y: 0, id: 'quartz', gallery: 0 })
      w.payMine()
      w.events.drain()
    }
    return w.mine.minerals.quartz / 8000
  }
  const plain = ore(6), rail = ore(RAIL.link + RAIL.lag + 2)
  check('con cable se saca un 10 % más de mineral', Math.abs(rail / plain - 1 - RAIL.yield) < 0.025, `${plain.toFixed(3)} → ${rail.toFixed(3)} por veta`)
  // En la mina de verdad: el aviso, una sola vez, y piedra al llegar arriba.
  const w = field5(9)
  bore5(mine5(w), 0, 18); bore5(mine5(w), 0, -18)
  let told = 0
  check('al alargar la galería se monta el cable y se avisa', down5(w, 0) && (w.mineVisit.travel(0), until5(w, 420, () => linked(w.mineVisit.field, 0), () => { for (const e of w.mineVisit.out) if (e.type === 'rails') told++ })), `lado ${w.mineVisit.side}, ${w.mineVisit.field.east[0]} y ${w.mineVisit.field.west[0]}`)
  const stone = w.resources.stone
  let on = 0
  until5(w, 260, () => false, () => { if (w.mineVisit.hauling) on++ })
  check('y las vagonetas suben y bajan solas', on > 100 && w.resources.stone > stone, `${(on / 20).toFixed(0)} s en marcha, +${Math.round(w.resources.stone - stone)} piedra`)
}

if (section('Lista 5 · 12. Bóvedas geológicas selladas')) {
  const { VAULT, VAULT_PRIZES, canCrack, bare, MINE } = m
  let bad = ''
  const prizes = {}, floors = {}
  islands5(60, (b, seed) => {
    const f = new m.MineField(b, m.newMineIsle(seed)), g = new m.MineField(b, m.newMineIsle(seed)), v = f.depths.vault
    if (JSON.stringify(f.depths) !== JSON.stringify(g.depths)) bad ||= `${b} ${seed}: no es fija`
    if (v.gallery < VAULT.from || v.gallery >= MINE.galleries) bad ||= `${b} ${seed}: nivel ${v.gallery}`
    if (Math.max(-v.c, v.c + v.w - 1) > MINE.half || (v.c <= MINE.station && v.c + v.w > -MINE.station)) bad ||= `${b} ${seed}: columna ${v.c}`
    if (f.caves.some((q) => q.gallery === v.gallery && q.c <= v.c + v.w && q.c + q.w >= v.c)) bad ||= `${b} ${seed}: en una caverna`
    if (f.depths.lakes.some((q) => q.gallery === v.gallery && q.c < v.c + v.w && q.c + q.w > v.c)) bad ||= `${b} ${seed}: en un lago`
    prizes[v.prize] = (prizes[v.prize] ?? 0) + 1
    floors[v.gallery] = (floors[v.gallery] ?? 0) + 1
  })
  check('una por isla, fija por semilla, del −5 al −10 y sin pisar nada', bad === '' && Object.keys(floors).length === MINE.galleries - VAULT.from, bad || JSON.stringify(floors))
  check('los tres premios salen, y ninguno se lo lleva todo', VAULT_PRIZES.every((k) => prizes[k] > 720 * 0.2), JSON.stringify(prizes))
  const cyc = new m.MineField('fern_valley', m.newMineIsle(77, 0)).depths.vault, cyc1 = new m.MineField('fern_valley', m.newMineIsle(77, 1)).depths.vault
  check('una mina renovada trae otra', JSON.stringify(cyc) !== JSON.stringify(cyc1))
  const f = new m.MineField('fern_valley', m.newMineIsle(77))
  check('hace falta pico o entibado de nivel 3, o una segunda bajada', !canCrack(f, 2, 2) && canCrack(f, 3, 0) && canCrack(f, 0, 3) && (f.isle.vault.seen = 1, !canCrack(f, 0, 0)) && (f.isle.vault.seen = 2, canCrack(f, 0, 0)))
  // De verdad: la primera bajada solo la encuentra; la segunda, la abre.
  const w = field5(9), g = mine5(w), v = g.depths.vault, visit = w.mineVisit
  bore5(g, v.gallery, v.c > 0 ? v.c + v.w + 2 : v.c - 3)
  check('asoma cuando la galería la deja entera a la vista', bare(g, v))
  check('en la primera bajada se encuentra y no se puede abrir', down5(w, v.gallery) && until5(w, 5, () => g.isle.vault.seen === 1) && visit.crack === null && w.toasts.items.some((x) => x.title === m.t('toast.vaultFound', { n: `\u2212${v.gallery + 1}` })), JSON.stringify(w.toasts.items.map((x) => x.title)))
  until5(w, 20)
  check('sin herramientas, la losa ni se inmuta', g.isle.vault.wear === 0 && !g.isle.vault.open)
  visit.leave()
  until5(w, 300, () => !visit.on && w.canMine)
  const mid = JSON.stringify(m.saveMine(w.mine).islands[w.expedition.biome].vault)
  const funds = w.totalFunds
  check('a la segunda llevan cuñas y la abren entre varios', down5(w, v.gallery) && until5(w, 5, () => visit.crack !== null) && until5(w, 420, () => g.isle.vault.open) && w.mine.vaults === 1 && w.totalFunds >= funds + VAULT.funds, `${g.isle.vault.wear}`)
  until5(w, 30)
  check('se abre una sola vez', w.mine.vaults === 1 && visit.crack === null)
  const back = reopen5(w)
  check('se guarda si se ha visto, lo golpeada que está y si se abrió', mid === '[1,0,0]' && back.mine.islands[w.expedition.biome].vault.open && back.mine.vaults === 1, mid)
  // Los tres premios, y el filón cuando ya no falta nada.
  const pay = (prize, prep = () => {}) => {
    const q = field5(4)
    prep(q)
    const was = { bones: JSON.stringify(q.skeletons ?? q.bones ?? null), text: '', minerals: { ...q.mine.minerals } }
    q.payVault('open', prize, 6, 0, 0, false, 1)
    return { q, was, toast: q.toasts.items.map((x) => x.text).join(' '), more: m.MINERAL_IDS.reduce((n, id) => n + q.mine.minerals[id] - was.minerals[id], 0) }
  }
  const bones = pay('bones'), amber = pay('amber'), lode = pay('lode')
  check('pieza de esqueleto, inclusión rara o un lote de minerales hondos', bones.toast.includes(m.t('vault.bones')) && bones.more === 0 && amber.more === 0 && lode.more >= VAULT.lode[0] / 2, `${bones.toast} · ${amber.toast} · ${lode.toast}`)
}

if (section('Lista 5 · 13. Lagos subterráneos y pasarelas de luces')) {
  const { SUNKEN, MINE, SPECIES, bare } = m
  let bad = '', total = 0, none = 0
  const beasts = new Set(), floors = new Set()
  islands5(60, (b, seed) => {
    const f = new m.MineField(b, m.newMineIsle(seed)), q = f.depths.lakes
    if (q.length === 0) none++
    total += q.length
    for (const s of q) {
      beasts.add(s.species); floors.add(s.gallery)
      if (s.gallery < SUNKEN.from) bad ||= `${b} ${seed}: nivel ${s.gallery}`
      if (SPECIES[s.species].diet !== 'swimmer' && !SPECIES[s.species].aquatic && SPECIES[s.species].biome !== 'coral_lagoon') bad ||= `${b} ${seed}: ${s.species} no es de mar`
      if (Math.max(-s.c, s.c + s.w - 1) > MINE.half || (s.c <= MINE.station && s.c + s.w > -MINE.station)) bad ||= `${b} ${seed}: columna ${s.c}`
      if (f.caves.some((c) => c.gallery === s.gallery && c.c <= s.c + s.w && c.c + c.w >= s.c)) bad ||= `${b} ${seed}: en una caverna`
    }
  })
  check('del −7 al −10, con sitio para la pasarela y nunca en el pozo', bad === '' && floors.size === MINE.galleries - SUNKEN.from, bad)
  check('ninguna mina se queda sin lago', none === 0 && total / 720 > 1.5, `${(total / 720).toFixed(2)} por mina`)
  check('los fósiles son de animales de mar variados', beasts.size >= 5, [...beasts].join())
  const w = field5(9), f = mine5(w), v = w.mineVisit, k = 0, q = f.depths.lakes[k]
  bore5(f, q.gallery, q.c > 0 ? q.c + q.w + 2 : q.c - 3)
  w.expedition.state.opened = ['fern_valley']
  const dna = () => w.incubator.state.dna?.[q.species] ?? w.incubator.dnaOf?.(q.species) ?? 0
  const had = JSON.stringify(w.toSaveData(NOW).incubator)
  check('se llega a uno, con el fósil en la orilla', bare(f, q) && down5(w, q.gallery) && v.fossil >= 0)
  check('el equipo lo saca sin haber pisado la costa', until5(w, 240, () => w.mine.lakes === 1) && (until5(w, 1), JSON.stringify(w.toSaveData(NOW).incubator) !== had) && w.toasts.items.some((x) => x.text.includes(SPECIES[q.species].name)), JSON.stringify(w.toasts.items.map((x) => x.text)))
  const bit = f.isle.lakes
  v.salvage(k)
  until5(w, 2)
  check('cada fósil, una vez', f.isle.lakes === bit && w.mine.lakes === 1 && dna() >= 0)
  let wet = 0
  until5(w, 60, () => false, () => { for (const p of v.crew.members) if (!Number.isFinite(p.x)) wet++ })
  check('se guarda y nadie se pierde por la pasarela', wet === 0 && reopen5(w).mine.islands.fern_valley.lakes === bit)
}

if (section('Lista 5 · 14. Sismógrafo de galerías')) {
  const { sound, MINE, SEISMO } = m
  let rich = 0, calm = 0, wrong = 0, vaults = 0, bad = '', peak = 0
  islands5(12, (b, seed) => {
    const f = new m.MineField(b, m.newMineIsle(seed))
    const v0 = f.version
    let vault = 0
    for (let g = 0; g < MINE.galleries; g++) {
      const q = sound(f, g)
      q.rich ? rich++ : calm++
      peak = Math.max(peak, q.score)
      if (q.vault) { vault++; if (f.depths.vault.gallery !== g) wrong++ }
      if (q.lake !== f.depths.lakes.some((s) => s.gallery === g)) wrong++
      if (Math.abs(q.c) > MINE.half || !Number.isFinite(q.score)) bad ||= `${b} ${seed} ${g}`
    }
    if (vault === 1) vaults++
    if (f.version !== v0) bad ||= 'cambia la mina al mirarla'
  })
  const n = rich + calm
  check('marca como ricas unas pocas galerías, no todas', rich / n > 0.15 && rich / n < 0.5, `${((rich / n) * 100).toFixed(0)} %`)
  check('señala siempre la bóveda y los lagos, y donde están', vaults === 12 * m.PLAYABLE_BIOMES.length && wrong === 0 && bad === '', `${vaults} ${wrong} ${bad}`)
  const f = new m.MineField('fern_valley', m.newMineIsle(77))
  const g = Array.from({ length: MINE.galleries }, (_, k) => k).sort((a, b) => sound(f, b).score - sound(f, a).score)[0]
  const q = sound(f, g)
  while (f.isle.deep <= g) f.deepen()
  for (let c = q.c - 4; c <= q.c + 4; c++) for (let r = m.topRow(g) - 1; r <= m.floorRow(g); r++) if (!f.open(c, r)) f.dig(m.mineIndex(c, r))
  const later = sound(f, g)
  check('al sacar la veta, la aguja señala otro sitio con menos', later.score < q.score && Math.abs(later.c - q.c) >= SEISMO.span / 2, `${q.score.toFixed(1)} en ${q.c} → ${later.score.toFixed(1)} en ${later.c}`)
  f.isle.vault.open = true
  check('abierta la bóveda, deja de marcarla', !sound(f, f.depths.vault.gallery).vault)
  const s = f.depths.lakes[0]
  bore5(f, s.gallery, s.c > 0 ? s.c + s.w + 1 : s.c - 2)
  check('y un lago ya descubierto, también', !f.depths.lakes.some((x) => x.gallery === s.gallery && !m.bare(f, x)) === !sound(f, s.gallery).lake)
}

if (section('Lista 5 · 15. Corrientes térmicas')) {
  const { THERMAL, SKY, SPECIES, draft, ledgeX } = m
  let bad = '', few = 9, n = 0
  islands5(60, (b, seed) => {
    const f = new m.SkyField(b, m.newSkyIsle(seed)), q = f.heights.thermals
    if (JSON.stringify(q) !== JSON.stringify(new m.SkyField(b, m.newSkyIsle(seed)).heights.thermals)) bad ||= 'no son fijas'
    few = Math.min(few, q.length); n += q.length
    for (const t of q) {
      const [a, z] = f.gap(t.tier, t.gap)
      if (t.tier < THERMAL.from || t.tier >= SKY.levels) bad ||= `${b} ${seed}: altura ${t.tier}`
      if (t.x < a || t.x > z) bad ||= `${b} ${seed}: fuera del vacío`
      if (SPECIES[t.species].diet !== 'flyer') bad ||= `${b} ${seed}: nido de ${t.species}`
      const x = ledgeX(f, t), p = f.peak(t.tier, t.peak)
      if (!p || Math.abs(x - p.x) > p.w / 2 || Math.abs(x - t.x) > Math.abs(p.x - t.x)) bad ||= `${b} ${seed}: el nido no da a la corriente`
    }
    if (q.length > 10) bad ||= 'no caben en el guardado'
  })
  check('suben por el vacío entre pilares, del +3 al +5, siempre en el mismo sitio', bad === '' && few >= 1, bad || `${(n / 720).toFixed(1)} por isla`)
  const f = new m.SkyField('fern_valley', m.newSkyIsle(77)), t = f.heights.thermals[0]
  check('dentro se vuela al doble; fuera y en otra altura, como siempre', THERMAL.boost === 2 && draft(f, t.tier, t.x) === 2 && draft(f, t.tier, t.x + THERMAL.half) === 1 && draft(f, 0, t.x) === 1)
  // De verdad: alguien cruza una en ala delta, y se descubre el nido.
  const w = field5(9), v = w.skyVisit, g = sky5(w), th = g.heights.thermals[0]
  g.isle.high = 5
  check('se llega a su altura', up5(w, th.tier))
  let k = 0
  const found = until5(w, 700, () => w.sky.hidden > 0, () => {
    v.left = Math.max(v.left, 60)
    if (k++ % 800 === 0 && v.phase === 'work' && !v.flight.on) v.tap({ what: 'thermal', i: 0 })
  })
  until5(w, 1)
  check('quien vuela por la corriente descubre el nido escondido', found && w.sky.hidden === 1 && w.toasts.items.some((x) => x.title === m.t('toast.ledge')), `${k / 20} s, ${JSON.stringify(w.toasts.items.map((x) => x.title))}`)
  // Dos vuelos enteros sobre el mismo vacío: con la corriente y como si no la hubiera.
  g.isle.bridges[th.tier] = g.row(th.tier).peaks.slice(1).map(() => 100)
  const fly = () => {
    const keep = [...g.heights.thermals]
    until5(w, 60, () => !v.flight.on)
    v.left = 900
    let secs = 0, from = null, rise = 0
    until5(w, 400, () => from !== null && !v.flight.on, () => { if (!v.flight.on) { if (v.phase === 'work' && k++ % 300 === 0) v.tap({ what: 'thermal', i: 0 }) } else { from ??= v.flight.from; secs += 0.05; rise = Math.max(rise, v.flight.y) } })
    return { secs, rise, keep }
  }
  const warm = fly()
  g.heights.thermals.length = 0
  g.heights.thermals.push({ ...th, x: 1e6 })
  const cold = fly()
  check('el vuelo dura menos y sube más que sin corriente', warm.secs > 1 && warm.secs < cold.secs * 0.9 && warm.rise > cold.rise + 5, `${warm.secs.toFixed(1)} s y ${warm.rise.toFixed(0)} px con ella; ${cold.secs.toFixed(1)} s y ${cold.rise.toFixed(0)} px sin ella`)
  const nests = g.isle.nests
  check('y no se cuenta dos veces', (until5(w, 20), (g.isle.nests & nests) === nests) && w.sky.hidden === [...g.isle.nests.toString(2)].filter((x) => x === '1').length && reopen5(w).sky.islands.fern_valley.nests === g.isle.nests)
}

if (section('Lista 5 · 16. Observatorio meteorológico')) {
  const { OBSERVATORY, PLAYABLE_BIOMES, BIOMES } = m
  const tiers = new Set()
  islands5(30, (b, seed) => tiers.add(new m.SkyField(b, m.newSkyIsle(seed)).heights.dome))
  check('sus ruinas están en el +4 o en el +5, según la isla', [...tiers].sort().join() === OBSERVATORY.tiers.join())
  const w = field5(9), f = sky5(w)
  check('antes de llegar arriba no se puede ni ver', w.domeTier === -1 && w.restoreDome() === 'locked' && !w.domeOn)
  f.isle.high = f.heights.dome + 1
  w.funds = OBSERVATORY.funds - 1
  const poor = w.restoreDome()
  w.funds = 1e6
  const bare = w.restoreDome()
  Object.assign(w.sky.goods, { fiber: OBSERVATORY.cost.fiber + 3, stone: OBSERVATORY.cost.stone })
  check('se restaura con fibra, piedra y fondos, y una vez', poor === 'funds' && bare === 'materials' && w.domeTier === f.heights.dome && w.restoreDome() === 'ok' && w.sky.goods.fiber === 3 && w.sky.goods.stone === 0 && w.funds === 1e6 - OBSERVATORY.funds && w.restoreDome() === 'max' && w.domeOn)
  // Los dos climas que vienen, y que se cumplen.
  let ok = 0
  for (let s = 0; s < 40; s++) {
    const q = field5(s, PLAYABLE_BIOMES[s % PLAYABLE_BIOMES.length])
    const said = [...q.weatherAhead].slice(0, 2), seen = []
    for (let k = 0; k < 2; k++) { q.weather.timer = 0.01; q.weather.update(0.1, BIOMES[q.expedition.biome].weathers); seen.push(q.weather.kind) }
    if (said.length === 2 && said.join() === seen.join()) ok++
  }
  check('anuncia los dos próximos climas, y aciertan', ok === 40, `${ok}/40`)
  // Pedir uno.
  let now = NOW
  check('sin observatorio no se puede pedir', !field5(8).callWeather('clear', now))
  w.weather.kind = 'fog'
  check('una Ventana Despejada llega al momento y se queda un rato', w.callWeather('clear', now) && w.weather.kind === 'clear' && w.weather.left === OBSERVATORY.seconds)
  check('una vez por hora', !w.callWeather('rain', now + 1000) && w.weatherWait(now) === 3600_000 && !w.callWeather('rain', now + 3599_000) && w.weather.kind === 'clear')
  now += 3600_000
  const rain = w.callWeather('rain', now)
  check('a la hora, Lluvia Suave', rain && w.weather.kind === 'rain')
  // El reloj, adelantado y atrasado.
  const back = now - 3 * 86400_000
  check('atrasar el reloj no la devuelve antes', !w.callWeather('clear', back) && w.weatherWait(back) > 3 * 86400_000 - 1)
  const kept = reopen5(w, () => {}, now)
  check('ni cerrar y abrir', kept.domeOn && !kept.callWeather('clear', now + 60_000) && kept.weatherWait(now + 60_000) > 3500_000)
  const ahead = now + 400 * 86400_000
  w.callWeather('clear', ahead)
  check('adelantarlo y volver deja esperando, no gana nada', w.weatherWait(now) > 0 && !w.callWeather('rain', now))
  // Donde no toca.
  const sea = field5(9, 'coral_lagoon'), s = sky5(sea)
  s.isle.high = 5; s.isle.dome = true
  check('en la laguna no hay lluvia que pedir', !sea.canCall('rain') && sea.canCall('clear') && !sea.callWeather('rain', NOW) && sea.callWeather('clear', NOW))
  check('un clima pedido es siempre uno de los de la isla', PLAYABLE_BIOMES.every((b) => { const q = field5(2, b); sky5(q).isle.dome = true; return ['clear', 'rain'].every((k) => !q.canCall(k) || (q.sky.called = 0, q.sky.lastSeen = 0, q.callWeather(k, NOW), q.weather.kind === k)) }))
}

if (section('Lista 5 · 17. Resina aérea, raíces fosilizadas y arboledas')) {
  const { ROOTS, RESIN, GROVE, MINE, rootShown } = m
  let bad = '', seeds = 9
  islands5(60, (b, seed) => {
    const f = new m.MineField(b, m.newMineIsle(seed)), q = f.depths.roots
    let n = 0
    for (let g = 0; g < ROOTS.galleries; g++) { const k = q.filter((r) => r.gallery === g).length; if (k < ROOTS.each[0] || k > ROOTS.each[1]) bad ||= `${b} ${seed}: ${k} en el ${g}` }
    for (const r of q) { n += r.seeds; if (r.gallery >= ROOTS.galleries || Math.abs(r.c) > MINE.half || Math.abs(r.c) <= MINE.shaft) bad ||= `${b} ${seed}: ${r.c}` }
    seeds = Math.min(seeds, n)
    if (q.length > 31) bad ||= 'no caben en el guardado'
  })
  check('raíces en el −1 y el −2 de todas las islas, con semillas para más de una arboleda', bad === '' && seeds >= GROVE.seeds * 2, bad || `${seeds}`)
  const w = field5(9), f = mine5(w), v = w.mineVisit
  bore5(f, 0, 40)
  const shown = f.depths.roots.filter((_, i) => rootShown(f, i)).length
  check('asoman al abrir la galería', shown >= 1 && down5(w, 0) && v.gallery === 0)
  check('el equipo las recoge al pasar', until5(w, 300, () => w.mine.seeds > 0) && f.isle.roots > 0, `${shown} a la vista`)
  const bits = f.isle.roots, got = w.mine.seeds
  const first = f.depths.roots.findIndex((_, i) => (bits & (1 << i)) !== 0)
  v.pluck(first)
  check('cada raíz, una vez, y se guarda', w.mine.seeds === got && reopen5(w).mine.seeds === got && reopen5(w).mine.islands.fern_valley.roots === bits)
  // La arboleda en el Parque.
  const p = park5(['triceratops', 'pteranodon'], 121)
  p.mine.seeds = GROVE.seeds - 1
  const none = p.plantGrove('triceratops')
  p.mine.seeds = GROVE.seeds + 1
  const calm = p.park.welfareFloor?.('triceratops')
  const look = () => p.park.attraction?.() ?? p.park.appeal ?? 0
  const a0 = look()
  check('plantar una cuesta semillas y se hace una vez por recinto', none === 'materials' && p.plantGrove('triceratops') === 'ok' && p.mine.seeds === 1 && p.plantGrove('triceratops') === 'max' && p.plantGrove('stegosaurus') === 'locked')
  check('el recinto la enseña y la guarda', p.park.enclosure('triceratops').flora === 1 && p.park.enclosure('pteranodon').flora === 0 && reopen5(p).park.state.enclosures.triceratops.flora === 1 && look() >= a0 && calm === p.park.welfareFloor?.('triceratops'))
  const odd = JUNK.map((x) => reopen5(p, (o) => { for (const e of Array.isArray(o.park?.enclosures) ? o.park.enclosures : Object.values(o.park?.enclosures ?? {})) e.flora = x }))
  check('un recinto con la arboleda estropeada se abre igual', odd.every((q) => q !== null && Number.isInteger(q.park.state.enclosures.triceratops.flora) && q.park.state.enclosures.triceratops.flora >= 0 && q.park.state.enclosures.triceratops.flora <= GROVE.kinds))
  // La resina del cielo.
  const s = field5(9), g = sky5(s), y = s.skyVisit
  g.isle.high = 5
  g.isle.bridges = g.rows.map((r) => r.peaks.slice(1).map(() => 0))
  check('arriba del todo gotea resina', up5(s, RESIN.tier) && until5(s, 60, () => y.drops.some((d) => d.on)))
  let top = 0
  const steps = []
  let prev = null
  until5(s, 14, () => y.drops[0].down, () => { const d = y.drops[0]; if (d.on && prev !== null) steps.push(prev - d.y); prev = d.on ? d.y : null; top = Math.max(top, d.y) })
  check('cae despacio hasta el suelo', y.drops[0].down && y.drops[0].y === 0 && Math.max(...steps) <= RESIN.fall / 20 + 0.01, `${Math.max(...steps)}`)
  const cash = s.totalFunds
  const hand = y.tap({ what: 'resin', i: 0 })
  y.crew.retask?.()
  until5(s, 0.1)
  const byHand = s.totalFunds - cash
  check('un clic la recoge', hand === 'resin' && s.sky.resin === 1 && byHand >= RESIN.funds && y.tap({ what: 'resin', i: 0 }) === 'wait', `${byHand}`)
  until5(s, 200, () => s.sky.resin >= 3, () => { y.left = 200; if (y.phase === 'work' && y.tier !== RESIN.tier) y.travel(RESIN.tier) })
  check('la que nadie recoge la aprovecha el equipo, y nunca hay más de tres', s.sky.resin >= 3 && y.drops.length === 3 && RESIN.idle < 1)
  y.travel(1)
  until5(s, 120, () => y.phase === 'work' && y.tier === 1)
  const n = s.sky.resin
  until5(s, 40, () => y.tier !== 1)
  check('en las demás alturas no gotea', y.drops.every((d) => !d.on) && s.sky.resin === n)
}

if (section('Lista 5 · 18. Puente o canopy, alternados')) {
  const { ZIPLINE, wayOf, cableAt, cablesUp, laneY, CREW_STAGE, GAME_HEIGHT, GROUND_Y } = m
  // Cada vacío se cruza de una sola manera, y se van turnando.
  let same = 0, gaps = 0, zips = 0, stray = 0, poor = 0, off = 0, first = 0, rows = 0
  islands5(60, (biome, seed) => {
    const f = new m.SkyField(biome, m.newSkyIsle(seed)), again = new m.SkyField(biome, m.newSkyIsle(seed))
    f.rows.forEach((r, t) => {
      const ways = r.peaks.slice(1).map((_, g) => wayOf(f, t, g))
      gaps += ways.length
      rows++
      if (ways[0] === 'zip') first++
      zips += ways.filter((x) => x === 'zip').length
      if (new Set(ways).size < 2) poor++
      for (let g = 1; g < ways.length; g++) if (ways[g] === ways[g - 1]) same++
      if (String(ways) !== String(r.peaks.slice(1).map((_, g) => wayOf(again, t, g)))) off++
      // El cable, solo donde toca: de torre a torre, las dos sobre su cima y pegadas al borde.
      const cables = f.heights.cables[t]
      if (cables.length !== ways.filter((x) => x === 'zip').length || cables.some((q) => ways[q.gap] !== 'zip' || f.peakAt(t, q.west) !== q.gap || f.peakAt(t, q.east) !== q.gap + 1 || f.gap(t, q.gap)[0] - q.west > ZIPLINE.stand + 1)) stray++
    })
  })
  check('en cada altura se alternan: nunca dos iguales seguidos ni una sola manera', same === 0 && poor === 0 && gaps > 5000, `${gaps} vacíos, ${zips} con canopy`)
  check('hay de los dos por igual, y no siempre empieza el mismo', Math.abs(zips / gaps - 0.5) < 0.05 && Math.abs(first / rows - 0.5) < 0.06, `${((zips / gaps) * 100).toFixed(0)} %, ${((first / rows) * 100).toFixed(0)} %`)
  check('la misma semilla da siempre lo mismo, y el cable va solo donde le toca', off === 0 && stray === 0, `${off} ${stray}`)
  let print = 0, late = 0
  islands5(60, (biome, seed) => { const f = new m.SkyField(biome, m.newSkyIsle(seed)); const t = JSON.stringify([f.rows.map((r) => [r.home, r.pad, r.peaks]), f.heights.thermals, f.heights.dome]); for (let i = 0; i < t.length; i++) if (m.PLAYABLE_BIOMES.indexOf(biome) < 12) print = (Math.imul(print, 31) + t.charCodeAt(i)) >>> 0; else late = (Math.imul(late, 31) + t.charCodeAt(i)) >>> 0 })
  check('las cimas, las corrientes y el observatorio de cada semilla son los de siempre', print === 2318545286, `${print}`)
  check('y los de las dos islas nuevas, desde que existen', late === 1948113190, `${late}`)
  const line = { gap: 0, west: 100, east: 520 }
  let rough = 0, low = 999
  for (let x = line.west; x < line.east; x++) { const c = cableAt(line, x); rough = Math.max(rough, Math.abs(cableAt(line, x + 1) - c)); low = Math.min(low, c) }
  check('el cable baja hacia el medio sin quiebros, y más flojo mientras se tensa', rough < 0.5 && cableAt(line, 100) === ZIPLINE.mast && Math.abs(low - (ZIPLINE.mast - ZIPLINE.sag)) < 0.1 && cableAt(line, 310, ZIPLINE.mast, 0) < low, `${rough.toFixed(2)} px por px, mínimo ${low.toFixed(1)}`)
  // Los pies, siempre dentro de la franja de tierra: por atrás que se vaya, nadie queda por encima del suelo.
  let sole = [99, -99], slip = 0
  for (let z = CREW_STAGE.back - 2; z <= CREW_STAGE.front + 2; z += 0.25) { const y = laneY(z); sole = [Math.min(sole[0], y), Math.max(sole[1], y)]; slip = Math.max(slip, laneY(z - 0.25) - y) }
  check('los carriles no levantan a nadie del suelo', sole[0] >= 0 && sole[1] <= GAME_HEIGHT - GROUND_Y - 6 && slip <= 0, `${sole.map((x) => x.toFixed(1)).join('–')} px`)

  // Con todo tendido: de una punta a otra y vuelta, a pie por los puentes y colgados por los canopys.
  const walk = (seed, tier) => {
    const w = field5(seed), f = sky5(w), v = w.skyVisit
    f.isle.high = tier + 1
    f.isle.bridges = f.rows.map((r) => r.peaks.slice(1).map(() => 100))
    f.version++
    const bad = new Set(), seen = { east: 0, west: 0, rode: new Set(), on: 0, off: 0 }
    let jumpX = 0, jumpY = 0, deep = 99, tall = -99, near = 999
    const was = new Map()
    const watch = () => {
      if (v.phase !== 'work' && v.phase !== 'gather') return was.clear()
      const hung = v.crew.hands.filter((h) => h.m.hung)
      for (const h of v.crew.hands) {
        const c = h.m
        if (c.aboard || c === v.crew.flyer) { was.delete(c); continue }
        const p = was.get(c)
        if (p) { jumpX = Math.max(jumpX, Math.abs(c.x - p[0])); jumpY = Math.max(jumpY, Math.abs(c.rise - p[1])) }
        was.set(c, [c.x, c.rise])
        const peak = v.field.peakAt(v.tier, c.x)
        if (c.hung) {
          const q = h.cable
          seen.rode.add(c.id)
          if (h.dir > 0) seen.east++; else seen.west++
          if (!q || c.x < q.west - 2 || c.x > q.east + 2 || c.move !== 'hang') bad.add(`cuelga donde no hay cable: ${c.move} en ${c.x.toFixed(1)} de ${q?.west}–${q?.east}`)
          deep = Math.min(deep, c.rise); tall = Math.max(tall, c.rise)
          for (const o of hung) if (o !== h && o.cable === q) { near = Math.min(near, Math.abs(o.m.x - c.x)); if (o.dir !== h.dir) bad.add('dos de frente') }
        } else {
          if (c.rise !== 0) bad.add(`flota ${c.rise}`)
          if (peak < 0 && wayOf(v.field, v.tier, v.row.peaks.findIndex((x) => x.x > c.x) - 1) === 'zip') bad.add('anda por un vacío sin puente')
          // Lo que pisa no está nunca por encima del borde del suelo más que lo que se mece un puente.
          if (peak >= 0 && v.foot(c.x, c.z, w.time) < 0) bad.add('pies en el aire')
        }
      }
      for (const e of v.out) { if (e.type === 'zipOn') seen.on++; if (e.type === 'zipOff') seen.off++ }
    }
    const far = (dir) => { const r = v.row; f.isle.sites = f.rows.map((q) => q.peaks.map((_, i) => ((dir > 0 ? i === q.peaks.length - 1 : i === 0) ? 0 : 100))) }
    far(1)
    const up = up5(w, tier)
    until5(w, 150, () => v.crew.members.some((c) => v.field.peakAt(v.tier, c.x) === v.row.peaks.length - 1), () => { v.left = 400; watch() })
    far(-1)
    v.crew.retask?.()
    until5(w, 240, () => v.crew.members.some((c) => v.field.peakAt(v.tier, c.x) === 0), () => { v.left = 400; watch() })
    v.leave()
    const home = until5(w, 260, () => v.phase !== 'gather' && v.phase !== 'work', watch)
    return { up, home, bad: [...bad], seen, jumpX, jumpY, deep, tall, near }
  }
  for (const [seed, tier] of [[9, 0], [11, 1], [23, 2]]) {
    const o = walk(seed, tier)
    check(`mundo ${seed}, nivel +${tier + 1}: cruzan en los dos sentidos y vuelven todos`, o.up && o.home && o.seen.east > 0 && o.seen.west > 0 && o.seen.rode.size >= 3, `${o.up} ${o.home} este ${o.seen.east}, oeste ${o.seen.west}, ${o.seen.rode.size} personas`)
    check(`mundo ${seed}, nivel +${tier + 1}: nadie flota, ni anda por el aire, ni se cuelga donde no hay cable`, o.bad.length === 0, o.bad.join('; '))
    check(`mundo ${seed}, nivel +${tier + 1}: sin saltos, de uno en uno y a la altura del cable`, o.jumpX <= ZIPLINE.speed / 20 + 1.6 && o.jumpY <= 1.6 && o.deep >= -(ZIPLINE.sag - ZIPLINE.mast + ZIPLINE.hang) - 1 && o.tall <= ZIPLINE.mast - ZIPLINE.hang + 0.1 && o.near > 40, `${o.jumpX.toFixed(1)} px y ${o.jumpY.toFixed(1)} px por paso, de ${o.deep.toFixed(1)} a ${o.tall.toFixed(1)} px, ${o.near.toFixed(0)} px entre ellos`)
  }

  // Tenderlo: primero las torres y luego el cable; mientras, nadie pasa del borde. Avisa la primera vez y cuenta aparte.
  const q = field5(11), g = sky5(q), u = q.skyVisit
  const gap = g.heights.cables[0].find((c) => c.gap >= g.rows[0].home)?.gap ?? g.heights.cables[0].at(-1).gap
  g.isle.high = 1
  g.isle.bridges = g.rows.map((r) => r.peaks.slice(1).map((_, i) => (i === gap ? 0 : 100)))
  g.isle.sites = g.rows.map((r) => r.peaks.map((_, i) => ((gap >= r.home ? i > gap : i <= gap) ? 0 : 100)))
  up5(q, 0)
  let over = 0, done = 0, told = 0
  const [x0, x1] = g.gap(0, gap)
  until5(q, 500, () => q.sky.zips > 0, () => {
    u.left = 400
    if (g.bridge(0, gap) < 100) for (const c of u.crew.members) if (!c.aboard && c !== u.crew.flyer && c.x > x0 + 2 && c.x < x1 - 2) over++
  })
  const left = g.bridge(0, gap)
  until5(q, 1)
  told = q.toasts.items.filter((x) => x.title === m.t('toast.zip')).length
  done = cablesUp(g, 0)
  check('se tiende desde el borde, sin pisar el vacío', left === 100 && over === 0, `${left} ${over}`)
  check('cuenta como canopy, no como puente, y se explica una vez', q.sky.zips === 1 && q.sky.bridges === 0 && done === g.heights.cables[0].length && told === 1 && reopen5(q).sky.zips === 1, `${q.sky.zips} canopys, ${q.sky.bridges} puentes, ${told} avisos`)
  // Una partida de antes, con todo tendido, se abre igual: lo hecho sigue hecho.
  const old = reopen5(q, (o) => { for (const k of Object.values(o.sky?.isles ?? {})) if (k && Array.isArray(k.bridges)) k.bridges = k.bridges.map((r) => r.map(() => 100)) })
  check('lo tendido en una partida de antes sigue tendido', old !== null && sky5(old).isle.bridges[0].every((x) => x === 100) && cablesUp(sky5(old), 0) === g.heights.cables[0].length)
}

if (section('Lista 5 · 19. Estaciones de relevo')) {
  const { RELAY, MINE, SKY } = m
  const w = field5(9), f = mine5(w), g = sky5(w)
  check('primero hay que haber llegado al nivel', !w.relayMineOpen && !w.relaySkyOpen && w.buildMineRelay() === 'locked' && w.buildSkyRelay() === 'locked')
  while (f.isle.deep <= RELAY.gallery) f.deepen()
  g.isle.high = RELAY.tier + 1
  w.funds = 0
  const poor = [w.buildMineRelay(), w.buildSkyRelay()]
  w.funds = 1e6
  const bare = [w.buildMineRelay(), w.buildSkyRelay()]
  for (const id of m.MINERAL_IDS) w.mine.minerals[id] = w.mine.found[id] = 100
  for (const id of m.SKY_GOODS) w.sky.goods[id] = 100
  const had = [0, 1, 2].map((q) => m.stock(w.mine, q))
  check('cuestan minerales o materiales del cielo, y fondos', poor.join() === 'funds,funds' && bare.join() === 'materials,materials' && w.buildMineRelay() === 'ok' && w.buildSkyRelay() === 'ok' && [0, 1, 2].every((q) => m.stock(w.mine, q) === had[q] - RELAY.mine.cost[q]) && w.funds === 1e6 - RELAY.mine.funds - RELAY.sky.funds && w.buildMineRelay() === 'max' && w.buildSkyRelay() === 'max')
  check('se guardan', reopen5(w).mine.relay && reopen5(w).sky.relay && !reopen5(w, (o) => { o.mine.relay = 'x'; delete o.sky.relay }).mine.relay)
  // En la mina: se acaba el tiempo en el −3, bajan al −5, descansan y siguen.
  const v = w.mineVisit
  check('se baja a trabajar', down5(w, 2))
  v.left = 2
  const seen = new Set()
  const rest = until5(w, 240, () => v.resting > 0, () => seen.add(v.gallery))
  check('al agotarse, van al puesto del −5 en vez de subir', rest && v.gallery === RELAY.gallery && v.on && w.toasts.items.some((x) => x.title === m.t('toast.relayMine', { n: `\u2212${RELAY.gallery + 1}` })), `${v.gallery} ${JSON.stringify(w.toasts.items.map((x) => x.title))}`)
  const woke = until5(w, RELAY.rest + 5, () => v.resting <= 0)
  check('descansan un rato y vuelven con las lámparas llenas', woke && v.left > MINE.auto.stay * RELAY.refill * 0.9, `${v.left.toFixed(0)} s`)
  check('y al nivel en el que estaban', until5(w, 200, () => v.phase === 'work' && v.gallery === 2))
  v.left = 2
  check('una vez por bajada: la segunda, a casa', until5(w, 300, () => !v.on || v.resting > 0) && !v.on)
  // Sin puesto, como siempre.
  const q = field5(9)
  while (mine5(q).isle.deep <= RELAY.gallery) mine5(q).deepen()
  down5(q, 2)
  q.mineVisit.left = 2
  check('sin puesto montado suben a la superficie', until5(q, 300, () => !q.mineVisit.on || q.mineVisit.resting > 0) && !q.mineVisit.on)
  // En el cielo.
  until5(w, 300, () => !w.mineVisit.on && w.canSky)
  const s = w.skyVisit
  check('se sube a trabajar', up5(w, 0))
  s.left = 2
  check('en el cielo, igual: refugio del +3', until5(w, 260, () => s.resting > 0) && s.tier === RELAY.tier && s.crew.lounging !== undefined)
  check('descansan y siguen en su altura', until5(w, RELAY.rest + 5, () => s.resting <= 0) && s.left > SKY.auto.stay * RELAY.refill * 0.9 && until5(w, 200, () => s.phase === 'work' && s.tier === 0), `${s.left.toFixed(0)}`)
  s.left = 2
  check('y la segunda, a casa', until5(w, 400, () => !s.on || s.resting > 0) && !s.on)
}

if (section('Lista 5 · 20. Corte vertical de los 16 niveles')) {
  const { MINE, SKY } = m
  const w = field5(9)
  const v = w.mineVisit, s = w.skyVisit
  const all = Array.from({ length: SKY.levels + 1 + MINE.galleries }, (_, k) => SKY.levels - k)
  check('dieciséis niveles, del +5 al −10', all.length === 16 && all[0] === 5 && all.at(-1) === -10)
  until5(w, 200, () => w.expedition.canOrder)
  check('al principio solo se puede ir al −1 y al +1', all.filter((n) => w.canReach(n)).join() === '1,-1', all.filter((n) => w.canReach(n)).join())
  check('a un nivel sin abrir no se va', !w.goToLevel(-7) && !w.goToLevel(4) && !w.goToLevel(0) && w.heading === null)
  while (mine5(w).isle.deep < 10) mine5(w).deepen()
  sky5(w).isle.high = 5
  until5(w, 200, () => w.expedition.canOrder)
  check('con todo abierto, se llega a los quince y no a uno que no existe', all.filter((n) => w.canReach(n)).length === 15 && !w.canReach(-11) && !w.canReach(6))
  const go = (n, secs = 900) => until5(w, 300, () => w.goToLevel(n)) && w.heading === n && until5(w, secs, () => w.level === n && (n === 0 ? !v.on && !s.on : (n < 0 ? v : s).phase === 'work'))
  check('un clic y bajan al −8', go(-8), `${w.level} ${w.heading}`)
  check('otro clic y de ahí al −2 sin salir de la mina', go(-2) && v.on)
  check('y del −2 al +4: suben, cruzan la isla y despegan', go(4), `${w.level} ${w.heading}`)
  check('del +4 al +1', go(1) && s.on)
  check('y a la superficie', go(0) && w.level === 0)
  until5(w, 5)
  check('al llegar, la orden queda cumplida', w.heading === null)
  // La columna: 16 filas que se pueden pulsar, dentro de la pestaña del mapa.
  const src = readFileSync(path.join(root, 'src/ui/levelsPane.ts'), 'utf8')
  const views = readFileSync(path.join(root, 'src/ui/views.ts'), 'utf8')
  check('cada fila es un botón con data-interactive y nombre legible', /data-interactive/.test(src) && /aria-label/.test(src))
  check('la mina, el cielo y los niveles comparten una sola vista', /map: \['expedition', 'levels'/.test(views) && !/map: \[[^\]]*'(mine|sky)'/.test(views) && /mine: \['map', 'levels'\]/.test(views))
  // Guardados dañados en todo lo nuevo de la fase.
  const base = JSON.parse(saveText(w, NOW))
  let broke = ''
  for (const key of ['mine', 'sky']) for (const x of JUNK) {
    for (const field of ['relay', 'seeds', 'count', 'called', 'lastSeen', 'islands']) {
      const o = structuredClone(base)
      o[key][field] = x
      const g = parseSaveText(JSON.stringify(o))
      if (g === null || broken(g[key === 'mine' ? 'mine' : 'sky']).length > 0) broke ||= `${key}.${field}=${JSON.stringify(x)}`
    }
    for (const field of ['vault', 'lakes', 'roots', 'nests', 'dome', 'high', 'deep']) {
      const o = structuredClone(base)
      for (const i of Object.values(o[key].islands)) i[field] = x
      const g = parseSaveText(JSON.stringify(o))
      if (g === null) { broke ||= `${key}.*.${field}=${JSON.stringify(x)}`; continue }
      const q = newWorld(5)
      q.load(g, NOW)
      run5(q, 0.5)
    }
  }
  check('un guardado roto en cualquier dato nuevo se abre igual', broke === '', broke)
  const old = structuredClone(base)
  for (const k of ['seeds', 'relay']) delete old.mine[k]
  for (const k of ['relay', 'called', 'lastSeen']) delete old.sky[k]
  old.mine.count.length = 4; old.sky.count.length = 3
  const q = parseSaveText(JSON.stringify(old))
  check('una partida de la versión anterior conserva sus galerías y sus puentes', q.mine.islands.fern_valley.deep === 10 && q.sky.islands.fern_valley.high === 5 && q.mine.vaults === 0 && !q.mine.relay && q.sky.called === 0)
}

if (section('Lista 5 · 21. Fósiles que asoman en la excavación')) {
  const ids = Object.keys(m.SPECIES)
  const finds = Object.fromEntries(m.FOSSIL_FINDS.map((k) => [k, ids.filter((id) => m.fossilFind(id) === k).length]))
  check('las 108 especies tienen su hallazgo y salen los cuatro', Object.values(finds).every((n) => n >= 4) && Object.values(finds).reduce((a, b) => a + b, 0) === ids.length, JSON.stringify(finds))
  check('las amonitas solo salen con animales marinos', ids.every((id) => m.fossilFind(id) !== 'ammonite' || m.SPECIES[id].diet === 'swimmer'))
  check('las capas cambian en el 70 % y el 40 % de la roca', [1, 0.7, 0.69, 0.4, 0.39, 0].map((v) => m.digLayer(v)).join() === '0,0,1,1,2,2')
  check('cada roca tiene su tono y todos son moderados', Object.values(m.SITE_PITCH).length === 6 && new Set(Object.values(m.SITE_PITCH)).size === 6 && Object.values(m.SITE_PITCH).every((v) => v >= 0.75 && v <= 1.25))
  // El centro del timbre: por debajo en la roca firme, por encima en el cincel.
  const bright = (name) => { const x = m.bakeEffect(name); let z = 0; const n = Math.floor(m.FX_RATE * 0.12); for (let i = 1; i < n; i++) if (x[i - 1] < 0 !== x[i] < 0) z++; return z }
  const [crust, firm, bone] = ['pick', 'pickFirm', 'pickBone'].map(bright)
  check('el pico suena más hondo en la roca firme y más fino junto al hueso', firm < crust && bone > firm, `${firm} · ${crust} · ${bone}`)
  // Un yacimiento de principio a fin: qué capa suena con cada integridad, y el hallazgo se dice una vez.
  for (const biome of ['fern_valley', 'coral_lagoon', 'frost_plateau']) {
    const w = field5(21, biome)
    const heard = [], said = []
    const names = m.FOSSIL_FINDS.map((k) => m.t(`float.find.${k}`))
    const spawn = w.floats.spawn.bind(w.floats)
    w.floats.spawn = (text, ...a) => { if (names.includes(text)) said.push(text); return spawn(text, ...a) }
    let ends = 0, last = null, bad = 0, species = null
    for (let i = 0; i < 20 * 160 && ends < 1; i++) {
      w.now += 50
      w.presence.seen?.()
      w.update(0.05, w.now)
      const ev = w.expedition.event
      const digging = w.expedition.hasEvent && ev.station === 'excavation'
      if (digging) { last = ev; species = ev.species }
      for (const e of w.events.drain()) if (e.type === 'station' && e.kind === 'excavation' && e.stage === 'work') { heard.push(e.layer); if (![0, 1, 2].includes(e.layer)) bad++ }
      if (last && !digging) ends++
    }
    check(`${biome}: el hallazgo se dice una sola vez por yacimiento`, ends === 1 && said.length === 1 && said[0] === m.t(`float.find.${m.fossilFind(species)}`), `${said.length} · ${said[0]}`)
    check(`${biome}: las capas se oyen en orden, de la costra al fósil`, bad === 0 && heard.length > 0 && heard.at(-1) === 2 && heard.every((v, i) => i === 0 || v >= heard[i - 1]), heard.join(''))
  }
}

if (section('El Acecho: el estudio de los animales salvajes')) {
  const S = m.STALK
  const hunters = m.SPECIES_IDS.filter(m.isHunter)
  check('grandes cazadores: carnívoros y reptiles marinos que cazan, nunca los voladores', hunters.length >= 30 && hunters.every((id) => m.SPECIES[id].diet !== 'flyer' && m.SPECIES[id].diet !== 'herbivore'), hunters.length)
  {
    // Las 108 son animales salvajes: todas se acechan, todas enseñan tres cosas distintas y todas reaccionan si los descubren.
    const w = field5(70)
    const mute = m.SPECIES_IDS.filter((id) => { w.expedition.state.biome = m.BIOME_IDS.find((b) => m.appearsIn(m.SPECIES[id], b)); return !w.expedition.canStalk(id) })
    check('las 108 especies se pueden acechar en su isla', m.SPECIES_IDS.length === 108 && mute.length === 0, mute.join())
    const acts = m.SPECIES_IDS.map((id) => m.STUDY_KINDS.map((k) => m.studyAct(id, k)))
    check('cada especie tiene tres escenas distintas, y entre todas salen las nueve', acts.every((l) => new Set(l).size === 3) && new Set(acts.flat()).size === m.STUDY_ACTS.length && acts.flat().every((a) => m.STUDY_ACTS.includes(a)))
    const with_ = (act) => m.SPECIES_IDS.filter((id) => m.studyAct(id, 'hunt') === act)
    check('cada una hace lo que le toca: picados los que vuelan, bancos los que nadan, duelos los grandes herbívoros', with_('dive').every((id) => m.SPECIES[id].diet === 'flyer') && with_('shoal').every((id) => m.SPECIES[id].diet === 'swimmer') && with_('duel').every((id) => m.SPECIES[id].diet === 'herbivore' && m.SPECIES[id].size !== 'small') && with_('hunt').every(m.isHunter) && with_('hunt').length === hunters.length)
    const nerve = (n) => m.SPECIES_IDS.filter((id) => m.nerveOf(id) === n)
    check('si los descubren: el cazador carga, quien sabe defenderse amaga y los demás se espantan', nerve('charge').length === hunters.length + 3 && ['velociraptor', 'quetzalcoatlus', 'hatzegopteryx'].every((id) => nerve('charge').includes(id)) && hunters.every((id) => m.nerveOf(id) === 'charge') && nerve('bluff').length >= 10 && nerve('bluff').every((id) => m.SPECIES[id].diet === 'herbivore' && m.SPECIES[id].size !== 'small') && nerve('bolt').length >= 20 && nerve('bolt').includes('pteranodon'), m.SPECIES_IDS.length - nerve('bolt').length)
    check('las tres reacciones y las nueve escenas tienen nombre en los cinco idiomas', ['es', 'en', 'pt', 'fr', 'de'].every((l) => { m.setLocale(l); return m.STUDY_ACTS.every((a) => !m.t(`stalk.act.${a}`).startsWith('stalk.')) && ['bolt', 'bluff', 'flee', 'kept', 'fleeText'].every((k) => !m.t(`toast.stalk.${k}`).startsWith('toast.')) }))
    m.setLocale('es')
    // Los que se baten se tocan con el morro: su medida es suya, no la de por defecto.
    const loose = with_('duel').filter((id) => m.reachOf(id) === m.halfOf(id) * 0.8)
    check('todos los que miden sus fuerzas tienen medido el morro', with_('duel').length >= 30 && loose.length === 0, loose.join())
  }
  {
    // ---- el carácter de cada especie
    const of = (t) => m.SPECIES_IDS.filter((id) => m.TRUST_OF[id] === t)
    check('cada especie tiene su carácter, y hay de sobra de los tres', m.TRUSTS.length === 3 && m.TRUSTS.every((t) => of(t).length >= 25) && m.SPECIES_IDS.every((id) => m.TRUSTS.includes(m.TRUST_OF[id])), m.TRUSTS.map((t) => of(t).length).join('/'))
    check('ningún gran cazador es sociable, y los más temibles son muy esquivos', of('sociable').every((id) => !m.isHunter(id)) && ['trex', 'giganotosaurus', 'spinosaurus', 'mosasaurus', 'velociraptor', 'utahraptor'].every((id) => m.TRUST_OF[id] === 'elusive') && ['gallimimus', 'brachiosaurus', 'ichthyosaurus', 'psittacosaurus'].every((id) => m.TRUST_OF[id] === 'sociable'))
    const poor = m.BIOME_IDS.filter((b) => m.TRUSTS.some((t) => !of(t).some((id) => m.appearsIn(m.SPECIES[id], b))))
    check('en todas las islas viven especies de los tres caracteres', poor.length === 0, poor.join())
    check('los tres tienen nombre y explicación en los cinco idiomas', ['es', 'en', 'pt', 'fr', 'de'].every((l) => { m.setLocale(l); return m.TRUSTS.every((t) => !m.t(`trust.${t}`).startsWith('trust.') && !m.t(`trust.${t}.text`).startsWith('trust.')) }))
    m.setLocale('es')
    check('cuanto más esquiva, más se gana', m.TRUST.loot.sociable < m.TRUST.loot.wary && m.TRUST.loot.wary < m.TRUST.loot.elusive && m.TRUST.work.sociable < m.TRUST.work.elusive)
    // De cerca no hay nada que estropear: ni tensión, ni alarma, ni forma de que salga mal.
    const near = (seed, treats) => {
      const k = new m.Stalk()
      k.begin('gallimimus', 'roar', null, seed)
      k.enter('watch')
      let t = 0, greets = 0, fed = 0, bad = 0
      for (; t < 120; t += 0.1) {
        if (treats && k.click() === 'treat') fed++
        const b = k.befriend(0.1, true)
        if (b === 'greet') greets++
        if (k.dread > 0 || k.quiet || k.watched || k.alarm > 0) bad++
        if (b === 'study') return { t, greets, fed, bad }
      }
      return { t: 999, greets, fed, bad }
    }
    const plain = Array.from({ length: 300 }, (_, i) => near(i * 31 + 5, false)), fond = Array.from({ length: 300 }, (_, i) => near(i * 31 + 5, true))
    const mean = (l) => l.reduce((a, r) => a + r.t, 0) / l.length
    check('una sociable se arrima a curiosear y siempre se deja estudiar, en mucho menos tiempo', plain.every((r) => r.t < 25 && r.greets >= 1 && r.bad === 0), `${mean(plain).toFixed(1)} s`)
    check('y si se le ofrece comida, antes todavía', fond.every((r) => r.fed >= 1 && r.bad === 0) && mean(fond) < mean(plain) - 0.5, `${mean(fond).toFixed(1)} s`)
  }
  {
    // ---- cada escena suelta: suave, dentro de la pantalla y a su tiempo, a tres anchos
    const names = { duel: 'triceratops', romp: 'protoceratops', pounce: 'compsognathus', dive: 'pteranodon', shoal: 'ichthyosaurus', roar: 'trex', call: 'brachiosaurus', young: 'trex' }
    const jumps = [], out = [], ground = []
    for (const [act, id] of Object.entries(names)) for (const [left, right] of [[20, 90], [60, 190], [190, 340]]) {
      const half = m.halfOf(id), r = { own: half, mate: half, reach: m.reachOf(id), left, right }
      const a = m.actMove(), b = m.actMove(), was = [0, 0, 0, 0]
      let first = true
      for (let i = 0; i <= S.scene * 20; i++) {
        m.perform(act, i / (S.scene * 20), 'roar', r, a, b)
        const now = m.takesTwo(act) ? [a.dx, a.dy, b.dx, b.dy] : [a.dx, a.dy, 0, 0]
        if (!first && now.some((v, j) => Math.abs(v - was[j]) > 14)) jumps.push(`${act} ${right}`)
        first = false
        now.forEach((v, j) => { was[j] = v })
        if (a.dx < -left - m.STUDY_ACT.duel.shove || a.dx > Math.max(right, 60)) out.push(`${act} ${right} ${a.dx.toFixed(0)}`)
        if (!['dive', 'shoal'].includes(act) && (a.dy > 0.01 || (m.takesTwo(act) && b.dy > 0.01))) ground.push(act)
      }
    }
    check('nadie da un salto de un fotograma a otro en ninguna escena', jumps.length === 0, [...new Set(jumps)].join())
    check('ni se mete en el puesto ni se sale de la pantalla', out.length === 0, [...new Set(out)].slice(0, 4).join())
    check('ni se hunde en el suelo', ground.length === 0, [...new Set(ground)].join())
    const r = { own: 60, mate: 60, reach: 58, left: 190, right: 340 }, a = m.actMove(), b = m.actMove()
    m.perform('duel', 0.55, 'roar', r, a, b)
    check('en el duelo se tocan los morros', Math.abs(b.dx - a.dx - (58 * 2 - m.STUDY_ACT.duel.lock)) < 1 && a.face === -1 && b.face === 1)
    m.perform('duel', 1, 'roar', r, a, b)
    check('y al final uno cede y se marcha', b.dx - a.dx > 160 && b.face === -1)
  }
  // ---- el puesto: animal, viento y paciencia, con miles de acechos sueltos
  const sit = (seed, id, click, hidden = 0, skill = 0.4, dt = 0.1) => {
    const k = new m.Stalk()
    k.begin(id, 'roar', null, seed)
    k.enter('watch')
    const seen = { sniff: 0, look: 0, safe: 0, snap: 0 }
    let t = 0
    for (; t < 400; t += dt) {
      const b = k.watch(dt, hidden, skill)
      if (b in seen) seen[b]++
      if (click && k.mood !== 'feed' && k.frozen <= 0) k.click()
      if (b === 'spotted' || b === 'study') return { won: b === 'study', t, seen, k }
    }
    return { won: false, t, seen, k }
  }
  const many = (n, ...a) => Array.from({ length: n }, (_, i) => sit(i * 7919 + 11, ...a))
  const share = (l) => l.filter((r) => !r.won).length / l.length
  const alone = many(3000, 'allosaurus', false), ordered = many(3000, 'allosaurus', true), dark = many(3000, 'allosaurus', false, 1, 1)
  const sly = many(3000, 'trex', false), slyOrdered = many(3000, 'trex', true)
  check('en reposo el equipo se las arregla casi siempre: lo descubren entre el 8 % y el 25 % de las veces', share(alone) > 0.08 && share(alone) < 0.25, (100 * share(alone)).toFixed(1))
  check('con una muy esquiva, solo, el equipo falla mucho más: entre un tercio y dos tercios', share(sly) > 0.33 && share(sly) < 0.67 && share(sly) > share(alone) * 1.8, (100 * share(sly)).toFixed(1))
  check('con la orden dada a tiempo no lo descubren nunca, ni las más esquivas', share(ordered) === 0 && share(slyOrdered) === 0, (100 * share(slyOrdered)).toFixed(2))
  check('de noche, con niebla y con experiencia cuesta mucho menos que los vean', share(dark) < share(alone) * 0.6, (100 * share(dark)).toFixed(1))
  check('siempre termina: entre 20 s y 90 s en el puesto', [...alone, ...ordered, ...dark, ...sly, ...slyOrdered].every((r) => r.t < 100) && ordered.every((r) => r.t > 20), Math.max(...sly.map((r) => r.t)).toFixed(0))
  check('en cada acecho el animal olfatea y levanta la cabeza al menos dos veces', ordered.every((r) => r.seen.sniff >= 2 && r.seen.look >= 2))
  check('olfatea siempre antes de mirar: hay tiempo de reaccionar', alone.every((r) => r.seen.sniff - r.seen.look <= 1 && r.seen.sniff >= r.seen.look))
  check('a un tic por segundo tampoco se atasca', many(400, 'trex', false, 0, 0.4, 1).every((r) => r.t < 120))
  const w1 = sit(5, 'trex', false), w2 = sit(5, 'trex', false)
  check('la misma semilla da el mismo acecho', w1.t === w2.t && w1.won === w2.won && w1.k.wind === w2.k.wind)
  { // El viento delata y las fotos se oyen.
    const k = new m.Stalk()
    k.begin('allosaurus', 'roar', null, 3)
    k.enter('watch')
    k.wind = -1
    const calm = k.chance(0, 0)
    k.wind = 1
    check('el viento a la espalda los delata', k.chance(0, 0) < calm - 0.1)
    let shots = 0
    for (let i = 0; i < 40; i++) { k.mood = 'feed'; k.moodT = 0; k.moodFor = 9; if (k.click() === 'snapshot') shots++; for (let j = 0; j < 30; j++) { k.moodT = 0; k.wind = -1; k.watch(0.1, 0, 0) } }
    check('las fotos a escondidas tienen tope y nunca descubren por sí solas', shots === S.shot.max && k.alarm < 1, shots)
  }
  // ---- en la isla: el viaje entero, a tres anchos de ventana y con y sin suerte
  const go = (seed, biome, width, kind, spot, who) => {
    const w = field5(seed, biome)
    w.resize(width)
    for (const x of Object.values(w.team.state.members)) x.level = 30
    // Aquí se mira el acecho; plantar cara tiene su propio apartado.
    w.settings.onAttack = 'flee'
    const ex = w.expedition, k = ex.stalk
    const id = m.SPECIES_IDS.find((q) => m.appearsIn(m.SPECIES[q], biome) && who(q))
    const r = { phases: [], jump: 0, off: 0, hidden: true, camp: 0, out: null, w, prey: null, seen: id, act: id && m.studyAct(id, kind), nerve: id && m.nerveOf(id), open: id && m.TRUST_OF[id] === 'sociable', pair: 0, wide: 0, close: 0, watched: 0, tents: 0 }
    if (!id || !ex.orderStalk(id)) return { ...r, out: `sin encargo ${biome} ${kind}` }
    let last = null, x = 0, pin = null
    const ok = until5(w, 900, () => r.out !== null, () => {
      if (k.phase !== last) { r.phases.push(k.phase); last = k.phase; if (k.phase === 'way') { const prey = m.takesTwo(r.act) ? id : r.act === 'hunt' ? ex.pickPrey(rngOf(seed), id) : null; k.begin(id, kind, prey, seed); k.lurk = 0; r.prey = prey } if (k.phase === 'watch') r.same = k.species === id }
      if (spot && k.phase === 'watch' && k.t > 3) { k.alarm = 1; k.wind = 1; if (k.mood !== 'feed' && !r.open) k.moodT = 99; if (r.open) k.click() }
      if (!spot && k.phase === 'watch') k.alarm = 0
      if (r.open) {
        // A la vista: nadie se esconde, no hay puesto y la gente se le acerca (o ella a la gente).
        if (ex.camps.some((q) => q.on)) r.tents++
        if (k.phase === 'watch') { r.watched++; if (w.crewScene.kind === 'stalk' || w.cast.members.some((c) => ['lurk', 'duck', 'sneak'].includes(c.move))) r.hidden = false; r.close = Math.max(r.close, ...w.cast.members.filter((c) => !c.aboard && c.x < ex.event.x).map((c) => 1 - (ex.event.x - m.halfOf(id) - c.x) / width)) }
      } else if (k.phase === 'watch' && k.t > 2.5) {
        // Todos agachados tras el puesto, entre el vehículo y el animal, y el animal a la vista.
        const front = Math.max(...w.cast.members.filter((c) => !c.aboard).map((c) => c.x))
        if (w.cast.members.some((c) => c.aboard) || front > ex.teamFrontX + 6 || ex.event.x > width || ex.event.x < front + 24) r.hidden = false
        const c = ex.camps.find((q) => q.on && Math.abs(q.x - ex.teamFrontX) < 4)
        if (c) r.camp++
        pin = c ?? pin
      }
      if (k.on && k.phase !== 'way' && last === k.phase && Math.abs(ex.event.x - x) > 30 && r.phases.at(-2) !== 'way') r.jump++
      x = ex.event.x
      // El segundo de la escena entra andando y se le ve hacer lo suyo.
      if (k.mate.on) { if (r.pair > 0 && Math.abs(k.mate.x - r.at) > 14) r.jump++; r.at = k.mate.x; r.pair++; if (k.phase === 'study' && k.mate.x - m.reachOf(id) < width - 24) r.wide++ }
      if (k.phase === 'flee' && k.t > 1.5 && !k.lost && ex.event.x - 40 > width) r.off++
      if (r.phases.length > 2 && k.phase === 'off') r.out = 'fin'
    })
    if (!ok) r.out = 'atascado en ' + k.phase
    r.pin = pin
    return r
  }
  const widths = [300, 560, 1024]
  const runs = []
  const act = (a) => (id) => m.studyAct(id, 'hunt') === a && m.TRUST_OF[id] !== 'sociable'
  const tame = (id) => !m.isHunter(id) && m.TRUST_OF[id] !== 'sociable'
  const kind = (a) => (id) => m.studyAct(id, 'hunt') === a && m.TRUST_OF[id] === 'sociable'
  ;[['fern_valley', 300, 'hunt', act('duel')], ['ash_peaks', 560, 'hunt', m.isHunter], ['coral_lagoon', 1024, 'hunt', m.isHunter], ['twilight_deep', 300, 'young', m.isHunter], ['golden_grove', 1024, 'roar', m.isHunter], ['primordial_canopy', 560, 'roar', tame],
    ['ochre_dunes', 1024, 'hunt', act('pounce')], ['amber_canyon', 560, 'hunt', act('dive')], ['coral_lagoon', 300, 'hunt', act('shoal')], ['frost_plateau', 1024, 'hunt', act('duel')],
    ['fern_valley', 560, 'hunt', kind('romp')], ['fern_valley', 1024, 'hunt', kind('duel')], ['coral_lagoon', 300, 'hunt', kind('shoal')], ['ochre_dunes', 300, 'hunt', kind('romp')], ['golden_grove', 1024, 'young', kind('duel')]].forEach(([b, width, what, who], i) => {
    for (const spot of [false, true]) runs.push({ b, width, spot, ...go(20 + i, b, width, what, spot, who) })
  })
  const bad = (f) => runs.filter((r) => !f(r)).map((r) => `${r.b} ${r.width} ${r.spot} ${r.seen} ${r.act}: ${r.out} ${r.phases.join('>')}`).join('; ')
  const all = (f) => runs.every(f)
  check('todos los acechos acaban, en tierra y en el mar, a 300, 560 y 1024 px', widths.length === 3 && all((r) => r.out === 'fin'), bad((r) => r.out === 'fin'))
  check('son la especie encargada y entre todos salen las escenas y las tres reacciones', all((r) => r.same) && new Set(runs.map((r) => r.act)).size === m.STUDY_ACTS.length && new Set(runs.map((r) => r.nerve)).size === 3, bad((r) => r.same))
  check('rastro, agachados, puesto y estudio, en ese orden', runs.filter((r) => !r.spot && !r.open).every((r) => /way>trail>creep>watch>study>off$/.test(r.phases.join('>'))), bad((r) => r.spot || r.open || /way>trail>creep>watch>study>off$/.test(r.phases.join('>'))))
  check('a una sociable se llega andando, y nada de lo que pase la espanta', runs.filter((r) => r.open).length === 10 && all((r) => !r.open || /way>trail>watch>study>off$/.test(r.phases.join('>'))), bad((r) => !r.open || /way>trail>watch>study>off$/.test(r.phases.join('>'))))
  check('y se la estudia de cerca, de pie y sin puesto', all((r) => !r.open || (r.watched > 60 && r.tents === 0 && r.close > 0.9)), bad((r) => !r.open || (r.watched > 60 && r.tents === 0 && r.close > 0.9)) + runs.filter((r) => r.open).map((r) => r.close.toFixed(2)).join())
  const ends = { charge: /watch>face>charge>flee>rest>off$/, bluff: /watch>(bluff|face>charge>flee)>rest>off$/, bolt: /watch>bolt>rest>off$/ }
  check('si los descubren: se les encara y huyen, amago o estampida, según quién sea; luego un respiro y a seguir', all((r) => !r.spot || r.open || ends[r.nerve].test(r.phases.join('>'))), bad((r) => !r.spot || r.open || ends[r.nerve].test(r.phases.join('>'))))
  check('cuando es cosa de dos, el segundo entra a tiempo y se le ve también en la ventana estrecha', runs.filter((r) => !r.spot || r.open).every((r) => m.takesTwo(r.act) === (r.pair > 0) && (r.pair === 0 || r.wide > 60)), bad((r) => (r.spot && !r.open) || (m.takesTwo(r.act) === (r.pair > 0) && (r.pair === 0 || r.wide > 60))))
  check('en el puesto están todos a pie, juntos y por detrás del animal, que se ve; ante una sociable, nadie se agacha', all((r) => r.hidden), bad((r) => r.hidden))
  check('el puesto se levanta justo donde se agachan', all((r) => r.open || r.camp > 5), bad((r) => r.open || r.camp > 5))
  check('nada salta de sitio', all((r) => r.jump === 0), bad((r) => r.jump === 0))
  check('al huir, el perseguidor no se sale de la pantalla', all((r) => r.off === 0), bad((r) => r.off === 0))
  check('la presa vive en la isla y no caza; en lo que es cosa de dos, el otro es de los suyos', runs.filter((r) => r.prey).every((r) => (r.act === 'hunt' ? !m.isHunter(r.prey) : r.prey === r.seen) && m.appearsIn(m.SPECIES[r.prey], r.b)))
  {
    const w = field5(81)
    w.orderStalk('triceratops')
    until5(w, 600, (x) => x.expedition.stalk.phase === 'watch' && x.expedition.stalk.t > 3)
    const e = w.expedition.event, over = []
    for (const s of w.trail.spots) s.active = false
    for (const c of w.expedition.clues) Object.assign(c, { active: true, x: e.x })
    for (let y = 60; y < 124; y += 8) over.push(w.isInteractiveAt(Math.round(e.x), y))
    w.expedition.stalk.mood = 'sniff'
    w.expedition.stalk.frozen = 0
    w.click(Math.round(e.x), 118)
    check('en el puesto manda el animal: ni rastros ni parajes roban el clic', over.every(Boolean) && w.expedition.stalk.stills === 1, `${over} ${w.expedition.stalk.stills}`)
  }
  { // Aunque se la estudie en un suspiro, la escena espera al segundo y no se queda esperando para siempre.
    const late = ['gallimimus', 'protoceratops', 'brachiosaurus'].map((id, i) => {
      const w = field5(82 + i), ex = w.expedition, k = ex.stalk
      w.resize(1600)
      ex.orderStalk(id)
      let jump = 0, x = null, waited = false
      until5(w, 600, () => k.phase === 'watch')
      k.begin(id, 'hunt', id, 5 + i)
      k.enter('watch')
      k.study = 1
      const done = until5(w, 60, () => k.phase === 'off', () => { if (k.phase === 'study' && k.t === 0) waited = true; if (k.mate.on) { if (x !== null) jump = Math.max(jump, Math.abs(k.mate.x - x)); x = k.mate.x } else x = null })
      return { id, done, jump, waited }
    })
    check('si el segundo de la escena llega tarde, se le espera y la escena sigue', late.every((r) => r.done && r.waited && r.jump < 14), late.map((r) => `${r.id} ${r.done} ${r.waited} ${r.jump.toFixed(1)}`).join())
  }
  { // A un animal que se arrima no lo tapa nadie: quien quede a su altura, por detrás.
    const seen = ['gallimimus', 'triceratops', 'parasaurolophus'].flatMap((id, i) => [376 / 1.25, 560, 1280].map((width) => {
      const w = field5(90 + i), ex = w.expedition, k = ex.stalk
      w.resize(width)
      ex.orderStalk(id)
      let over = 0, frames = 0
      until5(w, 200, () => k.phase === 'study', () => {
        if (k.phase !== 'watch' || k.t < 4) return
        const s = w.crewScene
        for (const p of w.cast.members) if (!p.aboard && p.arrived) { frames++; if (Math.abs(p.x - s.cx) < s.half * 0.9 && p.z >= -0.5) over++ }
      })
      return { id, width, over, frames }
    }))
    check('nadie tapa al animal que se acerca, tampoco en la ventana pequeña', seen.every((r) => r.frames > 100 && r.over === 0), seen.map((r) => `${r.id} ${r.width} ${r.over}/${r.frames}`).join())
  }
  // ---- lo que se gana
  const won = runs.find((r) => !r.spot && !r.open), lost = runs.find((r) => r.spot && !r.open)
  const bits = (w) => m.SPECIES_IDS.reduce((a, id) => a + w.album.state.entries[id].studies, 0)
  check('presenciarlo deja su sello en el Álbum; si los descubren, no', bits(won.w) > 0 && won.w.album.studyCount === 1 && bits(lost.w) === 0, `${bits(won.w)} ${bits(lost.w)}`)
  check('descubiertos, se gana algo igualmente y nadie resulta herido', lost.w.totalFunds > 0 && lost.w.expedition.squad.hp > 0)
  check('un encargo cumplido deja descansar la isla; uno fallido se repite', won.w.expedition.state.stalk.wanted === null && won.w.expedition.state.stalk.rest > 0 && !won.w.orderStalk('any') && lost.w.expedition.state.stalk.wanted !== null)
  {
    const w = field5(77)
    const a = w.album
    check('tres estudios distintos por especie, y repetir no cuenta', a.study('trex', 'hunt') && !a.study('trex', 'hunt') && a.study('trex', 'roar') && a.study('trex', 'young') && a.state.entries.trex.studies === m.ALL_STUDIES && a.studyCount === 3)
    check('se encarga cualquiera que viva aquí, cace o no; las de otra isla no', w.orderStalk('triceratops') && !w.orderStalk('mosasaurus') && w.orderStalk('any') && w.orderStalk(null) && !w.orderStalk(null))
    w.orderStalk('any')
    a.study('spinosaurus', 'young')
    const v = reopen5(w)
    check('sellos y encargo sobreviven al cerrar', v.album.state.entries.trex.studies === 7 && v.album.state.entries.spinosaurus.studies === 4 && v.expedition.state.stalk.wanted === 'any')
    check('una partida anterior se abre sin acechos', reopen5(w, (o) => { delete o.expedition.stalk; for (const e of Object.values(o.album.entries)) delete e.studies })?.album.studyCount === 0)
    check('un guardado manipulado no rompe nada ni inventa sellos', JUNK.every((j) => { const g = reopen5(w, (o) => { o.expedition.stalk = j; o.album.entries.trex.studies = j; o.album.entries.triceratops.studies = 255 }); return g !== null && g.album.state.entries.triceratops.studies === 7 && g.album.state.entries.trex.studies <= 7 && [null, 'any'].includes(g.expedition.state.stalk.wanted) }))
    const raid = field5(78)
    raid.orderStalk('any')
    until5(raid, 600, (x) => x.expedition.stalk.phase === 'trail')
    const camps = raid.expedition.camps.filter((c) => c.on).length
    const back = reopen5(raid)
    check('cerrar a mitad de un acecho vuelve al camino sin perder el encargo', camps === 1 && back.expedition.stalk.phase === 'off' && back.expedition.state.stalk.wanted === 'any')
    until5(back, 30)
    check('irse de la isla recoge el puesto', (() => { raid.expedition.state.opened = [...m.BIOME_IDS]; raid.setBiome('amber_canyon'); return raid.expedition.camps.every((c) => !c.on) && !raid.expedition.stalk.on })())
  }
  // ---- los safaris de siempre: cada manada, con el carácter de quien la guía
  const herd = (seed, biome, id, width, order) => {
    const w = field5(seed, biome)
    w.resize(width)
    for (const x of Object.values(w.team.state.members)) x.level = 30
    const ex = w.expedition, settle = ex.settleHerd.bind(ex)
    ex.state.completed[biome] = 3
    ex.rollStalk = ex.rollScene = () => false
    ex.settleHerd = () => { for (let i = 0; i < ex.queueLen; i++) ex.queue[i] = id; settle(); ex.wavesToEvent = 99 }
    const r = { herds: 0, fled: 0, looks: 0, spooked: 0, hands: 0, low: 0, ticks: 0, loud: '', front: 0, still: 0, starts: 0, close: 9999, moved: 0, funds: 0, wild: 0, after: 0 }
    let was = false, inside = false, ran = false
    const at = new Map()
    until5(w, 1500, () => r.herds >= 6 && !inside, () => {
      for (let i = 0; i < w.events.length; i++) { const t = w.events[i]?.type; if (t === 'float' && /come de la mano/i.test(w.events[i].text)) r.hands++ }
      const on = ex.station === 'safari' && ex.event.active && ex.event.species === id && !ex.stalk.on, c = w.crewScene
      if (on && !inside) { inside = true; ran = false; r.herds++ }
      if (inside && ex.fled > 0) ran = true
      if (inside && ex.station !== 'safari') { inside = false; if (ran) r.fled++ }
      if (ex.staring && !was) { r.looks++; at.clear() }
      if (order && ex.staring) w.click(Math.round(ex.event.x), 92)
      was = ex.staring
      if (!on || !(c.wild || c.meet) || ex.hasEvent === false) { at.clear(); return }
      r.ticks++
      if (c.wild) r.wild++
      for (const p of w.cast.members) {
        if (p.aboard || p.x < c.truck) continue
        if (['lurk', 'sneak', 'duck', 'inspect', 'snap'].includes(p.move)) r.low++
        if (c.wild && p.arrived && p.age > 1 && p.move !== 'thumbs' && m.LOUD.has(p.move)) r.loud = p.move
        if (p.x < ex.event.x) r.close = Math.min(r.close, ex.event.x - m.halfOf(id) - p.x)
        // Mientras mira, el que está quieto no se mueve.
        if (ex.staring) { const q = at.get(p); if (q !== undefined) r.moved = Math.max(r.moved, Math.abs(p.x - q)); if (p.move === 'duck') r.still++; at.set(p, p.x) }
      }
    })
    r.funds = w.totalFunds
    r.herd = ex.herd
    return r
  }
  const shy = [herd(90, 'fern_valley', 'velociraptor', 1024, false), herd(91, 'coral_lagoon', 'elasmosaurus', 560, false), herd(92, 'amber_canyon', 'pteranodon', 300, false)]
  const told = [herd(90, 'fern_valley', 'velociraptor', 1024, true), herd(92, 'amber_canyon', 'pteranodon', 300, true)]
  const meek = [herd(93, 'fern_valley', 'gallimimus', 1024, false), herd(94, 'coral_lagoon', 'ichthyosaurus', 300, false)]
  const care = [herd(95, 'fern_valley', 'triceratops', 1024, false), herd(96, 'ash_peaks', 'allosaurus', 560, false)]
  const sum = (l, k) => l.reduce((a, r) => a + r[k], 0)
  check('una manada muy esquiva, a la vista, casi siempre huye entera', sum(shy, 'herds') >= 12 && sum(shy, 'fled') >= sum(shy, 'herds') * 0.6, `${sum(shy, 'fled')} de ${sum(shy, 'herds')}`)
  check('siempre mira antes de huir, y con la orden a tiempo se queda', shy.every((r) => r.looks >= r.fled) && sum(told, 'looks') > 0 && sum(told, 'fled') === 0, `${sum(told, 'fled')} de ${sum(told, 'herds')}`)
  check('aunque huyan, el viaje sigue y algo se apunta', shy.every((r) => r.funds > 0))
  check('las prudentes y las sociables no huyen', [...meek, ...care].every((r) => r.fled === 0 && r.herds >= 4), [...meek, ...care].map((r) => `${r.fled}/${r.herds}`).join())
  check('ante una prudente, a escondidas; ante una sociable, a la vista', care.every((r) => r.wild > r.ticks * 0.8) && meek.every((r) => r.wild === 0 && r.ticks > 100), [...care, ...meek].map((r) => `${r.wild}/${r.ticks}`).join())
  check('a escondidas nadie hace ruido ni aspavientos (como mucho, el pulgar arriba)', [...care, ...shy, ...told].every((r) => r.loud === ''), [...care, ...shy, ...told].map((r) => r.loud).join())
  check('cuando la manada mira, todos se agachan y nadie se mueve', shy.every((r) => r.still > 20 && r.moved < 3), shy.map((r) => `${r.still} ${r.moved.toFixed(1)}`).join())
  check('las sociables se dejan tocar: la gente llega más cerca', Math.min(...meek.map((r) => r.close)) < 30, [...meek, ...care].map((r) => r.close.toFixed(0)).join())
  // ---- cada cuánto salen solos
  {
    const w = field5(79)
    w.expedition.state.completed.fern_valley = 5
    let stations = 0, stalks = 0, was = '', on = false, gap = 0, worst = 0
    until5(w, 5400, () => false, () => {
      const ex = w.expedition, key = `${ex.level}/${ex.state.stage}/${ex.station}`
      if (key !== was) { was = key; if (ex.station === 'safari') { stations++; gap++; worst = Math.max(worst, gap) } }
      if (ex.stalk.on && !on) { stalks++; gap = 0 }
      on = ex.stalk.on
    })
    check('sin encargarlos salen solos a menudo (uno de cada dos a cinco safaris)', stalks >= stations * 0.2 && stalks <= stations * 0.5 && worst <= S.atLeast + 4, `${stalks} de ${stations} safaris, espera ${worst}`)
  }
  // ---- lo que se oye
  check('la tensión sube paso a paso y es máxima al huir', (() => { const k = new m.Stalk(); k.begin('trex', 'roar', null, 1); const d = (p, mood = 'feed') => { k.enter(p); k.mood = mood; return k.dread }; return d('way') === 0 && d('trail') < d('creep') + 0.05 && d('watch', 'feed') < d('watch', 'sniff') && d('watch', 'sniff') < d('watch', 'look') && d('charge') === 1 && d('rest') < 0.3 })())
  check('en cuanto deja de perseguirlos, la tensión afloja', (() => { const k = new m.Stalk(); k.begin('trex', 'roar', null, 1); k.enter('flee'); const a = k.dread; k.lost = true; return a === 1 && k.dread < 0.5 })())
  check('la música sigue al acecho aunque la estación sea tranquila', m.tensionOf({ ...field5(80).expedition.pulse, dread: 0.7 }) === 0.7)
  check('el latido y el resuello son graves; la rama, seca y breve', ['heart', 'breath', 'sniff', 'stare', 'twig', 'hush'].every((n) => m.SOUND_NAMES.includes(n)) && m.bakeEffect('heart').length / m.FX_RATE < 0.8 && m.bakeEffect('twig').length / m.FX_RATE < 0.8)
}

if (section('Cara a cara: huir o plantar cara')) {
  const K = m.ATTACK
  const nerve = (id) => m.nerveOf(id), calm = (id) => m.TRUST_OF[id] === 'sociable'
  {
    // ---- quién carga
    const all = m.SPECIES_IDS, can = all.filter(m.canCharge)
    check('cargan los cazadores y quien sabe defenderse; nunca una sociable ni quien se espanta', can.length >= 30 && all.every((id) => m.canCharge(id) === (!calm(id) && nerve(id) !== 'bolt')) && ['trex', 'triceratops', 'mosasaurus', 'velociraptor'].every(m.canCharge) && ['gallimimus', 'pteranodon', 'brachiosaurus'].every((id) => !m.canCharge(id)), can.length)
    const serious = (id) => Array.from({ length: 800 }, (_, i) => { const k = new m.Stalk(); k.begin(id, 'roar', null, i * 7907 + 3); return k.charges }).filter(Boolean).length / 800
    check('descubiertos, un cazador va siempre en serio; quien amaga, más o menos la mitad; quien se espanta, nunca', serious('trex') === 1 && Math.abs(serious('triceratops') - K.bluff) < 0.06 && serious('pteranodon') === 0, serious('triceratops').toFixed(2))
    const lurks = Array.from({ length: 800 }, (_, i) => { const k = new m.Stalk(); k.begin('trex', 'roar', null, i * 7907 + 3); k.phase = 'trail'; k.trail = 300; k.left = 1; return k.turns }).filter(Boolean).length / 800
    check('siguiendo a un cazador, a veces es él quien sale a su encuentro', Math.abs(lurks - K.ambush) < 0.06, lurks.toFixed(2))
    // ---- las cuentas: la probabilidad que se enseña es la de verdad
    const play = (id, edge, seed, how) => {
      const f = new m.Standoff()
      f.size(id, edge, seed)
      const odds = f.odds
      f.begin()
      for (let t = 0; t < 300; t += 0.1) {
        if (how === 'dart' && f.phase === 'gather' && f.open) f.click()
        if (how === 'flare' && f.prime) f.click()
        const b = f.step(0.1, true)
        if (b === 'won' || b === 'lost') return { won: b === 'won', odds, t, darts: f.darts, slips: f.slips }
      }
      return { won: false, odds, t: 999, darts: 0, slips: 0 }
    }
    const share = (id, edge, how) => { const l = Array.from({ length: 3000 }, (_, i) => play(id, edge, i * 6151 + 7, how)); return { p: l.filter((r) => r.won).length / l.length, odds: l[0].odds, l } }
    const cases = [['compsognathus', 1], ['velociraptor', 1.4], ['trex', 0.4], ['trex', 1], ['trex', 3], ['triceratops', 0.8]].map(([id, edge]) => ({ id, edge, ...share(id, edge) }))
    check('el tanto por ciento del botón es el que sale jugando', cases.every((c) => Math.abs(c.p - c.odds) < 0.03), cases.map((c) => `${c.id} ${c.edge}: ${(c.odds * 100).toFixed(0)}/${(c.p * 100).toFixed(0)}`).join(', '))
    check('ni imposible ni seguro, y con mejor equipo siempre sube', m.SPECIES_IDS.every((id) => { let was = 0; for (const e of [0, 0.3, 0.6, 1, 1.5, 2, 9]) { const p = m.standOdds(m.stopChance(id, e), m.chargesOf(id), K.lives); if (p < was || p < 0.08 || p > 0.98) return false; was = p } return was > 0.5 }))
    const dart = share('trex', 1, 'dart'), flare = share('trex', 0.2, 'flare')
    check('los dardos ayudan, con tope; con la bengala siempre a tiempo no se cuela nunca', dart.p > cases[3].p + 0.04 && dart.l.every((r) => r.darts <= K.dart.max) && flare.p === 1 && flare.l.every((r) => r.slips === 0), `${(cases[3].p * 100).toFixed(0)} → ${(dart.p * 100).toFixed(0)} % con dardos`)
    check('siempre acaba en menos de un minuto', cases.every((c) => c.l.every((r) => r.t < 60)), Math.max(...cases.flatMap((c) => c.l.map((r) => r.t))).toFixed(0))
    check('a un tic por segundo también termina', Array.from({ length: 300 }, (_, i) => { const f = new m.Standoff(); f.size('trex', 1, i); f.begin(); for (let t = 0; t < 120; t++) { const b = f.step(1, true); if (b === 'won' || b === 'lost') return true } return false }).every(Boolean))
  }
  // ---- en la isla: de dónde viene, qué se elige y cómo acaba, a tres anchos
  const go = (seed, biome, width, id, from, plan, luck, click) => {
    const w = field5(seed, biome)
    w.resize(width)
    for (const x of Object.values(w.team.state.members)) x.level = 30
    w.settings.onAttack = plan
    const ex = w.expedition, k = ex.stalk, f = k.fight
    const size = f.size.bind(f)
    f.size = (...a) => { size(...a); if (luck !== null) f.rng = () => (luck ? 0.05 : 0.97) }
    if (from === 'herd') {
      const settle = ex.settleHerd.bind(ex)
      ex.state.completed[biome] = 3
      const own = rngOf(seed)
      ex.rollStalk = () => { ex.fate = own; return false }
      ex.rollScene = () => false
      ex.settleHerd = () => { for (let i = 0; i < ex.queueLen; i++) { ex.queue[i] = id; ex.queueElite[i] = false } settle(); ex.wavesToEvent = 99 }
      ex.rollTemper = () => { ex.temper = true }
    } else if (!ex.orderStalk(id)) return { out: `sin encargo ${id}` }
    const r = { b: biome, width, id, from, plan, w, phases: [], beats: '', jump: 0, off: 0, touch: 0, front: 0, face: 0, box: 0, out: null, floats: 0, late: 0, sum: null, hp: 0, faced: 0, turret: 0, shots: 0, sudden: null, armed: true }
    let last = null, x = 0, rush = null
    until5(w, 900, () => r.out !== null, () => {
      const e = ex.event
      if (k.phase !== last) {
        r.phases.push(k.phase)
        if (k.phase === 'way') { k.begin(id, 'roar', null, seed); k.earnest = true; k.lurk = from === 'ambush' ? 0.5 : 0 }
        if (k.phase === 'face') { r.sum = [w.totalFunds, w.album.state.entries[id].faced]; r.sudden = k.sudden; x = e.x; r.herd = k.herd }
        last = k.phase
      }
      if (from === 'spot' && k.phase === 'watch' && k.t > 3) { k.alarm = 1; k.wind = 1; if (k.mood !== 'feed') k.moodT = 99 }
      if (k.phase === 'face') { r.face += 0.05; if (w.choosing) r.box++ }
      if (k.facing) {
        if (Math.abs(e.x - x) > 16) r.jump++
        if (e.x - m.halfOf(id) * 0.6 > width && k.arrived && k.phase !== 'calm') r.off++
        const people = w.cast.members.filter((c) => !c.aboard)
        const front = Math.max(...people.map((c) => c.x))
        // Con la carga lanzada ya no queda nadie por delante, y el animal no llega a tocar a nadie.
        if (f.phase === 'rush' && f.t > 0.8) { r.late = Math.max(r.late, front - ex.teamFrontX); if (e.x - m.reachOf(id) * 0.5 < front) r.touch++ }
        if (f.phase === 'rush' && rush !== f.stopped + f.slips * 10) { rush = f.stopped + f.slips * 10; r.beats += 'r' }
        r.turret = Math.max(r.turret, ex.squad.turret)
        if (ex.squad.shots.some?.((s) => s.active)) r.shots++
        if (click && k.awaits && k.phase === 'stand') w.click(Math.round(e.x), 100)
      }
      x = e.x
      if (r.phases.includes('face') && k.phase === 'off') { r.out = 'fin'; r.hp = ex.squad.hp }
    })
    if (r.out === null) r.out = 'atascado en ' + k.phase
    until5(w, 6)
    r.after = w.totalFunds - (r.sum?.[0] ?? 0)
    r.faced = w.album.state.entries[id].faced
    r.peace = ex.state.stalk.peace
    return r
  }
  const cases = [['fern_valley', 300, 'triceratops'], ['frost_plateau', 1024, 'trex'], ['coral_lagoon', 560, 'mosasaurus'], ['fern_valley', 560, 'velociraptor'], ['ash_peaks', 1024, 'allosaurus'], ['coral_lagoon', 300, 'mosasaurus']]
  const runs = []
  cases.forEach(([b, width, id], i) => {
    const hunter = m.isHunter(id), from = hunter ? ['spot', 'ambush'][i % 2] : 'herd'
    runs.push(go(120 + i, b, width, id, from, 'stand', true, false), go(120 + i, b, width, id, from, 'stand', false, false), go(120 + i, b, width, id, hunter && !calm(id) ? 'spot' : from, 'flee', null, false))
  })
  runs.push(go(140, 'fern_valley', 1024, 'triceratops', 'herd', 'stand', false, true), go(141, 'ash_peaks', 560, 'allosaurus', 'herd', 'stand', true, false))
  const bad = (f) => runs.filter((r) => !f(r)).map((r) => `${r.b} ${r.width} ${r.id} ${r.from} ${r.plan}: ${r.out} ${r.phases?.join('>')} ${r.beats} salto ${r.jump} fuera ${r.off} toca ${r.touch} tarde ${r.late?.toFixed(0)} cara ${r.face?.toFixed(1)} fondos ${r.after?.toFixed(0)}`).join('; ')
  const every = (name, f) => check(name, runs.every(f), bad(f))
  every('todos los ataques acaban, en tierra y en el mar, a 300, 560 y 1024 px', (r) => r.out === 'fin')
  const path = (r) => r.phases.join('>')
  every('huir es huir: al vehículo y lejos, sin plantar cara', (r) => r.plan !== 'flee' || /face>charge>flee>rest>off$/.test(path(r)))
  every('plantar cara es aguantar: o se calma, o acaban yéndose', (r) => r.plan !== 'stand' || /face>stand>(calm|charge>flee>rest)>off$/.test(path(r)))
  const by = (i, n) => runs[i * 3 + n]
  check('con suerte se le para las veces que toca; sin ella se cuela dos y se van', cases.every(([, , id], i) => by(i, 0).beats.length === m.chargesOf(id) && /calm/.test(path(by(i, 0))) && by(i, 1).beats.length === K.lives && /charge/.test(path(by(i, 1)))), bad(() => false).slice(0, 900))
  const aided = runs.at(-2)
  check('sin suerte, pero con la bengala a tiempo en cada carga, se le para igual', /calm/.test(path(aided)) && aided.beats.length === m.chargesOf('triceratops'), `${path(aided)} ${aided.beats}`)
  every('el animal no da saltos ni se sale de la pantalla', (r) => r.jump === 0 && r.off === 0)
  every('con la carga lanzada están todos recogidos, y mientras corre no toca a nadie', (r) => r.late < 26 && r.touch === 0)
  every('despliegan la torreta para aguantar', (r) => r.plan !== 'stand' || r.turret > 0)
  every('si gana el animal no se saca nada y alguien sale herido; si no, siempre se gana algo', (r) => r.hp > 0 && (r.beats.length === K.lives && !/calm/.test(path(r)) ? r.after < 60 && r.w.risk.wounded === 1 : r.after > 0 && r.w.risk.wounded === 0))
  every('quien elige lo tiene a la vista unos segundos', (r) => r.box > 40 && r.face > 2)
  check('haberle aguantado la mirada queda en el Álbum; huir o perder, no', runs.every((r) => r.faced === (/calm/.test(path(r)) ? 1 : 0)), runs.map((r) => r.faced).join(''))
  check('ganar da mucho más que huir, y perder no compensa', cases.every((_, i) => by(i, 0).after > by(i, 2).after * 1.5 && by(i, 1).after <= by(i, 0).after * 0.6), cases.map((_, i) => [0, 1, 2].map((n) => by(i, n).after.toFixed(0)).join('/')).join(' '))
  check('de una manada, los demás huyen y el que carga es uno', runs.filter((r) => r.from === 'herd').every((r) => r.sudden === true && r.herd >= 1) && runs.filter((r) => r.from !== 'herd').every((r) => r.sudden === false))
  every('después de un ataque hay un respiro antes de otra sorpresa', (r) => r.peace >= 0 && r.peace <= Math.max(K.rest, m.HURT.peace))
  {
    // ---- quién decide
    const wait = (plan, edit, pick) => {
      const w = field5(150, 'ash_peaks'), ex = w.expedition, k = ex.stalk
      w.settings.onAttack = plan
      ex.orderStalk('allosaurus')
      until5(w, 600, () => k.phase === 'trail')
      k.lurk = 0
      until5(w, 200, () => k.phase === 'watch' && k.t > 1)
      edit?.(w)
      until5(w, 0.1)
      ex.discovered(ex.event)
      let t = 0, asked = 0
      until5(w, 30, () => k.phase !== 'face', () => { t += 0.05; if (w.choosing) { asked++; if (pick && t > 1) w.chooseAttack(pick) } })
      return { t, asked, phase: k.phase, odds: k.fight.odds, limit: k.limit, w }
    }
    const strong = (w) => { w.expedition.stalk.fight.size = function (...a) { m.Standoff.prototype.size.apply(this, a); this.chance = 0.85 } }
    const weak = (w) => { w.expedition.stalk.fight.size = function (...a) { m.Standoff.prototype.size.apply(this, a); this.chance = 0.35 } }
    const a = wait('auto', strong), b = wait('auto', weak), c = wait('stand', weak), d = wait('flee', strong)
    check('si nadie toca nada, el equipo decide según el riesgo', a.phase === 'stand' && b.phase === 'charge' && a.asked > 60 && a.t >= K.choose && a.t < K.choose + 1, `${a.t.toFixed(1)} s`)
    check('con una orden dejada de antemano se hace eso, y se decide antes', c.phase === 'stand' && d.phase === 'charge' && c.t < a.t && d.limit === K.brisk)
    const e = wait('auto', weak, 'stand'), f = wait('auto', strong, 'flee')
    check('y los dos botones mandan más que nadie', e.phase === 'stand' && f.phase === 'charge' && f.t < 1.5, `${e.t.toFixed(1)} ${f.t.toFixed(1)}`)
    const g = wait('auto', (w) => { strong(w); w.setMode('park') }), h = wait('auto', (w) => { strong(w); w.settings.peaceful = true })
    check('en el Parque o en modo tranquilo no se pregunta nada: lo resuelven solos', g.asked === 0 && h.asked === 0 && g.phase !== 'face' && g.t < a.t, `${g.asked} ${h.asked} ${g.t.toFixed(1)}`)
    check('fuera de un ataque no hay nada que elegir', !a.w.chooseAttack('flee') && !field5(151).chooseAttack('stand'))
  }
  {
    // ---- los guardados
    const w = field5(160)
    check('el sello del Cara a cara se guarda, y solo cuenta la primera vez', w.album.face('trex') && !w.album.face('trex') && reopen5(w).album.state.entries.trex.faced === 2)
    w.settings.onAttack = 'stand'
    w.expedition.state.stalk.peace = 1
    const v = reopen5(w)
    check('y el respiro también', v.expedition.state.stalk.peace === 1)
    check('una partida anterior se abre igual', (() => { const g = reopen5(w, (o) => { delete o.expedition.stalk.peace; for (const e of Object.values(o.album.entries)) delete e.faced }); return g.expedition.state.stalk.peace === 0 && g.album.state.entries.trex.faced === 0 })())
    check('un guardado manipulado no rompe nada', JUNK.every((j) => { const g = reopen5(w, (o) => { o.expedition.stalk.peace = j; o.album.entries.trex.faced = j; o.album.entries.gallimimus.faced = 9 }); const p = g?.expedition.state.stalk.peace; return g !== null && Number.isInteger(p) && p >= 0 && p <= Math.max(K.rest, m.HURT.peace) && Number.isInteger(g.album.state.entries.trex.faced) && g.album.state.entries.trex.faced >= 0 && g.album.state.entries.gallimimus.faced === 0 }))
    check('lo que se deja dicho para un ataque se lee con cuidado', m.ATTACK_PLANS.every(m.isAttackPlan) && JUNK.every((j) => !m.isAttackPlan(j)) && m.parseSettings({ onAttack: 'stand' }).onAttack === 'stand' && JUNK.every((j) => m.parseSettings({ onAttack: j }).onAttack === 'auto'))
  }
  {
    // ---- cada cuánto pasa, jugando sin tocar nada
    const w = field5(170)
    w.expedition.state.completed.fern_valley = 5
    let n = 0, on = false, safaris = 0, was = ''
    until5(w, 7200, () => false, () => {
      const ex = w.expedition, key = `${ex.level}/${ex.state.stage}/${ex.station}`
      if (key !== was) { was = key; if (ex.station === 'safari') safaris++ }
      if (ex.stalk.phase === 'face' && !on) n++
      on = ex.stalk.phase === 'face'
    })
    check('pasa de vez en cuando, nunca todo el rato', n >= 1 && n <= safaris / 5, `${n} en ${safaris} safaris`)
  }
  {
    // ---- las manadas mansas de la isla
    const s = new m.Scatter(4), Y = m.ISLAND.shy, homes = [200, 420, 700, 1500]
    let jump = 0, hit = 0, was = homes.map(() => 0)
    const tick = (from, to) => homes.map((h, i) => { const o = s.step(i, h, 1 / 30, from, to, from - 30, 0, 1024); if (Math.abs(o - was[i]) > 9) jump++; was[i] = o; return h + o })
    // Un segundo de aviso mientras suben, y luego una persecución que barre la pradera hacia la izquierda.
    for (let t = 0; t < 7; t += 1 / 30) { const front = 620 - Math.max(0, t - 2.2) * 176, at = tick(front, front + 180); if (t > 3 && at.some((x) => x > front - 10 && x < front + 170)) hit++ }
    const away = [...was]
    for (let t = 0; t < 60; t += 1 / 30) tick(1, 0)
    check('las manadas mansas se apartan de una carga, sin saltos, y después vuelven a su pradera', away[0] < -200 && away[2] > 200 && away[3] === 0 && hit === 0 && jump === 0 && was.every((o) => o === 0) && Math.max(...away.map(Math.abs)) <= Y.far, `${away.map((x) => x.toFixed(0)).join(' ')} · ${hit} ${jump}`)
  }
  check('suena: galope, bengala y dardo', ['gallop', 'flash', 'dart'].every((n) => m.SOUND_NAMES.includes(n)))
  check('la tensión, al máximo mientras dura y casi nada al calmarse', (() => { const k = new m.Stalk(); k.begin('trex', 'roar', null, 1); const d = (p) => { k.enter(p); return k.dread }; return d('face') === 1 && d('stand') === 1 && d('calm') < 0.4 })())
}

if (section('Los dinosaurios también ganan')) {
  const H = m.HURT, K = m.ATTACK, ids = m.SPECIALIST_IDS
  {
    // ---- las cuentas
    const fresh = () => new m.FieldRisk(m.newFieldRisk())
    const r = fresh(), stock = { trex: 9, triceratops: 1000 }
    r.gather(1000, 40, 30); r.sample('trex', 9); r.sample('triceratops', 50); r.sample('trex', -4)
    const got = {}
    const spill = (k, spare = { funds: 1e9, wood: 1e9, stone: 1e9 }) => r.spill(k, spare, (id) => stock[id], (id, n) => { got[id] = (got[id] ?? 0) + n; stock[id] -= n })
    const l = { ...spill(0.25) }
    check('se pierde esa parte de lo recogido en la salida, cosa por cosa', l.funds === 250 && l.wood === 10 && l.stone === 7 && l.dna === 3 + 13 && got.trex === 3 && got.triceratops === 13 && r.state.haul.funds === 750 && r.state.haul.dna.trex === 6, JSON.stringify(l))
    const poor = { ...spill(1, { funds: 12.9, wood: 0, stone: -5 }) }
    check('nunca más de lo que queda por perder, ni deja nada en negativo', poor.funds === 12 && poor.wood === 0 && poor.stone === 0 && stock.trex === 0 && stock.triceratops > 0 && Object.values(r.state.haul.dna).every((n) => n > 0), JSON.stringify(poor))
    r.secure()
    check('al terminar la salida ya no hay nada que perder', !r.loaded && r.samples === 0 && Object.values(spill(1)).every((n) => n === 0))
    {
      const q = fresh(), bag = { ...stock }, all = { funds: 1e9, wood: 1e9, stone: 1e9 }
      q.gather(1000, 100, 100)
      check('con las mochilas enteras no se pierde nada al volver', q.leaked === 0)
      q.spill(0.35, all, (id) => bag[id], () => {}); q.tear(0.35)
      q.gather(1000)
      const once = q.leaked * q.state.haul.funds
      check('una herida rompe las mochilas: se pierde la misma parte de lo que recogen después', Math.abs(once - 350) < 1e-6 && q.state.torn === 0.35 && q.state.haul.funds === 1650, once.toFixed(1))
      q.spill(0.1, all, (id) => bag[id], () => {}); q.tear(0.1); q.gather(2000)
      // Se pierde la misma parte se mire como se mire: 1000·0,65·0,9 + 1000·0,65·0,9 + 2000·0,585.
      const left = q.state.haul.funds * (1 - q.leaked)
      check('y varios golpes se suman sin contar nada dos veces', Math.abs(left - (585 + 585 + 1170)) < 1.5, left.toFixed(1))
      for (let i = 0; i < 20; i++) { q.spill(0.35, all, (id) => bag[id], () => {}); q.tear(0.35); q.gather(1000) }
      check('por muchos golpes que reciban, siempre vuelven con algo', q.state.torn === H.torn && q.leaked <= H.torn && q.leaked > 0.35)
      q.secure()
      check('en la base se cosen', q.state.torn === 0 && q.state.owed === 0 && q.leaked === 0)
    }
    const w = fresh()
    check('dos heridos a la vez como mucho, y nadie dos veces', w.wound('vet', 'trex') && !w.wound('vet', 'trex') && w.wound('tracker', 'trex') && !w.wound('ranger', 'trex') && w.wounded === H.max && w.fit.vet === H.fit && w.fit.ranger === 1)
    const well = []
    for (let s = 0; s < H.heal + 5; s++) { const id = w.mend(1); if (id) well.push(id) }
    check('se curan solos con el tiempo, y se avisa de cada uno', well.length === 2 && new Set(well).size === 2 && w.wounded === 0 && w.fit.vet === 1 && w.state.by.vet === null, well.join())
    w.wound('vet', 'trex')
    const full = w.cureCost('vet')
    for (let s = 0; s < H.heal * 0.7; s++) w.mend(1)
    check('la cura cuesta menos cuanto menos falta, y nunca es gratis', full === H.cure && w.cureCost('vet') < full / 2 && w.cureCost('vet') >= 1 && w.cure('vet') && !w.cure('vet') && w.fit.vet === 1)
    const odds = [0, 0.5, 1, 1.5, 2, 9].map(m.catchChance)
    check('huir también tiene su riesgo: menos cuanto mejor va el equipo, nunca nulo ni seguro', odds.every((p, i) => p >= K.catch.min && p <= K.catch.max && (i === 0 || p <= odds[i - 1])) && odds[0] > odds[5] + 0.1, odds.map((p) => p.toFixed(2)).join(' '))
    check('un guardado manipulado no rompe nada', JUNK.every((j) => [j, { hurt: j, by: j, haul: j, beaten: j, torn: j, owed: j }, { hurt: { tracker: j, vet: 1e9, ranger: 1e9, engineer: 1e9 }, by: { vet: j }, haul: { funds: j, wood: -4, stone: Infinity, dna: { trex: j, nadie: 4 } } }].every((raw) => { const s = m.parseFieldRisk(raw), hurt = ids.filter((id) => s.hurt[id] > 0); return ids.every((id) => Number.isFinite(s.hurt[id]) && s.hurt[id] >= 0 && s.hurt[id] <= H.heal && (s.by[id] === null || m.isSpeciesId(s.by[id]))) && hurt.length <= H.max && [s.haul.funds, s.haul.wood, s.haul.stone, s.beaten].every((n) => Number.isFinite(n) && n >= 0) && Object.keys(s.haul.dna).every(m.isSpeciesId) })))
  }
  {
    // ---- lo que se ve caer
    for (const wet of [false, true]) {
      const s = new m.Spill(rngOf(9))
      for (let i = 0; i < 40; i++) s.toss(['crate', 'coin', 'vial', 'wood'][i % 4], 400, 34, i % 3 ? -1 : 1, wet)
      let low = 0, wide = 0, settled = 0
      for (let i = 0; i < 40 * 30 && s.busy; i++) { s.step(1 / 30, 0, wet); for (const it of s.items) if (it.on) { low = Math.min(low, it.y); wide = Math.max(wide, Math.abs(it.x - 400)); if (it.y === 0 && it.vy === 0) settled++ } }
      check(`lo que cae se queda en el suelo${wet ? ' también bajo el agua' : ''}, cerca, y con el tiempo desaparece`, low === 0 && wide > 10 && wide < 160 && settled > 100 && !s.busy && s.items.length === 14, `${wide.toFixed(0)} px`)
    }
  }
  // ---- en la isla: gana el animal
  const face = (seed, biome, id, plan, { from = 'spot', luck = false, width = 1024, catches = null, hurt = [] } = {}) => {
    const w = field5(seed, biome)
    w.resize(width)
    for (const x of Object.values(w.team.state.members)) x.level = 30
    w.settings.onAttack = plan
    for (const h of hurt) w.risk.wound(h, id)
    const ex = w.expedition, k = ex.stalk, f = k.fight, size = f.size.bind(f)
    f.size = (...a) => { size(...a); f.rng = () => (luck ? 0.05 : 0.97) }
    const r = { w, k, ex, id, steps: [], blows: [], falls: 0, up: 0, near: Infinity, out: null, stage: 0 }
    const step = ex.stalkStep.bind(ex)
    ex.stalkStep = (what, ...a) => { r.steps.push(what); return step(what, ...a) }
    if (from === 'herd') {
      // Un safari en el que el que guía la manada se revuelve: los pilla a descubierto.
      const settle = ex.settleHerd.bind(ex), own = rngOf(seed)
      ex.state.completed[biome] = 3
      ex.rollStalk = () => { ex.fate = own; return false }
      ex.rollScene = () => false
      ex.settleHerd = () => { for (let i = 0; i < ex.queueLen; i++) { ex.queue[i] = id; ex.queueElite[i] = false } settle(); ex.wavesToEvent = 99 }
      ex.rollTemper = () => { ex.temper = true }
    } else if (!ex.orderStalk(id)) return { ...r, out: 'sin encargo' }
    let last = null, was = null
    until5(w, 900, () => r.out !== null, () => {
      if (k.phase !== last) {
        if (k.phase === 'way') { k.begin(id, 'roar', null, seed); k.earnest = true; k.lurk = from === 'ambush' ? 0.5 : 0 }
        if (k.phase === 'face') {
          // Lo que llevan encima en ese momento, en cifras redondas.
          w.risk.secure()
          w.risk.gather(10000, 100, 100); w.risk.sample(id, 100)
          w.funds = 50000; w.resources.wood = w.resources.stone = 500; w.incubator.state.dna[id] = 300
          r.stage = ex.state.stage; r.faced = true
        }
        if (k.phase === 'charge' && catches !== null) k.chases = catches
        last = k.phase
      }
      if (from === 'spot' && k.phase === 'watch' && k.t > 3) { k.alarm = 1; k.wind = 1; if (k.mood !== 'feed') k.moodT = 99 }
      const now = [w.funds, w.incubator.state.dna[id], w.resources.wood, w.risk.wounded]
      if (r.faced && was && now[1] < was[1]) { const d = w.cast.members.find((c) => c.down > 0); r.blows.push({ funds: was[0] - now[0], dna: was[1] - now[1], wood: was[2] - now[2], hurt: now[3] - was[3], who: d?.id ?? null, gap: Math.abs((d ? d.x : ex.vehicleRear) - w.quarryX), rammed: w.rammed < 0.2 }) }
      was = now
      if (w.cast.members.some((c) => c.move === 'fall')) r.falls++
      if (r.faced && k.phase === 'off') r.out = 'fin'
    })
    return r
  }
  const lose = [['frost_plateau', 'trex', 1024, 'spot'], ['coral_lagoon', 'mosasaurus', 560, 'ambush'], ['ash_peaks', 'allosaurus', 300, 'ambush'], ['ash_peaks', 'quetzalcoatlus', 1024, 'spot']].map(([b, id, width, from], i) => face(300 + i, b, id, 'stand', { from, width }))
  const tell = (l) => l.map((r) => `${r.id}: ${r.out} ${r.steps.join('>')} ${JSON.stringify(r.blows)} heridos ${r.w.risk.wounded} etapa ${r.stage}→${r.ex.state.stage}`).join('; ').slice(0, 1500)
  check('si se le cuela dos veces, gana él: primero derriba a alguien y después lo hiere', lose.every((r) => r.out === 'fin' && r.steps.filter((x) => x === 'hit').length === 2 && r.blows.length === 2 && r.blows[0].hurt === 0 && r.blows[1].hurt === 1 && r.blows[0].who !== null && r.blows[1].who !== null && r.falls > 40), tell(lose))
  const cut = (n, k) => Math.floor(n * k), first = cut(10000, H.loss.knock), second = cut(10000 - first, H.loss.wound)
  check('y cada golpe cuesta lo suyo: un 10 % y luego un 35 % de lo recogido', H.loss.knock === 0.1 && H.loss.wound === 0.35 && lose.every((r) => r.blows[0].funds === first && r.blows[0].dna === 10 && r.blows[0].wood === 10 && r.blows[1].funds === second && r.blows[1].dna === 32 && r.w.funds >= 50000 - first - second), tell(lose))
  check('el golpe cae sobre quien está en el suelo', lose.every((r) => r.blows.every((b) => b.gap < 14)), lose.map((r) => r.blows.map((b) => b.gap.toFixed(0)).join('/')).join(' '))
  check('ni estudio ni sello, y la etapa se repite', lose.every((r) => r.ex.state.stage === r.stage && r.w.album.state.entries[r.id].faced === 0 && r.w.risk.state.beaten === 1), tell(lose))
  check('después dejan al equipo un respiro', lose.every((r) => r.ex.state.stalk.peace >= K.rest && r.ex.state.stalk.peace <= Math.max(K.rest, H.peace)), lose.map((r) => r.ex.state.stalk.peace).join())
  {
    const far = face(305, 'coral_lagoon', 'elasmosaurus', 'stand', { from: 'herd' }), s = far.steps
    check('bajo el agua, si los pillan fuera, la jaula baja antes del ataque', s.includes('cage') && s.indexOf('cage') < s.indexOf('landed') && s.indexOf('landed') < s.indexOf('rush') && !lose[0].steps.includes('cage') && far.blows.length === 2, s.join('>'))
    check('y si ya estaban casi dentro, no baja otra', !lose[1].steps.includes('cage') && lose[1].out === 'fin', lose[1].steps.join('>'))
  }
  {
    const a = face(310, 'frost_plateau', 'trex', 'stand', { luck: true })
    check('si ganan ellos, nadie cae y no se pierde nada', a.out === 'fin' && a.blows.length === 0 && a.falls === 0 && a.w.risk.wounded === 0 && a.w.album.state.entries.trex.faced === 1, tell([a]))
    const b = face(311, 'frost_plateau', 'trex', 'flee', { catches: true }), c = face(311, 'frost_plateau', 'trex', 'flee', { catches: false })
    check('huyendo, si los alcanza, muerde la carga: un 15 %, y nadie sale herido', b.out === 'fin' && b.blows.length === 1 && b.blows[0].funds === 1500 && b.blows[0].dna === 15 && b.blows[0].rammed && b.w.risk.wounded === 0 && b.steps.filter((x) => x === 'snatch').length === 1, tell([b]))
    check('y si no los alcanza, se van con todo', c.out === 'fin' && c.blows.length === 0 && !c.steps.includes('snatch'), tell([c]))
    const d = face(312, 'frost_plateau', 'trex', 'stand', { hurt: ['tracker', 'vet'] })
    check('con dos de baja no hay más heridos, pero lo recogido se pierde igual', d.out === 'fin' && d.w.risk.wounded === H.max && d.blows.length === 2 && d.blows.every((x) => x.hurt === 0 && x.who !== 'tracker' && x.who !== 'vet') && d.blows[1].funds === second, tell([d]))
  }
  {
    // ---- después: rinde menos, cojea, se cura
    const w = lose[0].w, who = ids.find((id) => w.risk.isHurt(id)), atk = () => w.expedition.squad.stats.atk[who]
    const low = atk()
    let limp = 0, hop = 0
    until5(w, 40, () => false, () => { const c = w.cast.of(who); if (c.move === 'limp') limp++; else if (c.move === 'walk' || c.move === 'hike') hop++ })
    check('quien está herido cojea al andar', limp > 20 && hop === 0, `${who} ${limp} ${hop}`)
    const v = reopen5(w)
    check('las heridas y lo recogido se guardan', v.risk.isHurt(who) && Math.abs(v.risk.state.hurt[who] - w.risk.state.hurt[who]) < 1 && v.risk.state.by[who] === 'trex' && v.risk.fit[who] === H.fit && v.risk.state.beaten === 1 && Math.abs(v.risk.state.haul.funds - w.risk.state.haul.funds) < 1)
    check('una partida anterior se abre sin heridos', (() => { const g = reopen5(w, (o) => { delete o.fieldRisk }); return g.risk.wounded === 0 && !g.risk.loaded && g.funds > 0 })())
    check('y una manipulada, también', JUNK.every((j) => { const g = reopen5(w, (o) => { o.fieldRisk = j }); return g !== null && g.risk.wounded === 0 }))
    w.resources.rations = 0
    const no = !w.canTreat(who) && !w.treat(who)
    w.resources.rations = 100
    const cost = w.risk.cureCost(who), yes = w.treat(who)
    check('con raciones se cura en el acto y vuelve a rendir del todo', no && yes && !w.risk.isHurt(who) && w.resources.rations === 100 - cost && atk() > low * 1.4, `${cost} raciones, ${low.toFixed(1)} → ${atk().toFixed(1)}`)
    {
      // Con las mochilas rotas, el premio de la salida también llega mermado, y se avisa.
      const run = (torn) => {
        const u = field5(330), ex = u.expedition, seen = []
        ex.state.completed.fern_valley = 5
        const push = u.toasts.push.bind(u.toasts); u.toasts.push = (a, b, ...c) => { seen.push(a); return push(a, b, ...c) }
        const secure = u.risk.secure.bind(u.risk); let end = null, from = 0
        u.risk.secure = () => { end ??= { got: u.funds, haul: u.risk.state.haul.funds }; secure() }
        until5(u, 20, () => false)
        u.risk.secure(); end = null; from = u.funds
        if (torn) { u.risk.gather(1000); u.lose('wound') }
        let fell = 0; const toss = u.spill.toss.bind(u.spill); u.spill.toss = (...a) => { fell++; return toss(...a) }
        until5(u, 1500, () => end !== null)
        const full = u.totalFunds
        return { end, from, seen, fell, full, torn: u.risk.state.torn }
      }
      const sound = run(false), ripped = run(true), word = m.t('toast.torn')
      check('con las mochilas rotas la salida entera trae menos, premio incluido, y se avisa al volver', ripped.end !== null && ripped.seen.includes(word) && !sound.seen.includes(word) && ripped.torn === 0 && ripped.end.haul > 0, JSON.stringify([ripped.end, sound.end]))
      check('y por el camino se les va cayendo algo', ripped.fell >= 3 && sound.fell === 0, `${ripped.fell} ${sound.fell}`)
    }
    const p = lose[1].w
    p.settings = { ...p.settings, pomoPreset: 'custom', pomoFocus: 1, pomoBreak: 1 }
    p.startPomodoro(p.now, true)
    const hurt = p.risk.wounded
    until5(p, 90, () => p.risk.wounded === 0)
    check('terminar un Pomodoro cura a todos', hurt === 1 && p.risk.wounded === 0)
    const q = lose[2].w
    q.risk.gather(500)
    q.setBiome('fern_valley')
    check('al cambiar de isla, lo recogido queda a salvo', !q.risk.loaded && q.risk.wounded === 1)
  }
  {
    // ---- a la larga: ganan alguna vez, pero nadie se queda atascado
    const w = field5(320)
    w.expedition.state.completed.fern_valley = 5
    let blows = 0, down = 0, most = 0, poor = 0
    const step = w.expedition.stalkStep.bind(w.expedition)
    w.expedition.stalkStep = (what, ...a) => { if (what === 'hit' || what === 'snatch') blows++; return step(what, ...a) }
    const start = w.expedition.state.level.fern_valley + w.expedition.state.completed.fern_valley
    until5(w, 7200, () => false, () => { if (w.risk.wounded > 0) down++; most = Math.max(most, w.risk.wounded); if (w.funds < 0 || w.resources.wood < 0 || w.resources.stone < 0) poor++ })
    check('en dos horas pasa de vez en cuando, y se sigue avanzando', blows >= 1 && blows <= 40 && most <= H.max && poor === 0 && w.expedition.state.level.fern_valley + w.expedition.state.completed.fern_valley > start, `${blows} golpes, ${(down / 1440).toFixed(0)} % del tiempo con alguien herido, nivel ${w.expedition.state.level.fern_valley}`)
  }
  check('suena: mordisco, embestida a la jaula y carga que cae', ['chomp', 'ram', 'spill'].every((n) => m.SOUND_NAMES.includes(n)))
}

if (section('Lista 5 · 22. Escenas especiales de manada')) {
  const H = m.HERD_SCENE
  const kinds = m.HERD_KINDS
  const of = (id) => kinds.filter((k) => m.canStage(id, k))
  check('las 108 especies tienen al menos una escena propia', m.SPECIES_IDS.every((id) => of(id).length >= 1 && m.herdMask(id) === of(id).reduce((a, k) => a | m.herdBit(k), 0)))
  check('cada escena la hace quien puede: rasante solo los voladores, beber solo en tierra', m.SPECIES_IDS.every((id) => m.canStage(id, 'flyby') === (m.SPECIES[id].diet === 'flyer') && !(m.canStage(id, 'waterhole') && ['flyer', 'swimmer'].includes(m.SPECIES[id].diet))))
  // ---- la puesta en escena suelta: sin tirones
  let worst = 0, late = 0
  for (const k of kinds) {
    const c = new m.HerdScene()
    const id = m.SPECIES_IDS.find((q) => m.canStage(q, k))
    c.begin(k, id, id)
    c.reach = 30
    c.start()
    let last = [c.dx(0, 300), c.dx(1, 300), c.dy(0, 60, 30), c.dy(1, 60, 30)], shots = 0
    for (let i = 0; i < 1200 && c.on; i++) {
      if (c.step(1 / 30)) { shots++; c.shot = true }
      const now = [c.dx(0, 300), c.dx(1, 300), c.dy(0, 60, 30), c.dy(1, 60, 30)]
      now.forEach((v, j) => { worst = Math.max(worst, Math.abs(v - last[j])) })
      last = now
    }
    if (shots !== 1 || c.on) late++
  }
  check('nada salta: a 30 fotogramas por segundo nadie se mueve más de 9 px de uno a otro', worst < 9, worst.toFixed(1))
  check('cada escena acaba sola y pide una única foto', late === 0, late)
  // ---- en la isla, a tres anchos y en tierra, mar y aire
  const play = (seed, biome, width, kind, { click = false, hidden = false } = {}) => {
    const w = field5(seed, biome)
    w.resize(width)
    if (hidden) w.hidden = true
    const x = w.expedition, c = x.scene
    x.state.completed[biome] = 1
    const r = { w, on: false, act: 0, jump: 0, lost: 0, near: 0, frames: 0, stars: 0, kind: null, end: false, id: null, mixed: false, before: 0 }
    x.rollStalk = function () { this.fate = m.mulberry(seed * 77 + this.state.stage); return false }
    let force = true
    const roll = x.rollScene.bind(x)
    x.rollScene = function () {
      const lead = this.queue[0]
      if (!force || this.queueLen < 2) return false
      const pick = m.canStage(lead, kind) ? lead : m.SPECIES_IDS.find((q) => m.canStage(q, kind) && m.appearsIn(m.SPECIES[q], biome))
      if (!pick) return false
      this.queue[0] = pick
      w.album.state.entries[pick].scenes = m.herdMask(pick) & ~m.herdBit(kind)
      this.state.herdSince = H.atLeast
      const ok = roll()
      if (ok) { force = false; r.id = pick; r.before = w.album.state.entries[pick].scenes }
      return ok
    }
    let ax = null, bx = null
    until5(w, 900, () => r.end, () => {
      if (!c.on) { if (r.on) r.end = true; return }
      r.on = true
      r.kind = c.kind
      if (x.stalk.on || x.raid || x.feverPending) r.mixed = true
      if (c.phase === 'way') { ax = null; return }
      if (c.acting) {
        r.act++
        if (click && c.prime) w.click(Math.round(x.event.x), 100)
      }
      const a = x.event.x, b = x.waitingX(1)
      if (ax !== null && c.on && x.event.subdue < 0 && (Math.abs(a - ax) > 24 || Math.abs(b - bx) > 24)) r.jump++
      ax = a; bx = b
      if (c.acting && c.kind !== 'flyby') {
        r.frames++
        if (a < 20 || a > width - 4 || b > width + m.halfOf(c.mate) * 0.6) r.lost++
        if (w.cast.members.some((q) => !q.aboard && q.arrived && q.x > a + m.halfOf(c.lead) * 0.5 && q.x < b - 6)) r.near++
      }
    })
    if (r.id) r.stars = w.album.state.entries[r.id].stars
    return r
  }
  const runs = [
    ['fern_valley', 1024, 'courtship'], ['fern_valley', 300, 'courtship'], ['frost_plateau', 560, 'sentinel'], ['fern_valley', 300, 'sentinel'],
    ['tar_marsh', 1024, 'waterhole'], ['fern_valley', 300, 'waterhole'], ['primordial_canopy', 1024, 'flyby'], ['primordial_canopy', 300, 'flyby'], ['coral_lagoon', 560, 'courtship'],
  ].map(([b, width, k], i) => ({ b, width, k, ...play(30 + i, b, width, k, { click: i % 2 === 0 }) }))
  const bad = (f) => runs.filter((r) => !f(r)).map((r) => `${r.b} ${r.width} ${r.k} ${r.id}: ${JSON.stringify({ ...r, w: 0 })}`).join('; ')
  const every = (name, f) => check(name, runs.every(f), bad(f))
  every('las cuatro escenas se representan y terminan, en tierra, mar y aire, a 300, 560 y 1024 px', (r) => r.end && r.kind === r.k && r.act > 20)
  every('ninguno de los dos da un salto', (r) => r.jump === 0)
  every('mientras dura se ve a los dos', (r) => r.lost === 0)
  every('nadie se mete entre ellos', (r) => r.near <= r.frames * 0.12)
  every('siempre deja foto de tres estrellas y su sello en el Álbum', (r) => r.stars === 3 && (r.w.album.state.entries[r.id].scenes & m.herdBit(r.k)) !== 0)
  every('nunca coincide con un acecho, una incursión ni una estampida', (r) => !r.mixed)
  const slow = play(61, 'fern_valley', 1024, 'courtship', { hidden: true })
  check('con la ventana oculta también termina', slow.end && slow.stars === 3)
  { // Sin una expedición a la espalda no salen; y con ella, de vez en cuando.
    const w = field5(71)
    let n = 0
    until5(w, 500, () => w.expedition.state.completed['fern_valley'] > 0, () => { if (w.expedition.scene.on) n++ })
    check('en la primera expedición no sale ninguna', n === 0, n)
  }
  // ---- sellos y guardado
  const w = field5(72), a = w.album
  check('un sello por escena, y repetir no cuenta', a.scene('triceratops', 'courtship') && !a.scene('triceratops', 'courtship') && a.scene('triceratops', 'waterhole') && a.sceneCount === 2)
  w.expedition.state.herdSince = m.HERD_SCENE.atLeast - 1
  const v = reopen5(w)
  check('sellos y espera sobreviven al cerrar', v.album.sceneCount === 2 && v.expedition.state.herdSince === m.HERD_SCENE.atLeast - 1)
  check('una partida anterior se abre sin escenas', reopen5(w, (o) => { delete o.expedition.herdSince; for (const e of Object.values(o.album.entries)) delete e.scenes })?.album.sceneCount === 0)
  check('un guardado manipulado no inventa escenas imposibles', JUNK.every((j) => { const g = reopen5(w, (o) => { o.expedition.herdSince = j; o.album.entries.triceratops.scenes = 255; o.album.entries.trex.scenes = j }); return g !== null && g.album.state.entries.triceratops.scenes === m.herdMask('triceratops') && g.expedition.state.herdSince <= H.atLeast && (g.album.state.entries.trex.scenes & ~m.herdMask('trex')) === 0 }))
}

if (section('Lista 5 · 23. Rescates dobles: madre y cría')) {
  const R = m.RESCUE_PAIR
  check('un 15 % de los rescates, el doble de ADN y un empujón a la incubadora', R.chance === 0.15 && R.dna === 2 && R.incubator > 0 && R.first < 1 && R.work < R.dna)
  // ---- dónde se pone la cría, para las 108 especies y todos los anchos
  const spots = [300, 560, 1024, 2560].flatMap((width) => m.SPECIES_IDS.map((id) => {
    const team = width < 400 ? 170 : width < 700 ? 240 : 392
    const stop = team + m.STOP_GAP[m.SPECIES[id].size] * 1.1
    // (En la ventana de esquina se ven 300 px, aunque el mundo cuente con 320.)
    const dx = m.cubGap(id, stop, Math.max(320, width))
    return { id, width, x: stop + dx, dx, team, half: m.cubHalf(id) }
  }))
  check('la cría se ve entera en cualquier ventana, y nunca encima del equipo', spots.every((s) => s.x + s.half <= s.width && s.x - s.half > s.team - 12), spots.filter((s) => s.x + s.half > s.width || s.x - s.half <= s.team - 12).slice(0, 4).map((s) => `${s.id} ${s.width}: ${Math.round(s.x)}`).join(', '))
  check('con sitio de sobra queda detrás de la madre, sin tocarla', spots.filter((s) => s.width >= 1024).every((s) => s.dx >= m.halfOf(s.id) + s.half))
  // ---- la pequeña, suelta: primero ella, y corre con su madre sin saltos
  {
    const p = new m.RescuePair()
    p.begin('triceratops', 500, 1024)
    const far = p.dx
    let left = 1, freedAt = -1, jump = 0, n = 0, last = p.dx
    for (let i = 0; i < 600; i++) {
      left = Math.max(0, left - 0.004)
      if (p.step(0.05, left)) { n++; freedAt = left }
      jump = Math.max(jump, Math.abs(p.dx - last))
      last = p.dx
    }
    check('la cría queda libre una sola vez, y antes que la madre', n === 1 && Math.abs(freedAt - (1 - R.first)) < 0.01, freedAt)
    check('corre hasta su costado sin saltos y allí se queda', p.dx < far && Math.abs(p.dx - m.halfOf('triceratops') * R.beside) < 0.01 && jump < 3, jump)
  }
  // ---- cuántas salen y dónde
  {
    const x = field5(80).expedition
    let pairs = 0, wrong = 0, hidden = 0
    for (let i = 0; i < 20000; i++) {
      const affix = ['chameleon']
      if (x.rollPair(5, affix)) { pairs++; if (affix[0] !== 'none') hidden++ }
      if (i < 3000) for (const st of [1, 2, 3, 4, 6]) if (m.stationOfStage(st) !== 'rescue' && x.rollPair(st, affix)) wrong++
    }
    check('salen en el 15 % de los rescates y en ninguna otra estación', Math.abs(pairs / 20000 - R.chance) < 0.01 && wrong === 0, `${pairs / 200} %`)
    check('una madre nunca está camuflada', hidden === 0)
    x.mods.target = 'triceratops'
    let t = 0
    for (let i = 0; i < 400; i++) if (x.rollPair(5, ['none'])) t++
    check('a la especie objetivo de un reto se la busca a solas', t === 0)
  }
  // ---- en la isla: tierra, mar y aire, a tres anchos
  const play = (seed, biome, width, { pair = true, egg = false, click = false, hidden = false } = {}) => {
    const w = field5(seed, biome)
    w.resize(width)
    if (hidden) w.hidden = true
    // (Un equipo a la altura de la isla: aquí se prueba el rescate, no si llega con vida.)
    for (const id of m.SPECIALIST_IDS) w.team.member(id).level = biome === 'twilight_deep' || biome === 'primordial_canopy' ? 45 : 12
    const x = w.expedition, r = { w, id: null, seen: false, freed: 0, safe: 0, met: 0, calf: 0, jump: 0, lost: 0, helped: false, time: 0, dna: 0, boost: 0, soothed: 0, left: null, gone: false, end: false, before: 0 }
    x.rollPair = (st) => pair && m.stationOfStage(st) === 'rescue'
    x.state.stage = 4
    if (egg) { const id = m.SPECIES_IDS.find((q) => m.appearsIn(m.SPECIES[q], biome)); w.incubator.addDna(id, m.SPECIES[id].dnaForEgg * 3); w.incubator.prepare(id) }
    const add = w.incubator.addDna.bind(w.incubator)
    let on = false
    w.incubator.addDna = (id, n) => { if (on) r.dna += n; return add(id, n) }
    const boost = w.incubator.boost.bind(w.incubator)
    w.incubator.boost = (f) => { if (on) r.boost += f; return boost(f) }
    const out = x.update.bind(x)
    x.update = (...a) => { const o = out(...a); for (const e of o) if (e.type === 'pair') r[e.what === 'met' ? 'met' : e.what]++; return o }
    let lx = null
    until5(w, 1500, () => r.end, () => {
      const e = x.event, p = x.pair, here = x.station === 'rescue' && x.hasEvent
      if (here && !on) { on = true; r.id = e.species; r.max = e.maxHp; r.before = w.album.state.entries[e.species].family }
      if (!on) return
      if (!here) { r.end = true; r.left = x.gone.find((g) => g.active && g.species === r.id) ?? null; return }
      if (x.calf.state !== 'none') r.calf++
      if (!e.active) return
      if (e.subdue < 0) r.time += 0.05
      if (!p.on) return
      r.seen = true
      if (click && !p.freed && r.soothed === 0) { const hp = e.hp; w.click(Math.round(x.cubX), 100); if (p.soothed) r.soothed = (hp - e.hp) / e.maxHp }
      if (lx !== null && Math.abs(x.cubX - lx) > 6) r.jump++
      lx = x.cubX
      if (x.cubX > width || x.cubX < 0) r.lost++
      if (!p.freed && w.cast.members.some((q) => q.spot === x.serial + 0.5 && !q.aboard)) r.helped = true
    })
    return r
  }
  const runs = [['fern_valley', 1024], ['fern_valley', 560], ['frost_plateau', 300], ['coral_lagoon', 1024], ['coral_lagoon', 300], ['primordial_canopy', 1024], ['twilight_deep', 560]]
    .map(([b, width], i) => ({ b, width, ...play(90 + i, b, width) }))
  const bad = (f) => runs.filter((r) => !f(r)).map((r) => `${r.b} ${r.width} ${r.id}: ${JSON.stringify({ ...r, w: 0, left: r.left !== null })}`).join('; ')
  const every = (name, f) => check(name, runs.every(f), bad(f))
  every('se avisa una vez, la cría queda libre y las dos acaban a salvo, en tierra, mar y aire', (r) => r.end && r.seen && r.met === 1 && r.freed === 1 && r.safe === 1)
  every('la cría no da saltos ni se sale de la vista', (r) => r.jump === 0 && r.lost === 0)
  every('alguien del equipo va a por la cría', (r) => r.helped)
  every('no aparece a la vez una cría perdida', (r) => r.calf === 0)
  every('madre y cría se marchan juntas', (r) => r.left !== null && r.left.young === 1)
  every('queda su sello en el Álbum', (r) => r.w.album.state.entries[r.id].family === r.before + 1)
  // ---- lo que vale, con la misma semilla con cría y sin ella
  {
    const one = play(120, 'fern_valley', 1024, { pair: false }), two = play(120, 'fern_valley', 1024)
    check('con una sola no hay sello ni se marcha con cría', one.safe === 0 && one.w.album.state.entries[one.id].family === 0 && (one.left?.young ?? 0) === 0)
    check('poner a salvo a las dos cuesta más trabajo', Math.abs(two.max / one.max - R.work) < 0.02 || one.id !== two.id, `${one.max} ${two.max}`)
    const egg = play(121, 'fern_valley', 1024, { egg: true })
    check('con un huevo en la incubadora, avanza; sin él, ADN para el suyo', Math.abs(egg.boost - R.incubator) < 1e-9 && two.boost === 0 && two.dna > one.dna, `${egg.boost} ${two.dna} ${one.dna}`)
    const mult = (on) => { const w = field5(122), x = w.expedition; x.pair.on = on; const e = x.event; Object.assign(e, { species: 'triceratops', station: 'rescue', elite: true, boss: false, site: false, active: true, hp: 0, maxHp: 10 }); x.hasEvent = true; x.out.length = 0; x.subdue(e, 40, 1); const d = x.out.find((o) => o.type === 'defeated'); return d ? d.dna : -1 }
    const a = mult(false), b = mult(true)
    check('el doble de ADN', a > 0 && Math.abs(b / a - 2) < 0.12, `${a} ${b}`)
    const soft = play(123, 'fern_valley', 1024, { click: true })
    check('un clic en la cría la calma una vez y adelanta el rescate', Math.abs(soft.soothed - R.soothe) < 0.01 && soft.safe === 1, soft.soothed)
    const blind = play(124, 'fern_valley', 1024, { hidden: true })
    check('con la ventana oculta también se completa', blind.end && blind.safe === 1)
  }
  // ---- guardado
  {
    const w = field5(125)
    w.album.reunite('triceratops')
    check('el sello sobrevive al cerrar, y una partida anterior se abre sin él', reopen5(w).album.state.entries.triceratops.family === 1 && reopen5(w, (o) => { for (const e of Object.values(o.album.entries)) delete e.family })?.album.state.entries.triceratops.family === 0)
    check('un guardado manipulado no rompe nada', JUNK.every((j) => { const g = reopen5(w, (o) => { o.album.entries.triceratops.family = j }); return g !== null && Number.isInteger(g.album.state.entries.triceratops.family) }))
  }
  // ---- el equipo trabaja donde hay trabajo, también después de visitar un sitio de la isla
  {
    const w = field5(126), x = w.expedition
    x.rollStalk = () => false
    let visits = 0, was = false, work = 0, at = 0, odd = 0, far = 0
    until5(w, 2400, () => false, () => {
      const on = x.trip.on
      if (was && !on) visits++
      was = on
      if (w.now % 500 === 0) {
        if (!x.trip.on && x.trip.there) odd++
        if (w.cast.members.some((q) => q.toX > w.width + 1500)) far++
        if (visits > 0 && x.hasEvent && x.event.active && x.event.subdue < 0 && (x.station === 'excavation' || x.station === 'rescue')) {
          work++
          at += w.cast.members.filter((q) => q.spot >= 0).length
        }
      }
      if (visits === 0 && !on && x.canOrder && w.now % 20000 === 0) w.orderWonder()
    })
    check('tras visitar un sitio, el equipo vuelve al trabajo: siempre hay gente en la excavación o con el animal', visits > 0 && work > 100 && at / work > 1 && odd === 0, `${visits} visitas · ${(at / work).toFixed(2)} personas · ${odd}`)
    check('nadie echa a andar hacia fuera de la escena', far === 0, far)
  }
}

if (section('Lista 5 · 24 y 25. Contención según el fugado y protocolos')) {
  const CR = m.CONTAINMENT_RIG
  const D = m.SPECIES
  const by = Object.fromEntries(m.RIG_KINDS.map((k) => [k, m.SPECIES_IDS.filter((id) => m.rigOf(id) === k)]))
  check('voladores → red, nadadores → boya', by.net.every((id) => D[id].diet === 'flyer') && by.buoy.every((id) => D[id].diet === 'swimmer') && by.net.length === m.SPECIES_IDS.filter((id) => D[id].diet === 'flyer').length && by.buoy.length === m.SPECIES_IDS.filter((id) => D[id].diet === 'swimmer').length)
  check('grandes terópodos → barrera; los demás → cebo', by.barrier.includes('trex') && by.barrier.every((id) => D[id].diet === 'carnivore' && ['large', 'huge'].includes(D[id].size) && m.vocalFamily(id) === 'theropod') && by.lure.includes('velociraptor') && by.lure.includes('triceratops'))
  check('las 108 especies tienen la suya y ninguna herramienta sobra', m.RIG_KINDS.every((k) => by[k].length >= 8) && m.RIG_KINDS.reduce((n, k) => n + by[k].length, 0) === m.SPECIES_IDS.length, m.RIG_KINDS.map((k) => `${k} ${by[k].length}`).join(', '))

  const w = park5(m.SPECIES_IDS, 24, 1)
  w.resize(1280)
  w.park.state.level = 6
  w.refreshSquad?.()
  const p = { ...w.emergencyContext(), blocked: false }
  const Sys = w.emergency.constructor
  /** Una fuga entera; `each(s)` en cada paso. */
  const run = (id, seed, protocol, each = () => {}) => {
    const s = new Sys(rngOf(seed))
    s.state.protocol = protocol
    s.begin(w.park, id, false, p)
    const got = { rig: 0, kinds: new Set(), bounce: 0, won: null, seconds: 0 }
    for (let i = 0; i < 3000 && got.won === null; i++) {
      for (const o of s.update(0.05, w.park, p)) {
        if (o.type === 'rig') { got.rig++; got.kinds.add(o.kind) }
        if (o.type === 'bounce') got.bounce++
        if (o.type === 'resolved') { got.won = o.won; got.seconds = o.seconds }
      }
      each(s, got)
    }
    s.cancel(w.park)
    return got
  }
  let idle = true
  let struck = 0
  let mid = 0
  let last = false
  const all = m.SPECIES_IDS.map((id, i) => [id, run(id, 40 + i, 'gentle', (s, got) => {
    if (s.phase !== 'fight' && s.rig.on) idle = false
    if (s.rig.holds && s.phase === 'fight' && s.foe.struckT < 0.04 && s.rig.t > 0.1) struck++
    // Al salir, el animal no está ni a medio golpe ni a punto de darlo.
    if (s.rig.on && !last && s.rig.kind !== 'barrier' && s.foe.struckT < CR.settle - 0.06) mid++
    last = s.rig.on
  })])
  check('en cada fuga sale su herramienta, y solo la suya', all.filter(([id]) => m.rigOf(id) !== 'barrier').every(([id, r]) => r.rig >= 1 && r.kinds.size === 1 && r.kinds.has(m.rigOf(id))), all.filter(([id, r]) => r.rig < 1 && m.rigOf(id) !== 'barrier').map(([id]) => id).slice(0, 5).join(', '))
  const wall = all.filter(([id]) => m.rigOf(id) === 'barrier')
  check('la barrera solo se alza ante una embestida', wall.every(([, r]) => r.rig >= r.bounce && r.kinds.size <= 1) && wall.filter(([, r]) => r.bounce > 0).length > wall.length / 2, `${wall.filter(([, r]) => r.bounce > 0).length} de ${wall.length}`)
  check('el equipo gana las 108 con el protocolo más lento', all.every(([, r]) => r.won === true), all.filter(([, r]) => !r.won).map(([id]) => id).join(', '))
  check('fuera de la contención no queda nada desplegado', idle)
  check('enredado o comiendo no ataca, y la herramienta espera a que termine su golpe', struck === 0 && mid === 0, `${struck} golpes, ${mid} a destiempo`)

  // Lo que hace cada una, medido por separado.
  const ready = (id) => {
    const s = new Sys(rngOf(7))
    s.state.protocol = 'gentle'
    s.begin(w.park, id, false, p)
    for (let i = 0; i < 400 && s.phase !== 'fight'; i++) s.update(0.05, w.park, p)
    return s
  }
  const ram = (id, up) => {
    const s = ready(id)
    s.volley = () => {}
    s.squad.armor = 0
    s.foe.attackT = 99
    s.foe.move = 'ram'
    s.foe.charge = 0.04
    if (!up) s.deploy = () => {}
    const hp = s.squad.hp + s.squad.shield
    const out = [...s.update(0.05, w.park, p)].map((o) => o.type)
    return { hurt: hp - s.squad.hp - s.squad.shield, stun: s.foe.status.stun, out }
  }
  const [with_, without] = [ram('trex', true), ram('trex', false)]
  check('la barrera para casi toda la embestida y lo deja aturdido', with_.hurt > 0 && Math.abs(with_.hurt / without.hurt - CR.barrierThrough) < 0.02 && with_.stun >= CR.bounceStun - 0.1 && with_.out.includes('bounce') && !without.out.includes('bounce'), `${with_.hurt.toFixed(1)} de ${without.hurt.toFixed(1)}`)
  const rig = new m.ContainmentRig()
  const up = (id) => { rig.reset(id); for (let i = 0; i < 200 && !rig.on; i++) rig.step(0.05, true, false); return rig }
  check('la red cede, la boya frena y el cebo entretiene', up('pteranodon').yields === CR.netYield && rig.holds && up('mosasaurus').pace === CR.buoyPace && !rig.holds && up('triceratops').holds && rig.yields === 1 && rig.pace === 1 && rig.through === 1)
  const calm = ready('triceratops')
  calm.squad.hp *= 0.5
  const hp0 = calm.squad.hp
  calm.volley = () => {}
  calm.foe.attackT = 9
  calm.foe.chargeCd = 99
  let ate = false
  for (let i = 0; i < 90 && !ate; i++) { calm.update(0.05, w.park, p); ate = calm.rig.on }
  check('con el cebo se para a comer y el equipo recupera el aliento', ate && calm.foe.pose === 'eat' && calm.squad.hp > hp0, `${hp0.toFixed(0)} → ${calm.squad.hp.toFixed(0)}`)

  // Protocolos.
  const time = (k) => m.SPECIES_IDS.reduce((n, id, i) => n + (k === 'gentle' ? all[i][1] : run(id, 40 + i, k)).seconds, 0) / m.SPECIES_IDS.length
  const [fast, slow] = [time('swift'), time('gentle')]
  check('Contención Veloz acaba bastante antes', fast < slow * 0.92 && fast > slow * 0.7, `${fast.toFixed(1)} s frente a ${slow.toFixed(1)} s`)
  const pay = (protocol, drill = false, won = true) => {
    const g = park5(['triceratops', 'trex'], 25, 2)
    g.setProtocol(protocol)
    const e = g.park.enclosure('trex')
    e.welfare = 40
    e.reinforced = 0
    const dna = g.incubator.state.dna?.trex ?? 0
    g.settleEmergency({ type: 'resolved', species: 'trex', won, manual: false, drill, seconds: 20 }, 400, false)
    return { welfare: e.welfare - 40, dna: (g.incubator.state.dna?.trex ?? 0) - dna }
  }
  const [a, b, c] = [pay('swift'), pay('gentle'), pay('study')]
  const base = m.CONTAINMENT_EMERGENCY.manual.dna[m.RARITIES.indexOf(D.trex.rarity)]
  check('Mínimo Estrés: +25 de bienestar además del refuerzo', a.welfare === 15 && b.welfare === 40 && c.welfare === 15, [a, b, c].map((x) => x.welfare).join(' · '))
  check('Estudio de Adrenalina: siempre hay ADN, un 40 % más', a.dna === 0 && b.dna === 0 && c.dna === Math.round(base * 1.4) && c.dna > base, `${c.dna} (base ${base})`)
  check('un simulacro no da ni bienestar ni ADN', pay('gentle', true).welfare === 0 && pay('study', true).dna === 0)
  check('el protocolo se guarda', reopen5((() => { const g = park5(['trex'], 26); g.setProtocol('study'); return g })()).emergency.state.protocol === 'study')
  check('partidas de antes y valores rotos: Contención Veloz', JUNK.every((v) => reopen5(park5(['trex'], 26), (o) => { o.containment.protocol = v }).emergency.state.protocol === 'swift') && reopen5(park5(['trex'], 26), (o) => { delete o.containment.protocol }).emergency.state.protocol === 'swift')
}

if (section('Lista 5 · 26. Bocetos a tinta de los parajes')) {
  const kinds = [...new Set(m.PLAYABLE_BIOMES.flatMap((b) => m.LANDMARKS[b]))]
  check('hay una lámina por cada paraje del archipiélago y ninguna de más', m.SKETCH_KINDS.length === kinds.length && kinds.every((k) => m.SKETCH_KINDS.includes(k)) && m.SKETCH_PLATES.length === kinds.length, `${m.SKETCH_KINDS.length} láminas`)
  check('en todas las islas hay bocetos que dan fondos y bocetos que dan ADN', m.PLAYABLE_BIOMES.every((b) => ['funds', 'dna'].every((g) => m.LANDMARKS[b].some((k) => m.SKETCH_GIFT[k] === g))))

  const w = field5(26, 'fern_valley')
  const ex = w.expedition
  const a = w.atlas
  until5(w, 2, () => w.trail.spots.length > 0)
  const spot = (bit) => w.trail.spots.find((s) => s.bit === bit)
  const study = (bit) => { const s = spot(bit); s.studied = false; w.events.drain?.(); w.studyLandmark(s) }
  w.applyWeatherFx()
  const fx0 = { ...w.fx }
  study(0)
  const kind = m.LANDMARKS.fern_valley[0]
  check('estudiar un paraje lo deja dibujado, solo en su isla', a.sketchedIn(kind, 'fern_valley') && a.hasPlate(kind) && a.plates() === 1 && !m.PLAYABLE_BIOMES.some((b) => b !== 'fern_valley' && a.sketches(b) > 0))
  check('y su isla rinde un 2 % más desde ese momento', m.ATLAS.sketchGift === 0.02 && Math.abs(w.fx.funds - fx0.funds - 0.02) < 1e-9 && w.fx.dna === fx0.dna, `${fx0.funds.toFixed(3)} → ${w.fx.funds.toFixed(3)}`)
  study(0)
  check('estudiarlo otra vez no suma más', Math.abs(w.fx.funds - fx0.funds - 0.02) < 1e-9 && a.sketches('fern_valley') === 1)
  for (let i = 1; i < 6; i++) study(i)
  const gifts = (b, g) => m.LANDMARKS[b].filter((k) => m.SKETCH_GIFT[k] === g).length * 0.02
  check('la isla entera: un 12 % repartido entre fondos y ADN', a.sketches('fern_valley') === 6 && Math.abs(a.sketchBonus('fern_valley', 'funds') + a.sketchBonus('fern_valley', 'dna') - 0.12) < 1e-9 && Math.abs(w.fx.dna - fx0.dna - gifts('fern_valley', 'dna')) < 1e-9)
  const wonder = w.trail.spots.find((s) => s.bit < 0)
  wonder.studied = false
  w.studyLandmark(wonder)
  check('la maravilla no gasta lámina: ya tiene su postal', a.plates() === 6 && a.sketches('fern_valley') === 6)

  // Sin tocar nada: solo cuando la isla está cartografiada del todo.
  const idle = field5(27, 'fern_valley')
  until5(idle, 2, () => idle.trail.spots.length > 0)
  const q = idle.trail.spots.find((s) => s.bit === 1)
  idle.meetLandmark(q)
  idle.meetLandmark(q)
  const early = idle.atlas.sketches('fern_valley')
  idle.atlas.state.explored.fern_valley = m.ATLAS.sectorMeters.at(-1)
  idle.meetLandmark(q)
  check('con la isla cartografiada, el equipo dibuja solo los que falten al pasar', early === 0 && idle.atlas.sketchedIn(m.LANDMARKS.fern_valley[1], 'fern_valley'))

  const back = m.parseAtlas(JSON.parse(JSON.stringify(a.state)))
  check('los bocetos se guardan', back.sketches.fern_valley === 63)
  const old = JSON.parse(JSON.stringify(a.state))
  delete old.sketches
  check('una partida anterior empieza con el cuaderno en blanco y conserva sus parajes', Object.values(m.parseAtlas(old).sketches).every((v) => v === 0) && m.parseAtlas(old).landmarks.fern_valley === a.state.landmarks.fern_valley)
  check('un guardado estropeado no rompe nada', JUNK.every((j) => { const s = m.parseAtlas({ sketches: j }); return Object.values(s.sketches).every((v) => Number.isInteger(v) && v >= 0 && v < 64) }) && JUNK.every((j) => m.parseAtlas({ sketches: { fern_valley: j } }).sketches.fern_valley < 64))
  a.resetForPrestige()
  check('una Nueva Reserva conserva el cuaderno', a.sketches('fern_valley') === 6)
  check('los bits son los del Atlas: no se puede dibujar lo que no existe', !a.sketch('amber_canyon', 6) && !a.sketch('amber_canyon', -1) && a.sketches('amber_canyon') === 0)
}

if (section('Lista 5 · 27. Guardia nocturna de campo')) {
  const night = Object.keys(m.NOCTURNAL)
  const perIsle = m.PLAYABLE_BIOMES.map((b) => night.filter((id) => m.appearsIn(m.SPECIES[id], b)).length)
  check('en todas las islas hay fauna que anda de noche, y también otra que no', night.every((id) => m.SPECIES[id]) && perIsle.every((n, i) => n >= 2 && n < m.ALL_SPECIES.filter((s) => m.appearsIn(s, m.PLAYABLE_BIOMES[i])).length), perIsle.join(' '))
  check('cada una dice por qué se cree', night.every((id) => m.NIGHT_REASONS.includes(m.NOCTURNAL[id])) && m.NIGHT_REASONS.every((r) => night.some((id) => m.NOCTURNAL[id] === r)))

  const w = field5(27, 'fern_valley')
  const ex = w.expedition
  check('de serie se sale con la hora del reloj', !ex.state.nightWatch && w.fieldPhase === 'day' && w.scenePhase === 'day')
  const weights = () => m.ALL_SPECIES.filter((s) => ex.here(s)).map((s) => [s.id, ex.weightOf(s.id)])
  const before = weights()
  w.setNightWatch(true)
  const after = new Map(weights())
  check('de guardia es de noche en el campo a cualquier hora; el Parque sigue con el reloj', w.fieldPhase === 'night' && w.scenePhase === 'night' && w.dayNight.phase === 'day' && (w.setMode('park'), w.scenePhase === 'day' && w.fieldPhase === 'night'))
  w.setMode('expedition')
  check('la fauna nocturna pesa un 20 % más al aparecer y la demás, lo mismo', m.NIGHT_WATCH.fauna === 0.2 && before.every(([id, k]) => Math.abs(after.get(id) / k - (m.NOCTURNAL[id] ? 1.2 : 1)) < 1e-9))
  const tally = (on, hatching) => {
    const g = field5(28)
    g.expedition.state.nightWatch = on
    const n = { normal: 0 }
    // Un barrido parejo de la tirada, en vez de azar: la proporción sale exacta.
    const N = 400
    for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) { let k = 0; g.rng = () => ((k++ === 0 ? i : j) + 0.5) / N; const id = g.rollMorph('triceratops', false, hatching); n[id] = (n[id] ?? 0) + 1 }
    return n
  }
  const [day, dark, egg0, egg1] = [tally(false, false), tally(true, false), tally(false, true), tally(true, true)]
  const ratio = (id) => dark[id] / day[id]
  check('el Plumaje Luminoso sale un 20 % más en el campo; los demás morfos, igual', Math.abs(ratio('feathered') - 1.2) < 0.06 && ['albino', 'melanistic', 'amber_gold'].every((id) => Math.abs(ratio(id) - 1) < 0.06), Object.keys(day).map((id) => `${id} ${ratio(id).toFixed(3)}`).join(' · '))
  check('los huevos no cambian', JSON.stringify(egg0) === JSON.stringify(egg1))

  run5(w, 60)
  check('de noche hay más sitio donde esconderse, y no hay eclipses', w.eclipseChance === 0 && (w.stepStalk(0), !ex.wild && !ex.stalk.on || ex.concealment >= m.STALK.cover.night))
  const sea = field5(29, 'coral_lagoon')
  sea.expedition.state.completed.coral_lagoon = m.ABYSS.minRuns
  run5(sea, 3)
  const shut = sea.abyss
  sea.setNightWatch(true)
  run5(sea, 3)
  check('quien solo juega de día también puede ver la Fosa Abisal', !shut && sea.abyss)

  const v = reopen5(w)
  check('la guardia se guarda', v.expedition.state.nightWatch === true && v.fieldPhase === 'night')
  check('un guardado sin ella, o estropeado, sale con la hora del reloj', JUNK.filter((j) => j !== true).every((j) => !reopen5(w, (o) => { o.expedition.nightWatch = j }).expedition.state.nightWatch) && !reopen5(w, (o) => { delete o.expedition.nightWatch }).expedition.state.nightWatch)
  Object.defineProperty(w, 'canPrestige', { get: () => true })
  check('una Nueva Reserva la conserva', w.newReserve() && w.expedition.state.nightWatch)
  w.setNightWatch(false)
  check('y se quita igual de fácil', w.fieldPhase === 'day')
}

if (section('Lista 5 · 28. Bifurcaciones menores: la veta de ámbar y el mirador')) {
  const { ISLAND, SIDE_FORK, FORK_PICKS, FORK_PREFS, forkPlan, FIELD_STATIONS } = m
  // Dónde salen.
  const L = m.ISLAND_LENGTH
  let count = 0, isles = 0, bare = 0, west = 0
  const bad = []
  islands5(12, (b, seed) => {
    const i = m.islandOf(b, seed)
    isles++
    count += i.forks.length
    if (i.forks.length === 0) bare++
    const spots = i.forks.flatMap((f) => [[f.vein, ISLAND.fork.vein, 'veta'], [f.lookout, ISLAND.fork.lookout, 'mirador']])
    const solid = [[i.harborX + ISLAND.harbor.w / 2, ISLAND.harbor.w, 'embarcadero'], [i.mineX, ISLAND.mine.w, 'mina'], [i.padX, ISLAND.pad.w, 'helipuerto'], [i.wonder.x + i.wonder.w / 2, i.wonder.w, 'maravilla'],
      ...Array.from({ length: ISLAND.regions }, (_, n) => [i.lairAt(n) + 160, 320, 'guarida'])]
    for (const [k, [x, w, id]] of spots.entries()) {
      const o = [...spots.slice(k + 1), ...solid].find(([y, v]) => Math.abs(x - y) < (w + v) / 2)
      if (o || x < 0 || x > L) bad.push(`${b} ${seed} ${id}/${o?.[2]}`)
    }
    for (const f of i.forks) {
      const n = f.region
      if (Math.min(f.vein, f.lookout) < i.siteAt(n, 3) + FIELD_STATIONS.digGap || Math.max(f.vein, f.lookout) > i.siteAt(n, 4)) bad.push(`${b} ${seed} fuera de su tramo`)
      if (f.lookout < i.herds[n].x) west++
    }
    if (JSON.stringify(new m.Island(b, seed).forks) !== JSON.stringify(i.forks)) bad.push(`${b} ${seed} cambia`)
  })
  check('cada isla tiene los suyos, siempre los mismos, y ninguno pisa la mina, el helipuerto, la maravilla, una guarida ni a otro', bad.length === 0, bad.slice(0, 4).join(' · '))
  check('casi todas las islas tienen dos o tres', count / isles > 2.3 && bare / isles < 0.03, `${(count / isles).toFixed(2)} por isla, ${bare} de ${isles} sin ninguno`)
  check('el mirador mira a la pradera', west / count > 0.9, `${Math.round((west / count) * 100)} %`)

  check('por turnos se alterna; fijo, siempre lo mismo; o se sigue de largo', forkPlan('turns', null) === 'vein' && forkPlan('turns', 'vein') === 'lookout' && forkPlan('turns', 'lookout') === 'vein' && FORK_PICKS.every((p) => FORK_PICKS.every((q) => forkPlan(p, q) === p)) && forkPlan('pass', 'vein') === null)

  // En marcha.
  const open = (seed, pref = 'turns', biome = 'fern_valley') => {
    const w = field5(seed, biome)
    w.expedition.state.completed[biome] = SIDE_FORK.runs
    w.expedition.state.forkPref = pref
    return w
  }
  const fresh = field5(281)
  check('en la primera expedición aún no se ofrecen', !fresh.forksKnown && !until5(fresh, 240, (w) => w.fork.on))
  /** Apunta lo que se cobra y cómo está la gente mientras dura. */
  const spy = (w) => {
    const log = { dna: 0, photos: 0, funds: 0, stages: [], air: 0, off: 0, top: 0, up: 0 }
    const [gain, photo] = [w.gainSamples.bind(w), w.takePhoto.bind(w)]
    const on = (k) => w.expedition.trip.there && w.expedition.trip.kind === k
    w.gainSamples = (id, n, ...r) => { if (on('vein') && n === SIDE_FORK.vein.dna) log.dna += n; return gain(id, n, ...r) }
    w.takePhoto = (...r) => { if (on('lookout')) log.photos++; return photo(...r) }
    log.each = () => {
      const t = w.expedition.trip
      if (on('vein')) { const n = w.veinStage(t.ref); if (log.stages.at(-1) !== n) log.stages.push(n) }
      const D = SIDE_FORK.deck
      let up = 0
      for (const p of w.cast.members) {
        const u = p.x - w.crewScene.deck
        if (p.up) up++
        if (!p.up && p.rise > 0.01) log.air++
        if (p.rise > 0.01 && (u < D.foot - 3 || u > D.end + 3)) log.off++
        log.top = Math.max(log.top, p.rise)
      }
      log.up = Math.max(log.up, up)
    }
    return log
  }
  const w = open(289)
  const ex = w.expedition
  const log = spy(w)
  const found = until5(w, 600, (g) => g.fork.on)
  const region = w.fork.region
  check('entre dos estaciones se ofrece el desvío, antes de llegar a él', found && w.forking && w.forkAuto === 'vein' && Math.abs(w.fork.left - SIDE_FORK.seconds) < 0.06 && !ex.trip.on)
  const t0 = w.now
  until5(w, 20, (g) => !g.fork.on, log.each)
  check(`si nadie elige, a los ${SIDE_FORK.seconds} s decide el equipo`, SIDE_FORK.seconds === 8 && Math.abs((w.now - t0) / 1000 - 8) < 0.11 && ex.trip.on && ex.trip.kind === 'vein' && ex.trip.ref === region, `${(w.now - t0) / 1000} s, ${ex.trip.kind}`)
  const mined = until5(w, 120, (g) => g.fork.spent('vein', region), log.each)
  check('la veta deja ADN, y va cambiando hasta agotarse', mined && log.dna === SIDE_FORK.vein.dna && log.stages.join('') === '0123', `${log.dna} ADN, ${log.stages.join('→')}`)
  until5(w, 30, () => !ex.trip.on, log.each)
  const next = until5(w, 900, (g) => g.fork.on, log.each)
  check('la siguiente vez toca el mirador', next && w.fork.region !== region && w.forkAuto === 'lookout')
  const view = w.fork.region
  // Con un clic, sin esperar.
  const took = w.takeFork('lookout')
  check('con un clic se va sin esperar', took && !w.fork.on && ex.trip.kind === 'lookout' && !w.takeFork('vein'))
  let funds = 0
  const earn = w.earn.bind(w)
  w.earn = (n, ...r) => { if (ex.trip.kind === 'lookout' && n === w.viewFunds) funds += n; return earn(n, ...r) }
  const seen = until5(w, 120, (g) => g.fork.spent('lookout', view), log.each)
  until5(w, 40, () => !ex.trip.on, log.each)
  until5(w, 20, () => false, log.each)
  check('el mirador deja fondos y tres fotos', seen && log.photos === SIDE_FORK.lookout.shots.length && funds > 0 && funds === w.viewFunds, `${log.photos} fotos, ${funds} fondos`)
  check('suben por la escalera hasta la tarima, y nadie se queda en el aire', log.up >= 2 && Math.abs(log.top - SIDE_FORK.deck.h) < 0.01 && log.air === 0 && log.off === 0 && w.cast.members.every((p) => !p.up && p.rise === 0), `${log.up} arriba, ${log.air} en el aire, ${log.off} fuera`)
  check('cada cosa, una vez por vuelta; a la siguiente, como nueva', w.fork.spent('vein', region) && !w.fork.spent('vein', region + ISLAND.regions) && w.veinStage(region) === 3 && w.veinStage(region + ISLAND.regions) === 0)

  // El rumbo elegido en el cartel de las guaridas sobrevive al desvío.
  const kept = open(287, 'vein')
  let far = -1
  until5(kept, 900, (g) => { const q = g.expedition; if (q.sign.x < 1280 && q.lair === q.site && q.state.destAlt) q.swapDestination(); if (q.trip.kind === 'vein' && q.trip.there && q.lair === q.site + 1) far = q.lair; return far >= 0 })
  until5(kept, 60, (g) => !g.expedition.trip.on)
  check('a la vuelta de un desvío se sigue yendo a la guarida elegida', far >= 0 && kept.expedition.lair === far, `${far} → ${kept.expedition.lair}`)

  // Las otras costumbres.
  const go = open(283, 'pass')
  until5(go, 600, (g) => g.fork.on)
  const at = go.fork.region
  until5(go, 9, (g) => !g.fork.on)
  check('si la costumbre es seguir, nadie se desvía y no se vuelve a preguntar por ese', at >= 0 && !go.fork.on && !go.expedition.trip.on && go.expedition.forkAhead !== at || go.fork.asked === at && !go.expedition.trip.on)
  const only = FORK_PICKS.map((p) => { const g = open(284, p); until5(g, 700, (q) => q.expedition.trip.kind === p); return g.expedition.trip.kind })
  check('se puede pedir siempre la veta o siempre el mirador', only.join() === FORK_PICKS.join(), only.join())
  const out = open(285, 'lookout')
  out.hidden = true
  until5(out, 700, (g) => g.fork.on)
  const quiet = !out.forking
  until5(out, 160, (g) => g.fork.spent('lookout', g.fork.asked))
  check('con el juego oculto no se pregunta nada, pero el equipo sigue haciéndolo', quiet && out.fork.spent('lookout', out.fork.asked))
  const sea = open(286, 'vein', 'coral_lagoon')
  // A mano, señalando el sitio en la isla (y bajo el mar, igual).
  const f0 = sea.expedition.island.forks[0]
  const send = () => { sea.spotAt(sea.expedition.distance + m.around(sea.expedition.distance, f0.vein), sea.place); sea.orderPlace() }
  until5(sea, 240, (g) => { if (!g.expedition.trip.on && g.expedition.canOrder) send(); return g.expedition.trip.kind === 'vein' })
  const named = sea.placeName(sea.place)
  const paid = until5(sea, 400, (g) => g.fork.spent('vein', sea.place.ref))
  until5(sea, 60, (g) => !g.expedition.trip.on && g.expedition.canOrder)
  send()
  check('también se puede mandar al equipo señalando el sitio; ya agotado, no va', named === m.t('island.vein') && paid && !sea.expedition.trip.on, `${named}, ${sea.expedition.trip.kind}`)

  // Guardado.
  w.setForkPref('lookout')
  const v = reopen5(w)
  check('la costumbre y el último desvío se guardan', v.expedition.state.forkPref === 'lookout' && v.expedition.state.forkLast === 'lookout')
  check('un guardado sin ellos, o estropeado, va por turnos', [...JUNK, undefined].every((j) => { const s = reopen5(w, (o) => { if (j === undefined) { delete o.expedition.forkPref; delete o.expedition.forkLast } else o.expedition.forkPref = o.expedition.forkLast = j }).expedition.state; return s.forkPref === 'turns' && s.forkLast === null }))
  Object.defineProperty(w, 'canPrestige', { get: () => true })
  check('una Nueva Reserva conserva la costumbre', w.newReserve() && w.expedition.state.forkPref === 'lookout' && FORK_PREFS.includes('lookout'))
}

if (section('Lista 5 · 29. Rutas logísticas: líneas de suministro entre islas vecinas')) {
  const { ATLAS, BIOME_IDS, SEA_ROUTES, neighbours, supplyLines, supplyBonus, supplyOpen, parseAtlas, newAtlasState } = m
  const seen = new Set(SEA_ROUTES.map((r) => [...r].sort().join()))
  check('las rutas son únicas y toda isla tiene vecinas, en los dos sentidos', seen.size === SEA_ROUTES.length && BIOME_IDS.every((b) => neighbours(b).length > 0 && neighbours(b).every((x) => x !== b && neighbours(x).includes(b))))
  // Desde Valle de Helechos se llega a todas.
  const reach = new Set(['fern_valley'])
  for (const b of reach) for (const x of neighbours(b)) reach.add(x)
  check('la carta está unida entera', reach.size === BIOME_IDS.length)

  const w = newWorld(291)
  w.skipOnboarding()
  const at = w.atlas.state
  const fill = () => { w.funds = 1e6; w.resources.wood = w.resources.stone = 5000 }
  for (const b of ['fern_valley', 'amber_canyon', 'coral_lagoon', 'golden_grove']) at.explored[b] = 1e6
  const raise = (b, n) => { for (; at.camps[b] < n;) { fill(); if (w.buildCamp(b) !== 'ok') return false } return true }
  const bells = () => w.events.drain().filter((e) => e.type === 'supply').length
  raise('fern_valley', 3); raise('amber_canyon', 2)
  check('con nivel 3 y nivel 2 aún no hay línea', supplyLines(at.camps, 'fern_valley') === 0 && w.atlas.supplyBonus('fern_valley') === 0 && !SEA_ROUTES.some((_, i) => supplyOpen(at.camps, i)))
  bells()
  raise('amber_canyon', 3)
  check('dos campamentos de nivel 3 vecinos la abren, con su aviso: +5 % en las dos', bells() === 1 && supplyLines(at.camps, 'fern_valley') === 1 && w.atlas.supplyBonus('fern_valley') === 0.05 && w.atlas.supplyBonus('amber_canyon') === 0.05 && w.atlas.supplyBonus('coral_lagoon') === 0)
  raise('golden_grove', 3)
  check('una isla que no es vecina no la abre', supplyLines(at.camps, 'golden_grove') === 0 && supplyLines(at.camps, 'fern_valley') === 1)
  raise('coral_lagoon', 3)
  check('cada línea suma, y hay un tope por isla', Math.abs(w.atlas.supplyBonus('fern_valley') - 0.1) < 1e-9 && supplyBonus(Object.fromEntries(BIOME_IDS.map((b) => [b, 3])), 'fern_valley') === ATLAS.supply.max)

  // Lo que llega de más.
  const haul = (v, n, each) => { const r0 = { ...v.resources }; for (let i = 0; i < n; i++) v.addResources(0, each, each, 0, false); return [v.resources.wood - r0.wood, v.resources.stone - r0.stone] }
  const go = newWorld(292)
  go.skipOnboarding()
  go.onTrail = true
  const k = go.sundayMult
  go.atlas.state.camps.fern_valley = go.atlas.state.camps.amber_canyon = 3
  const [wood, stone] = haul(go, 100, 1)
  check('de cien piezas sueltas llegan cinco más, siempre enteras', wood === 105 * k && stone === 105 * k && Number.isInteger(go.resources.wood), `${wood} madera, ${stone} piedra`)
  go.resources.rations = 0
  const before = go.resources.rations
  for (let i = 0; i < 10; i++) go.addResources(2, 0, 0, 0, false)
  check('también las raciones, sin pasar del tope del vehículo', go.resources.rations - before === Math.min(go.rationCap, 21 * k), `${go.resources.rations}`)
  const bought = go.resources.wood
  go.addResources(0, 100, 0, 0, false, true)
  check('lo que se compra no crece', go.resources.wood - bought === 100)
  go.atlas.state.camps.amber_canyon = 2
  check('sin línea, lo justo', haul(go, 40, 1).every((n) => n === 40 * k))

  // Partida guardada y Nueva Reserva.
  go.atlas.state.camps.amber_canyon = 3
  haul(go, 7, 1)
  const back = reopen5(go)
  check('lo que va a medio cargar se guarda', Math.abs(back.atlas.state.freight.wood - go.atlas.state.freight.wood) < 1e-9 && go.atlas.state.freight.wood > 0.3 && back.atlas.supplyBonus('fern_valley') === 0.05)
  check('una partida de antes empieza sin nada a bordo, y lo ilegible no la rompe', JSON.stringify(reopen5(go, (o) => { delete o.atlas.freight }).atlas.state.freight) === JSON.stringify(newAtlasState().freight) && JUNK.every((x) => { const f = parseAtlas({ freight: x }).freight; return [f.rations, f.wood, f.stone].every((n) => n >= 0 && n <= 1) }))
  go.atlas.resetForPrestige()
  check('la Nueva Reserva cierra las líneas con los campamentos', SEA_ROUTES.every((_, i) => !supplyOpen(go.atlas.state.camps, i)) && go.atlas.state.freight.wood === 0)
}

if (section('Avisos en una ventana pequeña: esperan a que se vaya el cartel')) {
  const q = newWorld(301).toasts
  q.push('a', '', '#fff', 4)
  q.update(1)
  q.waiting = true
  for (let i = 0; i < 100; i++) q.update(0.1)
  q.push('b', '', '#fff', 4)
  check('mientras esperan no gastan su tiempo de lectura', q.items.length === 2 && q.items[0].time === 1 && q.items[1].time === 0)
  q.waiting = false
  for (let i = 0; i < 31; i++) q.update(0.1)
  check('y al irse el cartel siguen donde estaban', q.items.length === 1 && q.items[0].title === 'b')
}

if (section('Lista 5 · 30. Utensilios calibrados: herrajes, ámbar y ámbar vivo')) {
  const { CALIBRATION, SPECIALIST_IDS, calSeal, shownTier, shownGear, sealOf, moveStrip, seatedFigure, glowOf } = m
  check('los detalles llegan a los 20, 50 y 100', [0, 19, 20, 49, 50, 99, 100].map(calSeal).join('') === '0011223' && CALIBRATION.seals.at(-1) === CALIBRATION.max)
  check('solo con la pieza al máximo', [0, 1, 2, 3, 4].every((n) => shownTier(n, 100) === n) && [0, 20, 50, 100].map((c) => shownTier(5, c)).join('') === '5678' && [5, 6, 7, 8, 9].map(sealOf).join('') === '01233')
  const one = { gear: { gear: 5, outfit: 5, gadget: 3 }, cal: { gear: 100, outfit: 20, gadget: 0 } }
  const look = (n, best = 5) => Object.values(shownGear(one, { palette: 0, hideHat: false, look: n, best, pack: '' })).join('')
  check('el guardarropa manda: con un aspecto de nivel menor no se ven, y vestirse no toca el equipo', look(-1) === '863' && look(2) === '222' && look(5) === '865' && JSON.stringify(one.gear) === '{"gear":5,"outfit":5,"gadget":3}', [look(-1), look(2), look(5)].join())

  const paper = paperCanvas()
  paper.run(() => {
    const at = (t) => ({ gear: t, outfit: t, gadget: t, palette: 0, hideHat: false })
    const same = []
    const grown = []
    const glow = []
    const mine = { tracker: ['idle', 'work', 'aim'], vet: ['idle', 'work', 'aim'], photographer: ['idle', 'work'], paleontologist: ['idle', 'work', 'aim'], ranger: ['idle', 'work', 'aim'], engineer: ['idle', 'work'] }
    for (const id of SPECIALIST_IDS) for (const move of [...mine[id], 'dig', 'shovel', 'stake']) {
      const s = [5, 6, 7, 8].map((t) => moveStrip(id, at(t), null, move))
      for (let k = 1; k < 4; k++) {
        const a = s[k - 1].canvas.img.data
        const b = s[k].canvas.img.data
        let paint = 0
        let edge = 0
        for (let i = 0; i < b.length; i += 4) {
          if ((a[i + 3] > 200) !== (b[i + 3] > 200)) edge++
          else if (Math.abs(a[i] - b[i]) + Math.abs(a[i + 1] - b[i + 1]) + Math.abs(a[i + 2] - b[i + 2]) > 24) paint++
        }
        // Por fotograma: se nota, y la silueta es la de antes (el broche del sombrero asoma un par de píxeles).
        if (paint / s[k].n < 5) same.push(`${id} ${move} ${k}: ${(paint / s[k].n).toFixed(1)}`)
        if (edge / s[k].n > 8) grown.push(`${id} ${move} ${k}: ${(edge / s[k].n).toFixed(1)}`)
      }
      if (s.some((x, k) => (glowOf(x.canvas) !== undefined) !== (k === 3))) glow.push(`${id} ${move}`)
    }
    check('cada sello se nota en las seis personas, con lo suyo y con pico, pala y maza', same.length === 0, same.join(' · '))
    check('la herramienta no crece: la silueta sigue a escala', grown.length === 0, grown.join(' · '))
    check('solo el ámbar vivo da luz propia de noche', glow.length === 0, glow.join(' · '))
    const g = glowOf(moveStrip('vet', at(8), null, 'aim').canvas).img.data
    let odd = 0
    let lit = 0
    for (let i = 0; i < g.length; i += 4) if (g[i + 3] > 0) { lit++; if (!(g[i] > 240 && g[i + 1] > 130 && g[i + 1] > g[i + 2])) odd++ }
    check('y es luz de ámbar, sin alumbrar a la persona entera', lit > 60 && odd === 0 && lit < 4 * 200, `${lit} píxeles en 4 fotogramas`)
    check('también sentados en el vehículo', glowOf(seatedFigure('engineer', at(8), null, 0)) !== undefined && glowOf(seatedFigure('engineer', at(7), null, 0)) === undefined)

    // Caché: un aspecto nuevo se hornea una vez y el de antes sigue guardado.
    const d = new m.SpecialistSheets(3)
    const c = { palette: 0, hideHat: false, look: -1, best: 5, pack: '' }
    const p = { gear: { gear: 5, outfit: 5, gadget: 5 }, cal: { gear: 19, outfit: 0, gadget: 0 } }
    const get = () => (d.frame(), d.strip('vet', p, c, null, 'idle'))
    const plain = get()
    check('sin cambios se devuelve la misma tira, sin construir nada', get() === plain)
    p.cal.gear = 20
    const steel = get()
    p.cal.gear = 34
    check('al llegar a 20 se hornea otra y sirve hasta los 50', steel !== plain && get() === steel)
    p.cal.gear = 19
    check('la de antes sigue en la caché', get() === plain)
    for (const n of [20, 50, 100]) { p.cal.gear = n; get() }
    check('y la caché no pasa de su tope', d.looks.size === 3)

    // Al cambiar de sitio nadie aparece con la ropa del anterior, ni un frame.
    const s = new m.SpecialistSheets(18)
    const who = newWorld(302)
    const wear = (id, kit, move) => s.strip(id, who.team.member(id), who.wardrobe[id], kit, move)
    s.frame()
    const land = SPECIALIST_IDS.map((id) => (s.frame(), wear(id, null, 'walk')))
    s.frame()
    const wet = SPECIALIST_IDS.map((id) => wear(id, 'dive', 'walk'))
    check('sin preparar, se hornea en el acto antes que bucear en bata', wet.every((x, i) => x !== land[i] && x.move === 'walk'))
    let frames = 0
    while ((s.frame(), !s.dress(who, 'mine')) && frames < 60) frames++
    s.frame()
    const pit = SPECIALIST_IDS.map((id) => wear(id, 'mine', 'walk'))
    check('preparados, se visten de una lámina por frame y el cambio no cuesta más que una', frames === 5 && pit.filter((x) => x.move === 'walk').length === 1 && pit.every((x, i) => x !== land[i] && x !== wet[i]), `${frames} frames`)
  })

  // En la partida: el aviso, la compra en bloque y lo guardado.
  const w = newWorld(300)
  w.skipOnboarding()
  const rich = (v) => { v.funds = 1e18; v.resources.stone = 1e6 }
  const seals = (v) => v.events.drain().filter((e) => e.type === 'seal').length
  const v = w.team.member('vet')
  v.gear.gear = 5
  v.cal.gear = 18
  rich(w); w.upgradeGear('vet', 'gear')
  const quiet = seals(w)
  rich(w); w.upgradeGear('vet', 'gear')
  check('se avisa al estrenar el detalle, no antes', quiet === 0 && v.cal.gear === 20 && seals(w) === 1, `C${v.cal.gear}`)
  for (const id of SPECIALIST_IDS) for (const s of ['gear', 'outfit', 'gadget']) { w.team.member(id).gear[s] = 5; w.team.member(id).cal[s] = 19 }
  rich(w); w.upgradeAllNow()
  check('de una compra en bloque sale un solo aviso', seals(w) === 1 && v.cal.gear >= 20, `C${v.cal.gear}`)
  const back = reopen5(w)
  check('al reabrir la partida siguen puestos', calSeal(back.team.member('vet').cal.gear) === calSeal(v.cal.gear))
}

if (section('Lista 5 · 31. Personalidad de cada ejemplar')) {
  const { PERSONA_IDS, personaOf, PERSONA, SPECIES_IDS, SocialLife } = m
  check('seis ejemplares seguidos de cualquier especie son seis caracteres distintos', SPECIES_IDS.every((id) => [1, 2, 7, 40].every((n) => new Set(Array.from({ length: 6 }, (_, i) => personaOf(id, n + i))).size === 6)))
  const first = new Set(SPECIES_IDS.slice(0, 40).map((id) => personaOf(id, 1)))
  check('el primero de cada especie no es siempre igual', first.size === 6, [...first].join())
  /** Un recinto con todos sus animales del mismo carácter: qué parte del tiempo pasan en cada cosa. */
  const watch = (id, persona, o = {}) => {
    const w = park5([id], 71, 3)
    w.park.enclosure(id).enrich = true
    w.settings = { ...w.settings, parkTour: false }
    w.weather.enabled = false
    w.weather.kind = 'clear'
    w.dayNight.setOverride(o.night ? 'night' : 'day')
    w.setMode('park')
    w.update(0.05)
    w.park.lookAt(id)
    const seen = {}
    let odd = 0
    for (let i = 0; i < 6000; i++) {
      w.update(0.05)
      for (const k of w.park.walkers) {
        k.persona = persona
        const x = k.act !== 'none' ? k.act : k.pose === 'eat' ? 'eat' : 'none'
        seen[x] = (seen[x] ?? 0) + 1
        seen[k.bubble] = (seen[k.bubble] ?? 0) + 1
        if (!(k.x >= k.minX - 0.01 && k.x <= k.maxX + 0.01) || !Number.isFinite(k.timer)) odd++
      }
    }
    return { seen, odd, w }
  }
  const of = (r, ...keys) => keys.reduce((a, k) => a + (r.seen[k] ?? 0), 0)
  const all = Object.fromEntries(PERSONA_IDS.map((p) => [p, watch('triceratops', p)]))
  const MARK = { curious: ['peek'], sleepy: ['sleep'], glutton: ['eat', 'graze'], playful: ['frolic'], lookout: ['watch'], photogenic: ['pose'] }
  for (const p of PERSONA_IDS) {
    const own = of(all[p], ...MARK[p])
    const rest = Math.max(...PERSONA_IDS.filter((q) => q !== p).map((q) => of(all[q], ...MARK[p])))
    check(`${p}: hace lo suyo más que los otros cinco`, own > rest * 1.15 && own > 100, `${own} pasos frente a ${rest}`)
  }
  check('nadie se sale de su recinto ni se queda colgado', PERSONA_IDS.every((p) => all[p].odd === 0))
  const nights = ['sleepy', 'lookout'].map((p) => of(watch('triceratops', p, { night: true }), 'sleep'))
  check('de noche el dormilón duerme más que el vigía', nights[0] > nights[1] * 1.2, nights.join(' · '))
  for (const id of ['pteranodon', 'mosasaurus']) check(`${id}: su carácter también se nota sin tierra firme`, PERSONA_IDS.every((p) => watch(id, p).odd === 0))
  // Cero penalizaciones: ni el atractivo ni los ingresos dependen de él.
  const pay = (shift) => {
    const w = park5(['triceratops', 'stegosaurus'], 72, 3)
    for (const e of Object.values(w.park.state.enclosures)) for (const r of e.life) r[0] += shift
    return ['triceratops', 'stegosaurus'].map((id) => w.park.appeal(id)).join()
  }
  check('el carácter no toca números del Parque', new Set([0, 1, 2, 3, 4, 5].map(pay)).size === 1, pay(0))
  check('solo retoza por el suelo, y los grandes sin despegar', SocialLife.hop({ act: 'frolic', species: 'brachiosaurus', timer: 0.2 }) === 0 && SocialLife.hop({ act: 'none', species: 'velociraptor', timer: 0.2 }) === 0 && PERSONA.hop.small > 0)
}

if (section('Lista 5 · 32. Saludos entre recintos vecinos')) {
  const { affinity, greetBubble, SPECIES, SPECIES_IDS, SOCIAL_LIFE } = m
  check('rivales, recelosos, amigos y curiosos', affinity('trex', 'carnotaurus') === 'rival' && affinity('trex', 'triceratops') === 'rival' && affinity('triceratops', 'stegosaurus') === 'friend' && greetBubble('trex', 'maiasaura') === 'curious' && greetBubble('maiasaura', 'trex') === 'wary' && affinity('triceratops', 'velociraptor') !== 'friend')
  check('lo que siente uno por otro vale en los dos sentidos', SPECIES_IDS.every((a) => SPECIES_IDS.every((b) => affinity(a, b) === affinity(b, a))))
  const seam = (ids, o = {}) => {
    const w = park5(ids, 73, 2)
    w.settings = { ...w.settings, parkTour: false }
    w.weather.enabled = false
    w.weather.kind = o.rain ? 'rain' : 'clear'
    w.dayNight.setOverride(o.night ? 'night' : 'day')
    w.setMode('park')
    w.update(0.05)
    const list = w.park.plots().filter((p) => p.id !== null)
    let met = 0, bad = 0, alone = 0, prev = false
    const pairs = new Set()
    for (let i = 0; i < 20 * (o.seconds ?? 600); i++) {
      if (i % 100 === 0) w.park.camera.set((list[0].right + list[1].left) / 2 - 512, w.park.worldWidth, 1024)
      w.update(0.05)
      const g = w.park.walkers.filter((k) => k.act === 'greet')
      const there = g.filter((k) => Number.isNaN(k.goal))
      // Una vez que se han visto, ninguno se queda saludando solo.
      if (prev && g.length === 1) alone++
      if (there.length === 2) {
        const [a, b] = there.sort((p, q) => p.x - q.x)
        if (!prev) { met++; pairs.add(`${a.species}-${b.species}`) }
        if (a.dir !== 1 || b.dir !== -1 || a.species === b.species || Math.abs(a.x - a.maxX) > 1 || Math.abs(b.x - b.minX) > 1) bad++
      }
      prev = there.length === 2
    }
    return { w, met, bad, alone, pairs, kinds: list.map((p) => p.kind) }
  }
  for (const ids of [['triceratops', 'stegosaurus'], ['trex', 'carnotaurus'], ['pteranodon', 'dimorphodon'], ['mosasaurus', 'plesiosaurus']]) {
    if (!ids.every((id) => SPECIES[id])) continue
    const r = seam(ids)
    check(`${ids.join(' y ')}: se acercan a la baranda y se miran`, r.met >= 2 && r.bad === 0 && r.alone <= r.met, `${r.met} saludos, ${r.bad} descuadres, ${r.alone} a solas`)
  }
  const apart = seam(['triceratops', 'mosasaurus'], { seconds: 200 })
  check('los de tierra no saludan a los del agua', apart.met === 0, apart.kinds.join())
  check('de noche y bajo la lluvia, cada uno a lo suyo', seam(['triceratops', 'stegosaurus'], { night: true, seconds: 200 }).met === 0 && seam(['triceratops', 'stegosaurus'], { rain: true, seconds: 200 }).met === 0)
  // Si a uno lo llaman, el otro no se queda esperando.
  const w = seam(['triceratops', 'stegosaurus'], { seconds: 1 }).w
  const a = w.park.walkers.filter((k) => k.species === w.park.plots().filter((p) => p.id)[0].id)[0]
  const b = w.park.walkers.find((k) => k.species !== a.species)
  for (const k of [a, b]) { k.act = 'none'; k.goal = NaN; k.wish = 'none'; k.care = 'none' }
  w.park.social.greet(a, b)
  for (let i = 0; i < 20 * SOCIAL_LIFE.greetWait * 2 && !(a.act === 'greet' && Number.isNaN(a.goal) && Number.isNaN(b.goal)); i++) w.update(0.05)
  w.park.care.want(a, 'caress')
  w.park.attend(a)
  w.update(0.05); w.update(0.05)
  check('si atienden a uno, su vecino retoma su vida', b.act !== 'greet', `${a.act} · ${b.act}`)
}

if (section('Lista 5 · 33. Gestos de vínculo de cada familia')) {
  const { SPECIES, SPECIES_IDS, PLAN_OF, GESTURE, CARE, GESTURE_IDS } = m
  const g = (id, baby) => m.gestureOf(id, baby)
  const all = (f, want, baby = false) => { const l = SPECIES_IDS.filter(f); return l.length > 0 && l.every((id) => g(id, baby) === want) }
  check('a los tireóforos se les cepillan las placas', all((id) => PLAN_OF[id] === 'thyreophoran', 'plates'))
  check('a los de cuello largo se les iza follaje alto', all((id) => PLAN_OF[id] === 'sauropod', 'browse'))
  check('a los que vuelan se les ofrece una percha', all((id) => SPECIES[id].diet === 'flyer', 'perch') && all((id) => SPECIES[id].diet === 'flyer', 'perch', true))
  check('a los del agua se les quitan los percebes', all((id) => SPECIES[id].diet === 'swimmer', 'barnacles') && all((id) => SPECIES[id].diet === 'swimmer', 'barnacles', true))
  check('a los de cuernos se les abrillantan', all((id) => PLAN_OF[id] === 'ceratopsian', 'horns'))
  check('con los carnívoros de dos patas, siempre a distancia', all((id) => SPECIES[id].diet === 'carnivore' && PLAN_OF[id] === 'biped', 'target'))
  check('a las crías de tierra, un cepillo suave', all((id) => SPECIES[id].diet !== 'flyer' && SPECIES[id].diet !== 'swimmer', 'cub', true))
  check('las 108 especies tienen su gesto y todos los gestos se usan', new Set(SPECIES_IDS.flatMap((id) => [g(id, false), g(id, true)])).size === GESTURE_IDS.length)
  check('los tiempos de la escena van en orden', 0 < GESTURE.come && GESTURE.come < GESTURE.offer && GESTURE.offer < GESTURE.hearts && GESTURE.hearts < GESTURE.go && GESTURE.go + 1 < CARE.seconds.caress)
  // Cada escena empieza, dura lo suyo, sube el vínculo una sola vez y termina.
  for (const [id, seed] of [['stegosaurus', 91], ['trex', 92], ['pteranodon', 93], ['microraptor', 94], ['mosasaurus', 95]]) {
    const w = park5([id], seed, 2)
    w.settings = { ...w.settings, parkTour: false }
    w.weather.enabled = false
    w.setMode('park')
    w.park.lookAt(id)
    run5(w, 3, NOW, 0.05)
    const k = w.park.walkers.find((q) => q.species === id)
    k.act = 'none'; k.goal = NaN; k.perchY = -1; k.settle = 0; k.x = (k.minX + k.maxX) / 2
    const before = w.park.enclosure(id).trust ?? 0
    w.park.care.want(k, 'caress')
    w.park.care.attend(k, w.park, true, [])
    const x0 = k.x
    let t = 0, moved = 0, sat = 0, aired = 0, last = k.x, jump = 0
    while (k.care === 'caress' && t < 20) {
      w.update(0.05, NOW + t * 1000)
      t += 0.05
      jump = Math.max(jump, Math.abs(k.x - last))
      last = k.x
      moved = Math.max(moved, Math.abs(k.x - x0))
      if (k.perchY >= 0 && k.settle >= 1) sat++
      if (k.act === 'leap') aired++
    }
    const fly = SPECIES[id].diet === 'flyer'
    check(`${id}: la escena dura ${CARE.seconds.caress} s y acaba`, Math.abs(t - CARE.seconds.caress) < 0.3, t.toFixed(2))
    check(`${id}: ${fly ? 'se posa en la percha' : 'se queda quieto mientras lo atienden'}`, fly ? sat > 40 && jump < 4 : moved < 2, `${sat} ${moved.toFixed(1)} ${jump.toFixed(1)}`)
    if (SPECIES[id].diet === 'swimmer') check(`${id}: no salta con alguien buceando a su lado`, aired === 0)
    if (fly) {
      run5(w, 1.5, NOW + 20000, 0.05)
      check(`${id}: al acabar vuelve al aire`, k.perchY < 0 || k.act === 'perch', `${k.act} ${k.perchY}`)
    }
    check(`${id}: el vínculo sube`, (w.park.enclosure(id).trust ?? 0) > before)
  }
  // Un salto a medias termina antes de que empiece la escena: nada de caer de golpe.
  const w = park5(['mosasaurus'], 96, 1)
  w.setMode('park')
  w.park.lookAt('mosasaurus')
  run5(w, 2, NOW, 0.05)
  const k = w.park.walkers.find((q) => q.species === 'mosasaurus')
  w.park.care.want(k, 'caress')
  w.park.leap(k)
  run5(w, 0.6, NOW + 2000, 0.05)
  w.park.care.attend(k, w.park, true, [])
  check('en pleno salto, la escena espera a que caiga al agua', k.act === 'leap' && k.care === 'caress' && k.careT === 0)
  run5(w, 3, NOW + 3000, 0.05)
  check('y entonces empieza', k.act !== 'leap' && k.careT > 0.4)
}

if (section('Lista 5 · 34. Aniversario del dinosaurio')) {
  const { monthsAfter, monthsBetween, feastDue, localDay, LIFE } = m
  const day = (s) => Date.parse(`${s}T00:00:00Z`) / 86_400_000
  check('el 31 de enero cumple mes el último de febrero', monthsAfter(day('2027-01-31'), 1) === day('2027-02-28') && monthsAfter(day('2028-01-31'), 1) === day('2028-02-29') && monthsAfter(day('2027-01-31'), 2) === day('2027-03-31'))
  check('meses cumplidos justos', monthsBetween(day('2027-01-15'), day('2027-02-14')) === 0 && monthsBetween(day('2027-01-15'), day('2027-02-15')) === 1 && monthsBetween(day('2027-01-15'), day('2028-01-15')) === 12)
  let gaps = 0
  for (let from = day('2026-12-01'); from < day('2027-03-05'); from++) {
    const r = [1, from, 0, 1, 0, 0, 0, 0, 0]
    let n = 0
    for (let d = from; d <= from + 800; d++) if (feastDue(r, d) > 0) { r[7] = d; n++ }
    if (n !== monthsBetween(from, from + 800)) gaps++
  }
  check('en dos años, una fiesta por mes: ni una de más ni de menos', gaps === 0, `${gaps} fechas mal`)
  const r = [1, day('2027-01-15'), 0, 1, 0, 0, 0, 0, 0]
  check('vale unos días después (fin de semana) y luego se pasa', feastDue(r, day('2027-02-15') + LIFE.grace) === 1 && feastDue(r, day('2027-02-15') + LIFE.grace + 1) === 0)

  const w = park5(['triceratops', 'stegosaurus'], 74, 2)
  const p = w.park
  const D = day('2027-01-15')
  p.newDay(D)
  check('la llegada queda fechada', ['triceratops', 'stegosaurus'].every((id) => p.lives(id).every((l) => l.day === D)))
  check('sin aniversario no hay fiesta ni regalo', !p.feasting('triceratops') && p.enclosure('triceratops').trust === 0)
  const f = p.newDay(D + 31)
  check('al mes: banderín y un regalo por recinto, aunque lo cumplan varios', f.length === 2 && f.every((x) => x.guests === 2 && x.months === 1) && p.feasting('triceratops') && p.enclosure('triceratops').trust === LIFE.month)
  check('una vez por fecha', p.newDay(D + 31).length === 0 && p.enclosure('triceratops').trust === LIFE.month)
  p.newDay(D + 32)
  check('al día siguiente se guarda el banderín', !p.feasting('triceratops'))
  p.newDay(D + 31)
  check('ni atrasando el reloj se repite el regalo', p.enclosure('triceratops').trust === LIFE.month)
  const year = p.newDay(day('2028-01-15'))
  check('al año, un regalo mayor', year.every((x) => x.months === 12) && p.enclosure('triceratops').trust === LIFE.month + LIFE.year)
  // En la partida de verdad: el reloj del ordenador.
  const g = park5(['triceratops'], 75, 2)
  run5(g, 2)
  const today = localDay(NOW)
  check('el juego fecha las llegadas con el día de verdad', g.park.today === today && g.park.lives('triceratops').every((l) => l.day === today))
  const back = reopen5(g, (o) => { for (const x of o.park.enclosures.triceratops.life) x[1] = m.monthsAfter(today, -3) })
  run5(back, 2)
  const once = back.park.enclosure('triceratops').trust
  const again = reopen5(back)
  run5(again, 2)
  check('al abrir el juego en su aniversario lo celebra, y al reabrirlo no lo repite', Math.floor(once) === LIFE.month && Math.floor(again.park.enclosure('triceratops').trust) === LIFE.month && again.park.feasting('triceratops'), `${once} · ${again.park.enclosure('triceratops').trust}`)
}

if (section('Lista 5 · 36. Guardería viva')) {
  const make = (cubs, seed = 5) => {
    const w = park5(['triceratops', 'stegosaurus', 'brachiosaurus', 'parasaurolophus', 'gallimimus', 'mosasaurus'], seed, 3)
    w.park.state.level = 5
    w.park.state.nursery = true
    for (const id of cubs) w.park.addDino(id, false, 'normal', true)
    w.settings = { ...w.settings, parkTour: false }
    w.dayNight.setOverride('day')
    w.update(0.05)
    return w
  }
  const N = m.NURSERY
  const step = (w, seconds, each) => {
    for (let i = 0; i < seconds * 20; i++) {
      for (const id of ['triceratops', 'stegosaurus', 'brachiosaurus', 'parasaurolophus', 'gallimimus']) if (w.park.enclosure(id)) w.park.enclosure(id).babyAge = Math.min(w.park.enclosure(id).babyAge, 10)
      w.park.nursery.update(0.05, w.park.walkers, false)
      for (const q of w.park.walkers) if (q.crib) {
        q.phase += 0.05
        q.timer -= 0.05
        w.park.nursery.settle(q, 0.05)
        w.park.nursery.play(q, 0.05, false)
      }
      each?.(w.park.nursery, w.park.walkers.filter((q) => q.crib))
    }
  }
  const two = make(['triceratops', 'stegosaurus'])
  let odd = 0
  step(two, 90, (n, c) => { if (n.lively || n.show > 0 || n.vet.on || c.some((q) => q.act === 'ride' || q.act === 'gaze')) odd++ })
  check('con dos crías la guardería sigue como siempre', odd === 0, String(odd))
  const sea = make(['mosasaurus', 'mosasaurus', 'mosasaurus'])
  step(sea, 5)
  check('las del mar no cuentan: juegan en su laguna', !sea.park.nursery.lively)

  const w = make(['triceratops', 'stegosaurus', 'brachiosaurus', 'parasaurolophus'])
  const n = w.park.nursery
  const plot = w.park.plots().find((q) => q.kind === 'nursery')
  const seen = { ride: 0, both: 0, gaze: 0, tilt: 0, jump: 0, out: 0, same: 0, spin: 0, puddles: new Set(), checks: 0, visits: 0, kids: 0, sleep: 0 }
  let before = n.show
  let was = null
  const lift = new Map()
  step(w, 420, (g, c) => {
    if (g.show - before > 0.05) seen.jump++
    before = g.show
    const riders = c.filter((q) => q.act === 'ride' && q.settle >= 1)
    if (riders.length) seen.ride++
    if (riders.length === 2) { seen.both++; if (riders[0].lane === riders[1].lane) seen.same++ }
    if (c.filter((q) => q.act === 'ride').length > 2) seen.same++
    if (c.some((q) => q.act === 'gaze' && Number.isNaN(q.goal))) seen.gaze++
    seen.tilt = Math.max(seen.tilt, Math.abs(g.tilt))
    for (const q of c) {
      if (q.x < plot.left || q.x > plot.right) seen.out++
      const l = g.lift(q)
      if (Math.abs(l - (lift.get(q) ?? 0)) > 6) seen.jump++
      lift.set(q, l)
      if (q.act === 'puddle' && Number.isNaN(q.goal)) seen.puddles.add(Math.round((q.x - plot.left) / (plot.right - plot.left) * 5))
    }
    if (g.vet.on && !was) seen.visits++
    was = g.vet.on
    if (g.vet.on && (g.vet.x < plot.left || g.vet.x > plot.right)) seen.out++
    if (g.vet.phase === 'check' && c.some((q) => q.act === 'checkup')) seen.checks++
  })
  check('con cuatro se anima, y lo nuevo aparece poco a poco', n.lively && n.show === 1 && seen.jump === 0, JSON.stringify([n.show, seen.jump]))
  check('suben al balancín, de una en una y de dos en dos, cada cual en su lado', seen.ride > 200 && seen.both > 60 && seen.same === 0, JSON.stringify([seen.ride, seen.both, seen.same]))
  check('el tronco sube y baja sin pasarse', seen.tilt > N.seesaw.tilt * 0.8 && seen.tilt <= N.seesaw.tilt + 1e-6, seen.tilt.toFixed(3))
  check('nadie se hunde en el suelo ni vuela: el tronco no toca la arena', N.seesaw.up - Math.sin(N.seesaw.tilt) * (N.seesaw.seat + 11) + 0.5 > 0 - N.seesaw.r, '')
  check('miran el móvil y lo hacen girar', seen.gaze > 40 && Math.abs(n.spin) > 420 * 0.2, JSON.stringify([seen.gaze, n.spin.toFixed(1)]))
  check('se reparten entre los tres charcos', seen.puddles.size >= 3, [...seen.puddles].join())
  check('el Veterinario pasa varias veces y ausculta', seen.visits >= 2 && seen.checks > 100, JSON.stringify([seen.visits, seen.checks]))
  check('nadie se sale de la guardería', seen.out === 0, String(seen.out))

  // En el juego entero: una revisión deja a la especie mejor cuidada.
  const g = make(['triceratops', 'stegosaurus', 'gallimimus'], 9)
  for (const id of ['triceratops', 'stegosaurus', 'gallimimus']) g.park.enclosure(id).welfare = 50
  const real = g.park.nursery.update.bind(g.park.nursery)
  const done = []
  g.park.nursery.update = (...a) => { const q = real(...a); if (q) done.push([q.species, g.park.enclosure(q.species).welfare]); return q }
  g.setMode('park')
  for (let i = 0; i < 60 * 10 && !done.length; i++) { g.activityPulse(1); g.update(0.1); g.events.length = 0 }
  check('cada revisión sube un poco el bienestar', done.length > 0 && g.park.enclosure(done[0][0]).welfare >= done[0][1] + N.vet.welfare - 0.1, JSON.stringify(done))
  // De noche duermen y no hay visitas nuevas.
  const night = make(['triceratops', 'stegosaurus', 'gallimimus'], 3)
  let came = 0
  for (let i = 0; i < 60 * 20; i++) { night.park.nursery.update(0.05, night.park.walkers, true); if (night.park.nursery.vet.on) came++ }
  check('de noche no hay consulta', came === 0)
  // Si crecen, todo se recoge con la misma calma y quien estaba arriba baja.
  for (const id of ['triceratops', 'stegosaurus', 'brachiosaurus', 'parasaurolophus']) w.park.enclosure(id).babyAge = N.seconds + 1
  w.park.markRosterDirty()
  let hard = 0
  let last = n.show
  for (let i = 0; i < 20 * 6; i++) { w.update(0.05); if (last - n.show > 0.05) hard++; last = n.show; w.events.length = 0 }
  check('al hacerse mayores se recoge sin golpes', n.show === 0 && !n.lively && hard === 0, JSON.stringify([n.show, hard]))
  check('la visita no se guarda en la partida', !JSON.stringify(w.serialize?.() ?? w.park.state).includes('"vet"'))
}

if (section('Lista 5 · 35. Líder natural de la manada')) {
  const { SOCIAL_LIFE } = m
  const w = park5(['maiasaura'], 76, 2)
  check('con dos no hay líder', w.park.leaderOf('maiasaura') === 0)
  w.park.addDino('maiasaura', false)
  check('con tres manda el que lleva más tiempo', w.park.leaderOf('maiasaura') === 1)
  for (let i = 0; i < 5; i++) w.park.addDino('maiasaura', false)
  w.park.enclosure('maiasaura').life[6][3] = 4
  check('o el de mayor generación', w.park.leaderOf('maiasaura') === 7)
  const herd = (id, o = {}) => {
    const v = park5([id], o.seed ?? 77, o.n ?? 5)
    v.park.enclosure(id).enrich = o.enrich ?? true
    v.park.enclosure(id).life[(o.n ?? 5) - 1][3] = 3
    v.settings = { ...v.settings, parkTour: false }
    v.weather.enabled = false
    v.weather.kind = 'clear'
    v.dayNight.setOverride('day')
    v.setMode('park')
    v.update(0.05)
    v.park.lookAt(id)
    run5(v, 3, NOW, 0.05)
    return v
  }
  const v = herd('maiasaura')
  check('el líder siempre sale, aunque no quepan todos', v.park.walkers.filter((k) => k.lead).length === 1 && v.park.walkers.find((k) => k.lead).life === 5, v.park.walkers.map((k) => k.life).join())
  for (const [id, enrich] of [['maiasaura', true], ['velociraptor', true], ['triceratops', false], ['spinosaurus', false], ['plesiosaurus', false]]) {
    let marches = 0, first = 0, order = 0, tried = 0
    const x = herd(id, { enrich, n: 4 })
    for (let k = 0; k < 12; k++) {
      for (const q of x.park.walkers) { q.act = 'none'; q.goal = NaN; q.wish = 'none'; q.care = 'none'; q.pose = 'idle'; q.timer = 1 }
      tried++
      if (!x.park.social.march(id)) { run5(x, 7, NOW, 0.05); continue }
      marches++
      const boss = x.park.walkers.find((q) => q.lead)
      const side = boss.goal > boss.x ? 1 : -1
      // Quien ya estaba más allá lo espera allí.
      const mates = x.park.walkers.filter((q) => q.act === 'follow' && (q.x - boss.goal) * side < 0)
      const goals = [boss, ...mates].map((q) => q.goal * side)
      if (goals.every((q, i) => i === 0 || q <= goals[0])) order++
      let boss1 = true
      for (let i = 0; i < 20 * 40 && boss.act === 'lead'; i++) {
        x.update(0.05)
        // Nadie llega al sitio del líder antes que él.
        if (mates.some((q) => boss.act === 'lead' && (q.x - boss.goal) * side > 0.5 && !Number.isNaN(boss.goal) && q.act === 'follow' && !Number.isNaN(q.goal))) boss1 = false
      }
      if (boss1) first++
      run5(x, 5, NOW, 0.05)
    }
    check(`${id}: el líder abre la marcha y los demás lo siguen`, marches >= 4 && order === marches && first === marches, `${marches} de ${tried}`)
  }
  let led = 0
  const y = herd('maiasaura', { seed: 78 })
  let before = false
  for (let i = 0; i < 20 * 1800; i++) { y.update(0.05); const on = y.park.walkers.some((k) => k.act === 'lead'); if (on && !before) led++; before = on }
  check('pasa solo, de vez en cuando', led >= 2 && led <= 80, `${led} en 30 min`)
  check('y con menos de tres, nunca', !herd('maiasaura', { n: 2 }).park.social.march('maiasaura') && SOCIAL_LIFE.lead < 1)
}

if (section('Lista 5 · 37. Pradera Mixta')) {
  const { canShare, sharedWidth, plotWidth, MEADOW, PARK_MAP, SPECIES_IDS, isPeacefulHerbivore, preferredHabitat, landOrder, buildMap } = m
  const pairs = SPECIES_IDS.flatMap((a) => SPECIES_IDS.filter((b) => canShare(a, b)).map((b) => [a, b]))
  check('solo conviven herbívoros tranquilos del mismo hábitat', pairs.length > 60 && pairs.every(([a, b]) => a !== b && isPeacefulHerbivore(a) && isPeacefulHerbivore(b) && preferredHabitat(a) === preferredHabitat(b)), String(pairs.length))
  check('ni carnívoros, ni voladores, ni nadadores, ni territoriales', !['trex', 'triceratops', 'pteranodon', 'mosasaurus', 'velociraptor'].some((a) => SPECIES_IDS.some((b) => canShare(a, b))))
  check('el recinto compartido siempre ocupa menos que los dos con su sendero', pairs.every(([a, b]) => { const s = sharedWidth(plotWidth(a), plotWidth(b)); return s < plotWidth(a) + plotWidth(b) && s > Math.max(plotWidth(a), plotWidth(b)) }))
  const w = park5(['parasaurolophus', 'gallimimus', 'triceratops', 'trex', 'edmontosaurus'], 7, 3)
  w.update(0.05)
  const p = w.park
  const solo = p.appeal('gallimimus')
  const others = p.appeal('triceratops')
  const long = p.worldWidth
  const fpm = p.baseFundsPerMinute()
  check('la Tableta ofrece solo a quien puede', p.meadowOptions('parasaurolophus').join() === 'gallimimus' && p.meadowOptions('triceratops').length === 0 && p.meadowOptions('edmontosaurus').length === 0)
  p.state.enclosures.gallimimus.fence = 3
  p.state.enclosures.parasaurolophus.habitat = 'plains'
  p.state.enclosures.gallimimus.habitat = 'forest'
  p.togglePin('gallimimus')
  const where = new Map(p.walkers.map((q) => [q.species + q.life, q.x]))
  check('se abre la cerca', w.joinMeadow('parasaurolophus', 'gallimimus') && p.mateOf('gallimimus') === 'parasaurolophus' && p.mateOf('parasaurolophus') === 'gallimimus')
  w.update(0.05)
  const plot = p.plotOf('gallimimus')
  check('un solo recinto para las dos, y el parque se acorta lo prometido', plot === p.plotOf('parasaurolophus') && plot.mate === 'gallimimus' && long - p.worldWidth === p.meadowSaving('parasaurolophus', 'gallimimus'), String(long - p.worldWidth))
  check('comparten la mejor cerca y el hábitat que prefieren', p.state.enclosures.parasaurolophus.fence === 3 && p.state.enclosures.parasaurolophus.habitat === 'forest')
  check('las dos siguen en exhibición, seguidas', p.exhibited().length === 5 && Math.abs(p.exhibited().indexOf('gallimimus') - p.exhibited().indexOf('parasaurolophus')) === 1)
  check('el fijado pasa a nombre del recinto', p.isPinned('parasaurolophus') && p.isPinned('gallimimus') && p.state.pinned.length === 1)
  const both = p.walkers.filter((q) => q.species === 'gallimimus' || q.species === 'parasaurolophus')
  check('todos dentro, cada especie en su mitad al empezar', both.length === where.size - p.walkers.filter((q) => q.species !== 'gallimimus' && q.species !== 'parasaurolophus').length && both.every((q) => q.x >= plot.left && q.x <= plot.right && q.left === plot.left && q.right === plot.right))
  check('Ecosistema Vivo: +10 % de atractivo a cada una y a nadie más', Math.abs(p.appeal('gallimimus') / solo - 1 - MEADOW.appeal) < 0.06 && Math.abs(p.appeal('triceratops') / others - 1) < 0.004 && p.baseFundsPerMinute() > fpm, (p.appeal('gallimimus') / solo).toFixed(3))
  p.upgradeFence('gallimimus')
  p.setHabitat('gallimimus', 'plains')
  check('una mejora de cerca o de hábitat vale para las dos', p.state.enclosures.parasaurolophus.fence === 4 && p.state.enclosures.parasaurolophus.habitat === 'plains')
  // Cámara y escena.
  let met = 0
  let mixed = 0
  let jump = 0
  let away = 0
  let last = new Map()
  let was = false
  w.setMode('park')
  w.dayNight.setOverride('day')
  w.settings = { ...w.settings, parkTour: false, weatherEnabled: false }
  for (let i = 0; i < 20 * 600; i++) {
    p.camera.set((plot.left + plot.right) / 2 - p.width / 2, p.worldWidth, p.width)
    w.activityPulse(1)
    w.update(0.05)
    const now = new Map()
    for (const q of p.walkers) if (q.left === plot.left) {
      const k = q.species + q.life
      const x = last.get(k)
      if (x !== undefined) jump = Math.max(jump, Math.abs(q.x - x))
      now.set(k, q.x)
      if (q.x < q.minX - 0.01 || q.x > q.maxX + 0.01) away++
    }
    last = now
    const g = p.walkers.filter((q) => q.act === 'greet' && q.left === plot.left && Number.isNaN(q.goal))
    const on = g.length === 2 && g[0].species !== g[1].species
    if (on && !was) { met++; if (Math.abs(g[0].x - g[1].x) < 260) mixed++ }
    was = on
  }
  check('las dos especies se acercan a olerse de vez en cuando', met >= 3 && mixed === met, `${met} en 10 min`)
  check('sin saltos ni salirse', jump < 6 && away === 0, `${jump.toFixed(2)} ${away}`)
  // Guardado.
  const again = reopen5(w, () => {})
  check('la partida lo recuerda', again.park.mateOf('gallimimus') === 'parasaurolophus')
  const bad = reopen5(w, (s) => { s.park.meadows = [['trex', 'triceratops'], ['parasaurolophus', 'gallimimus'], ['gallimimus', 'parasaurolophus'], 'x', null, [1, 2], ['parasaurolophus', 'brachiosaurus']] })
  check('lo que no vale se separa sin romper la partida', bad.park.state.meadows.length === 1 && bad.park.speciesCount === 5)
  const old = reopen5(w, (s) => { delete s.park.meadows })
  check('las partidas anteriores, cada una en su recinto', old.park.state.meadows.length === 0 && old.park.plotOf('gallimimus') !== old.park.plotOf('parasaurolophus'))
  check('se vuelve a separar cuando se quiera', w.splitMeadow('gallimimus') && p.worldWidth === long && p.plotOf('gallimimus') !== p.plotOf('parasaurolophus') && !w.splitMeadow('gallimimus'))
  w.update(0.05)
  check('y cada quien vuelve a su lado de la cerca', p.walkers.every((q) => q.crib || (q.x >= q.minX - 0.01 && q.x <= q.maxX + 0.01)))
  // Tope de praderas y parque entero.
  const full = park5(SPECIES_IDS, 3, 1)
  let n = 0
  for (const id of SPECIES_IDS) { const o = full.park.meadowOptions(id)[0]; if (o && full.park.joinMeadow(id, o)) n++ }
  const plots = full.park.plots()
  check('hasta cuatro praderas, y el plano sigue seguido y sin huecos', n === MEADOW.max && full.park.exhibited().length === SPECIES_IDS.length && plots.every((q, i) => i === 0 || q.left === plots[i - 1].right) && new Set(full.park.exhibited()).size === SPECIES_IDS.length)
  check('sin praderas, el plano es el de siempre', buildMap({ species: SPECIES_IDS, pinned: [], meadows: [], level: 1, cafe: false, shop: false, museum: false, minerals: false, honour: false, viewpoint: false, nursery: false, rnd: false, view: 1024 }).filter((q) => q.kind === 'land').map((q) => q.id).join() === landOrder(SPECIES_IDS.filter((id) => m.kindOf(id) === 'land'), []).join() && PARK_MAP.trail > 0)
}

if (section('Lista 5 · 38. Cardúmenes que se abren')) {
  const { Shoals, SHOAL_KINDS, ParkSystem, DISTRICTS: D } = m
  const w = park5(['mosasaurus', 'triceratops'], 6, 3)
  w.update(0.05)
  const plot = w.park.plots().find((q) => q.id === 'mosasaurus')
  const W = plot.right - plot.left
  const cast = w.park.walkers.filter((q) => q.species === 'mosasaurus')
  const s = new Shoals('mosasaurus')
  const lists = [s.x, s.y, s.face, s.away]
  check('hay peces y amonitas, y no pasan de los que caben en una reserva fija', s.count >= 18 && s.count <= 30 && [...s.kind].includes(SHOAL_KINDS.indexOf('ammonite')) && [...s.layer].includes(1) && [...s.layer].includes(2), String(s.count))
  const deep = m.SPECIES_IDS.filter((id) => m.PLAN_OF[id] === 'marine' && [...new Shoals(id).kind].includes(SHOAL_KINDS.indexOf('lantern')))
  check('los que bajan a cazar a lo hondo nadan entre peces linterna', deep.length >= 3 && deep.every((id) => m.ALSO_IN.twilight_deep.includes(id)), deep.join())
  let step = 0
  let out = 0
  let open = 0
  let touch = 0
  let calm = 0
  const px = new Float32Array(s.count)
  const py = new Float32Array(s.count)
  for (const q of cast) { q.lane = 0.4; q.act = 'none' }
  for (let i = 0; i < 20 * 400; i++) {
    const t = i * 0.05
    // Un nadador recorre la laguna de lado a lado; el resto, lejos.
    for (const [k, q] of cast.entries()) { q.x = k === 0 ? plot.left + 60 + (W - 120) * (0.5 + 0.5 * Math.sin(t * 0.09)) : plot.left - 5000; q.lane = 0.35 + 0.25 * Math.sin(t * 0.13) }
    s.update(plot.left, W, t, cast)
    for (let f = 0; f < s.count; f++) {
      if (i > 0) step = Math.max(step, Math.hypot(s.x[f] - px[f], s.y[f] - py[f]))
      px[f] = s.x[f]
      py[f] = s.y[f]
      if (s.x[f] < 20 || s.x[f] > W - 20 || s.y[f] < D.surface || s.y[f] > D.bed) out++
      if (s.away[f] > 6) open++
      else calm++
      const u = Math.abs(s.x[f] + plot.left - cast[0].x) / 56
      const v = Math.abs(s.y[f] - ParkSystem.swimY(cast[0], D.bodyH.large)) / 13
      if (Math.hypot(u, v) < 1) touch++
    }
  }
  check('se apartan con suavidad: nadie salta de sitio', step < 5.5, step.toFixed(2))
  check('siempre dentro del agua', out === 0, String(out))
  check('se abren al paso del nadador y luego vuelven a su sitio', open > 400 && calm > open * 2, JSON.stringify([open, calm]))
  check('casi nunca atraviesan su cuerpo', touch < s.count * 20 * 400 * 0.012, String(touch))
  check('sin crear nada por fotograma', lists.every((l, i) => l === [s.x, s.y, s.face, s.away][i]))
  const free = new Shoals('mosasaurus')
  for (let i = 0; i < 40; i++) free.update(plot.left, W, i * 0.05, [])
  check('sin nadadores cerca, cada banco va a lo suyo', free.away.every((a) => a < 3))
}

if (section('Lista 5 · 39. Halo nocturno')) {
  const { haloOf } = m
  check('el Ámbar Cristalino alumbra en ámbar', haloOf('amber_crystal', 'luminous', true) === 'amber')
  check('el Tinte Bioluminiscente, en su color, tenga o no el rasgo', haloOf('normal', 'luminous', false) === 'tint' && haloOf('albino', 'luminous', true) === 'tint')
  check('el rasgo Bioluminiscente alumbra a toda la especie', haloOf('normal', null, true) === 'trait')
  check('los demás no alumbran', haloOf('normal', null, false) === null && haloOf('albino', 'polar', false) === null)
}

if (section('Lista 5 · 40. Hoja de vida')) {
  const { LIFE, MORPH_IDS, personaOf, SPECIAL_MORPHS } = m
  const w = park5([], 79)
  const T = 'triceratops'
  w.park.newDay(20_000)
  w.park.addDino(T, true, 'normal', false, null, null, 'fern_valley')
  w.park.addDino(T, false, 'albino', false, null, null, 'magnolia_vale')
  w.park.addDino(T, false, 'normal', true, 'polar', null)
  const L = w.park.lives(T)
  check('cada uno sabe de dónde vino, cuándo y cómo es', L.length === 3 && L[0].from === 'fern_valley' && L[0].rare && L[1].from === 'magnolia_vale' && L[1].morph === 'albino' && L[2].from === 'lab' && L[2].region === 'polar' && L.every((l) => l.day === 20_000 && l.gen === 1), JSON.stringify(L.map((l) => l.from)))
  check('solo la cría es cría', w.park.cubsOf(T).join() === '3')
  const back = reopen5(w)
  check('se guarda y se recupera igual', JSON.stringify(back.park.lives(T)) === JSON.stringify(L))
  // Una partida anterior a las hojas.
  const old = reopen5(w, (o) => { for (const e of Object.values(o.park.enclosures)) delete e.life })
  const O = old.park.lives(T)
  check('las partidas de antes: una hoja por individuo, con sus aspectos', O.length === 3 && O.filter((l) => l.morph === 'albino').length === 1 && O.filter((l) => l.rare).length === 1 && O.filter((l) => l.region === 'polar').length === 1 && O.every((l) => l.from === 'before' || l.from === 'born'))
  let broke = 0
  for (const j of [...JUNK, [[1, 2, 3]], [[1e12, -5, 99, 0, 99, 99, -1, 1e9, 7]], [[2, 1], [1, 1], [2, 1]], Array.from({ length: 300 }, (_, i) => [i + 1, 5])]) {
    try {
      const g = reopen5(w, (o) => { o.park.enclosures[T].life = j })
      const rows = g.park.lives(T)
      if (rows.length !== 3 || rows.filter((l) => l.morph === 'albino').length !== 1 || new Set(rows.map((l) => l.n)).size !== 3) broke++
      g.update(0.1, NOW)
    } catch { broke++ }
  }
  check('con datos estropeados se rehace sin perder a nadie', broke === 0, `${broke}`)
  // Muchos: tope de hojas, números que no se repiten y nadie destacado olvidado.
  const big = park5([], 80)
  big.park.addDino(T, false, 'amber_crystal', false, null, null, 'fern_valley')
  for (let i = 0; i < 40; i++) big.park.addDino(T, false, 'normal', false, null, null, 'fern_valley')
  const B = big.park.lives(T)
  check('hay un tope de hojas y se conservan las que destacan', B.length === LIFE.keep && B.some((l) => l.morph === 'amber_crystal') && new Set(B.map((l) => l.n)).size === B.length && B.at(-1).n === 41)
  big.setMode('park'); run5(big, 2)
  check('un recinto muy lleno sigue funcionando', big.park.walkers.length > 0 && big.park.walkers.every((k) => k.life > 0 && k.persona === personaOf(T, k.life)))
  // Las pruebas de siempre cambian las cuentas a mano: las hojas se ponen al día.
  const e = w.park.enclosure(T)
  e.count = 6; e.morphs[SPECIAL_MORPHS.indexOf('melanistic')] = 2
  check('si cambian las cuentas, las hojas las siguen', w.park.lives(T).length === 6 && w.park.lives(T).filter((l) => l.morph === 'melanistic').length === 2)
  // Fugas contenidas: queda en la hoja del que se escapó, y no cuentan los simulacros.
  const run = (drill, won) => {
    const g = park5(['trex', T], 81, 3)
    g.setMode('park'); run5(g, 2)
    const look = { rare: false, morph: 'normal', region: null, stage: 'adult', female: false, patternSeed: 0, x: 0, homeX: 0 }
    g.park.escapee('trex', look)
    const out = g.park.walkers.find((k) => k.out)
    if (won && !drill) g.park.creditEscape('trex')
    g.park.comeHome(out.x)
    return [g.park.lives('trex').filter((l) => l.escapes > 0).map((l) => l.n).join(), String(out.life)]
  }
  const hit = run(false, true)
  check('la fuga contenida queda en la hoja del que se escapó', hit[0] === hit[1] && hit[0] !== '', hit.join(' · '))
  check('los morfos conocidos caben en una hoja', MORPH_IDS.length < 90)
}

if (section('Lista 5 · 41. Hora de Comida')) {
  const { MEAL, VISITORS } = m
  const show = (ids, n = 3, seed = 81) => {
    const w = park5(ids, seed, n)
    w.settings = { ...w.settings, weatherEnabled: false, parkTour: false }
    w.setMode('park')
    w.dayNight.setOverride('day')
    return w
  }
  const kinds = [['triceratops', 'drone'], ['mosasaurus', 'crane'], ['pteranodon', 'tray'], ['spinosaurus', 'drone']]
  for (const [id, kind] of kinds) {
    const w = show([id])
    w.park.lookAt(id, 9999)
    let first = null, eating = 0, leaps = 0, wheel = 0, off = 0, seen = 0, most = 0, last = 0
    let paid = 0, paidOut = 0
    const mult = new Set()
    for (let i = 0; i < 10 * (MEAL.first + 120); i++) {
      const before = w.park.state.tips
      const was = w.park.meals.on
      w.update(0.1, NOW + i * 100)
      const s = w.park.meals
      if (s.on && first === null) first = i / 10
      if (s.on) {
        last = i / 10
        seen++
        const p = s.plot
        if (s.x < p.left || s.x > p.right || s.kind !== kind) off++
        if (s.served) {
          const g = w.park.walkers.filter((k) => k.species === id)
          most = Math.max(most, g.filter((k) => k.act === 'feast' && Number.isNaN(k.goal) && k.pose === 'eat').length)
          eating++
          if (g.some((k) => k.act === 'leap')) leaps++
          if (g.some((k) => k.act === 'circle')) wheel++
        }
        if (w.park.state.tips > before) paid++
      } else if (was && w.park.walkers.some((k) => k.act === 'feast')) off++
    }
    check(`${id}: la primera llega a los ${MEAL.first} s y dura ${MEAL.seconds}`, first !== null && Math.abs(first - MEAL.first - MEAL.settle) < 6 && Math.abs(last - first - MEAL.seconds) < 1, `${first} → ${last}`)
    check(`${id}: se sirve dentro del recinto, y nadie se queda comiendo al recoger`, off === 0, String(off))
    check(`${id}: los animales acuden`, kind === 'drone' ? most >= 2 : kind === 'crane' ? leaps > 0 || most > 0 : wheel > 0, `${most} comiendo, ${leaps} saltos, ${wheel} en el aire`)
    check(`${id}: el público deja propina`, paid >= 1 && w.park.meals.tips > 0, `${paid} · ${w.park.meals.tips}`)
    check(`${id}: la siguiente, a los ${MEAL.every / 60} min`, w.park.state.meal.served === 1 && w.park.state.meal.wait > MEAL.every - 90 && w.park.state.meal.wait <= MEAL.every, String(w.park.state.meal.wait))
  }
  // El público se agolpa delante y paga el doble.
  const w = show(['triceratops', 'stegosaurus', 'trex', 'parasaurolophus', 'gallimimus', 'pteranodon', 'mosasaurus', 'plesiosaurus'], 2, 82)
  run5(w, 30)
  w.park.lookAt('triceratops', 9999)
  run5(w, 20)
  const plot = w.park.plots().find((p) => p.id === 'triceratops')
  w.park.meals.start(plot)
  run5(w, 14)
  const here = w.park.visitors.filter((v) => v.active)
  const front = here.filter((v) => w.park.meals.covers(v.x))
  check('el público se junta delante del recinto', here.length >= 4 && front.length >= here.length - 1, `${front.length} de ${here.length}`)
  const xs = front.map((v) => v.x).sort((a, b) => a - b)
  check('cada uno en su sitio, sin amontonarse ni en fila perfecta', xs.every((x, i) => i === 0 || x - xs[i - 1] > 5) && new Set(xs.slice(1).map((x, i) => Math.round(x - xs[i]))).size > 1, xs.map(Math.round).join())
  const tip = (meal) => {
    for (const v of w.park.visitors) { v.cooldown = 0; v.react = 0 }
    if (!meal) w.park.meals.left = 0
    const v = front[0]
    v.x = w.park.meals.x
    const before = w.park.state.tips
    for (const o of w.park.visitors) if (o !== v) o.cooldown = 99
    w.park.wow(v.x, false)
    return w.park.state.tips - before
  }
  const twice = tip(true)
  const once = tip(false)
  check('allí las propinas valen el doble', twice > 0 && Math.abs(twice - once * MEAL.tips) <= 1, `${twice} frente a ${once}`)
  // Sin mirar el Parque, espera.
  const z = show(['triceratops'], 2, 83)
  z.setMode('expedition')
  run5(z, MEAL.first + 60)
  check('si no se mira el Parque, la comida espera', !z.park.meals.on && z.park.state.meal.served === 0 && z.park.state.meal.wait === 0)
  z.setMode('park')
  run5(z, MEAL.settle + 2)
  check('y empieza al abrirlo', z.park.meals.on)
  // La cámara de paseo se queda a verlo, y la función del Oceanario espera su turno.
  const t = park5(['mosasaurus', 'triceratops', 'stegosaurus', 'trex'], 84, 2)
  t.settings = { ...t.settings, weatherEnabled: false, parkTour: true }
  t.setMode('park')
  run5(t, 20)
  t.park.state.meal.wait = 0
  let away = 0
  for (let i = 0; i < 10 * (MEAL.seconds + 10); i++) {
    t.update(0.1, NOW + i * 100)
    const s = t.park.meals
    if (s.on && s.t > 8 && (s.x < t.park.camera.x || s.x > t.park.camera.x + t.park.width)) away++
  }
  check('la cámara de paseo se queda a mirar', t.park.state.meal.served === 1 && away === 0, String(away))
  const r = reopen5(w)
  check('se guarda cuánto falta y cuántas van', r.park.state.meal.wait === w.park.state.meal.wait && r.park.state.meal.served === w.park.state.meal.served)
  check('una partida anterior empieza con la primera por llegar', reopen5(w, (o) => { delete o.park.meal }).park.state.meal.wait === MEAL.first)
  check('un valor roto no estropea nada', JUNK.every((v) => { const g = reopen5(w, (o) => { o.park.meal = v }); return g !== null && g.park.state.meal.wait >= 0 && g.park.state.meal.wait <= MEAL.every && Number.isInteger(g.park.state.meal.served) }))
  check('el número de visitantes está acotado', w.park.visitors.length === VISITORS.pool)
}

if (section('Lista 5 · 42. Visitas guiadas a pie')) {
  const { GUIDE, THEME } = m
  const herd = m.SPECIES_IDS.filter((id) => m.preferredHabitat(id) === 'forest' && !['flyer', 'swimmer'].includes(m.SPECIES[id].diet)).slice(0, 4)
  const tour = (level, o = {}) => {
    const w = park5(o.ids ?? herd, 85, 2)
    w.settings = { ...w.settings, weatherEnabled: false, parkTour: o.tour ?? false }
    w.park.state.level = level
    if (!o.ids) for (const id of herd) w.park.enclosure(id).habitat = 'forest'
    w.park.markRosterDirty()
    if (o.museum) for (const id of m.SKELETON_IDS.slice(0, 2)) w.lab.state.skeletons[id] = 31
    w.setMode('park')
    w.update(0.1, NOW)
    return w
  }
  const themed = tour(GUIDE.level)
  const heads = themed.park.plots().filter((p) => p.id !== null && themed.park.districtOf(p.id) !== null)
  check('hay Distritos Temáticos que enseñar', heads.length >= THEME.min || heads.length > 0, String(heads.length))
  const watch = (w, seconds) => {
    let on = 0, stops = 0, jump = 0, row = 0, crowd = 0, react = 0, size = 0, back = 0
    const x0 = new Map()
    for (let i = 0; i < seconds * 10; i++) {
      const g = w.park.guide
      const was = w.park.state.guided
      w.update(0.1, NOW + i * 100)
      if (!g.on) { x0.clear(); continue }
      on++
      size = g.size
      for (let k = 0; k < g.size; k++) {
        const c = g.crew[k]
        if (x0.has(k) && Math.abs(c.x - x0.get(k)) > GUIDE.walk * 1.7 * 0.1 + 0.01) jump++
        x0.set(k, c.x)
        if (c.react > 0) react++
      }
      if (w.park.state.guided > was) stops++
      if (g.talk > 0) {
        const xs = g.crew.slice(0, g.size).map((c) => c.x).sort((a, b) => a - b)
        const gaps = xs.slice(1).map((x, k) => x - xs[k])
        if (new Set(gaps.map((d) => Math.round(d * 2))).size < 2) row++
        if (gaps.some((d) => d < 4)) crowd++
        if (g.crew.slice(1, g.size).some((c) => (c.x <= g.crew[0].x ? 1 : -1) !== c.dir)) back++
      }
    }
    return { on, stops, jump, row, crowd, react, size, back }
  }
  themed.park.lookAt(heads[0].id, 9999)
  const f0 = themed.totalFunds
  const r = watch(themed, 240)
  check('el guía lleva a tres o cuatro visitantes de parada en parada', r.stops >= 1 && r.size - 1 >= GUIDE.guests[0] && r.size - 1 <= GUIDE.guests[1], JSON.stringify(r))
  check('andan a su paso, sin saltos', r.jump === 0, String(r.jump))
  check('se abren en corro mirando al guía, no en fila', r.row === 0 && r.crowd === 0 && r.back === 0, JSON.stringify(r))
  check('se asombran y dejan propina', r.react > 0 && themed.totalFunds > f0 && themed.park.state.guided === r.stops)
  const low = tour(GUIDE.level - 1)
  low.park.lookAt(heads[0].id, 9999)
  check(`antes del Nv. ${GUIDE.level} no hay visitas`, watch(low, 150).on === 0 && !m.GuidedTour.ready(low.park))
  const plain = tour(GUIDE.level, { ids: ['triceratops', 'pteranodon', 'mosasaurus'] })
  check('sin Distritos ni Museo, tampoco', !m.GuidedTour.ready(plain.park) && watch(plain, 120).on === 0)
  const mus = tour(GUIDE.level, { ids: ['triceratops', 'pteranodon', 'mosasaurus'], museum: true })
  run5(mus, 2)
  const gate = mus.park.plots().find((p) => p.kind === 'entrance')
  const look = gate.stops[2] - mus.park.width / 2
  let hit = false
  for (let i = 0; i < 1500 && !hit; i++) {
    mus.park.camera.set(look, mus.park.worldWidth, mus.park.width)
    mus.update(0.1, NOW + i * 100)
    hit = mus.park.guide.on && mus.park.guide.stopKind === 'museum' && mus.park.guide.talk > 0
  }
  check('el Museo es una parada más', hit)
  // Con la cámara de paseo no se quedan colgadas.
  const w = tour(GUIDE.level, { tour: true })
  const s = watch(w, 900)
  check('con la cámara de paseo siguen habiendo visitas y ninguna salta', s.stops >= 2 && s.jump === 0, JSON.stringify(s))
  check('se guarda cuántas paradas van', reopen5(w).park.state.guided === w.park.state.guided && JUNK.every((v) => Number.isInteger(reopen5(w, (o) => { o.park.guided = v }).park.state.guided)))
}

if (section('Lista 5 · 43. Mirador Fotográfico')) {
  const { VIEWPOINT, viewSpot, PARK_MAP, PIECE_IDS } = m
  const w = park5(['triceratops', 'stegosaurus', 'trex', 'pteranodon', 'mosasaurus'], 86, 2)
  w.settings = { ...w.settings, weatherEnabled: false, parkTour: false }
  w.setMode('park')
  w.funds = 1e6
  w.resources.wood = w.resources.stone = 900
  w.park.state.level = VIEWPOINT.level - 1
  check('pide el nivel del Parque', w.buyViewpoint() === 'locked' && !w.park.state.viewpoint)
  w.park.state.level = VIEWPOINT.level
  w.resources.wood = 1
  check('y materiales', w.buyViewpoint() === 'materials')
  w.resources.wood = 900
  run5(w, 1)
  const inc = w.park.baseFundsPerMinute()
  const f = w.funds
  check('se construye una sola vez, a su precio', w.buyViewpoint() === 'ok' && w.funds === f - VIEWPOINT.cost.funds && w.resources.wood === 900 - VIEWPOINT.cost.wood && w.buyViewpoint() === 'max')
  check('da fondos pasivos', Math.abs(w.park.baseFundsPerMinute() / inc - 1 - VIEWPOINT.funds) < 1e-9, String(w.park.baseFundsPerMinute() / inc))
  w.update(0.1, NOW)
  const plaza = w.park.plots().find((p) => p.kind === 'plaza')
  check('está en la plaza', w.park.viewX > plaza.left + 60 && w.park.viewX < plaza.right - 60, `${w.park.viewX} en ${plaza.left}–${plaza.right}`)
  // En cualquier plaza queda entre el quiosco, los puestos, los pedestales y el tiovivo.
  let clash = 0
  for (let k = 0; k < 8; k++) {
    const cafe = !!(k & 1), shop = !!(k & 2), honour = !!(k & 4)
    const W = PARK_MAP.plaza.base + (cafe ? PARK_MAP.plaza.stall : 0) + (shop ? PARK_MAP.plaza.stall : 0) + (honour ? PARK_MAP.plaza.honour : 0) + PARK_MAP.plaza.viewpoint
    const x = viewSpot(W, cafe, shop, honour)
    const near = honour ? 26 + Math.max(m.pedestalFar(W, x < W / 2 ? (cafe ? 128 : 0) : shop ? 128 : 0)) : 70 + ((x < W / 2 ? cafe : shop) ? 128 : 0)
    if (x - VIEWPOINT.half < 94 || x + VIEWPOINT.half > W - 100 || Math.abs(x - W / 2) - VIEWPOINT.half < near) clash++
  }
  check('nunca pisa lo que ya hay en la plaza', clash === 0, String(clash))
  // Posan de uno en uno y vienen más fotógrafos.
  let posed = 0, two = 0, moved = 0
  const at = new Map()
  for (let i = 0; i < 6000; i++) {
    w.park.camera.set(w.park.viewX - w.park.width / 2, w.park.worldWidth, w.park.width)
    w.update(0.1, NOW + i * 100)
    const p = w.park.visitors.filter((v) => v.active && v.pose > 0)
    if (p.length > 1) two++
    if (p.length) posed++
    for (const v of w.park.visitors) if (!p.includes(v)) at.delete(v)
    for (const v of p) { if (at.has(v) && at.get(v) !== v.x) moved++; at.set(v, v.x) }
  }
  check('el público posa, de uno en uno y sin moverse', posed > 20 && two === 0 && moved === 0, `${posed} · ${two} · ${moved}`)
  const share = (built) => {
    const v = park5(['triceratops', 'stegosaurus', 'trex'], 87, 2)
    v.park.state.viewpoint = built
    let n = 0
    for (let i = 0; i < 4000; i++) if (v.park.rollProfile() === 'photographer') n++
    return n / 4000
  }
  const plain = share(false)
  const more = share(true)
  check('atrae a más Fotógrafos', more > plain * 1.4, `${plain.toFixed(3)} → ${more.toFixed(3)}`)
  check('se guarda, y sin nivel no aparece solo', reopen5(w).park.state.viewpoint && JUNK.filter((v) => v !== true).every((v) => !reopen5(w, (o) => { o.park.viewpoint = v }).park.state.viewpoint) && !reopen5(w, (o) => { o.park.level = 1 }).park.state.viewpoint)
  check('hay piezas para los pedestales de al lado', PIECE_IDS.length > 0)
}

if (section('Lista 5 · 44. Exposición de la semana')) {
  const { EXHIBITION, CLADE_IDS, SANCTUARY, cladeOf, exhibitionClade, exhibits, featured, SKELETON_IDS, surveyFamily } = m
  const weeks = Array.from({ length: 80 }, (_, i) => exhibitionClade(2900 + i))
  let gap = 0
  for (let b = 0; b < 10; b++) {
    const first = 2900 + ((CLADE_IDS.length - (2900 % CLADE_IDS.length)) % CLADE_IDS.length) + b * CLADE_IDS.length
    if (new Set(CLADE_IDS.map((_, i) => exhibitionClade(first + i))).size !== CLADE_IDS.length) gap++
  }
  check('cada ocho semanas pasan las ocho ramas', CLADE_IDS.length === 8 && gap === 0, String(gap))
  check('nunca la misma dos semanas seguidas', weeks.every((c, i) => i === 0 || c !== weeks[i - 1]))
  check('siempre la misma en la misma semana', weeks.every((c, i) => c === exhibitionClade(2900 + i)))
  // La encuesta de la semana no ha cambiado al compartir el sorteo.
  check('la encuesta sigue dando lo de siempre', fnv(2166136261, Array.from({ length: 60 }, (_, i) => surveyFamily(2900 + i)).join()) === 3286279083, String(fnv(2166136261, Array.from({ length: 60 }, (_, i) => surveyFamily(2900 + i)).join())))
  const w = park5(['triceratops', 'styracosaurus', 'trex', 'brachiosaurus', 'pteranodon', 'mosasaurus'], 88, 2)
  w.update(1, NOW)
  run5(w, 2)
  check('con el Museo cerrado no hay exposición', w.park.exhibit === null)
  for (const id of SKELETON_IDS) w.lab.state.skeletons[id] = 31
  run5(w, 2)
  const c = w.park.exhibit
  check('al abrir el Museo, la de esta semana', c !== null && c === exhibitionClade(m.weekOfDay(w.endgame.maxDay)), String(c))
  const base = w.park.baseFundsPerMinute()
  const mine = w.park.exhibited().filter((id) => exhibits(c, id))
  const has = w.park.state.enclosures
  w.park.exhibit = null
  const none = w.park.baseFundsPerMinute()
  let sum = 0, all = 0
  for (const id of Object.keys(has)) { const a = w.park.appeal(id) * (w.park.inDemand(id) ? 1.1 : 1); all += a; if (cladeOf(id) === c) sum += a }
  const lab = SKELETON_IDS.filter((id) => cladeOf(id) === c).length
  check('los esqueletos de esa rama cuentan un cuarto más', featured(c, (id) => w.lab.complete(id)) === lab && featured(null, () => true) === 0)
  w.park.exhibit = CLADE_IDS.find((k) => Object.keys(has).some((id) => cladeOf(id) === k))
  const plus = w.park.baseFundsPerMinute()
  check('sus recintos dan más taquilla', plus > none && plus < none * (1 + EXHIBITION.bonus) + 1e-9, `${none} → ${plus} · ${mine.length} · ${base}`)
  const mult = (k) => { w.park.exhibit = k; return w.sanctuaryMult }
  const best = CLADE_IDS.find((k) => SKELETON_IDS.some((id) => cladeOf(id) === k))
  const n = SKELETON_IDS.filter((id) => cladeOf(id) === best).length
  check('y sus esqueletos también', Math.abs(mult(best) - mult(null) - EXHIBITION.bonus * n * SANCTUARY.museumFundsPerSkeleton) < 1e-9)
  // Atrasar el reloj no repite la semana.
  const DAY = 86_400_000
  w.update(1, NOW + 8 * DAY); run5(w, 2, NOW + 8 * DAY)
  const next = w.park.exhibit
  run5(w, 2, NOW)
  check('atrasar el reloj no trae la exposición anterior', next !== null && w.park.exhibit === next)
  check('quedan entre uno y siete días', w.exhibitDays >= 1 && w.exhibitDays <= 7)
  const v = reopen5(w, () => {}, NOW + 8 * DAY)
  check('al reabrir, la misma', v.park.exhibit === next, `${v.park.exhibit} · ${next}`)
}

if (section('Lista 5 · 45. Escaparate de la Tienda de Fósiles')) {
  const { SHOWCASE } = m
  const w = park5(['triceratops', 'trex'], 89, 2)
  w.park.state.shop = 2
  const mult = () => w.park.stallMult('photographer')
  const plain = mult()
  const fam = w.park.stallMult('family')
  check('sin Favorito, el escaparate de siempre', w.park.showcase === null)
  w.toggleFavorite('trex')
  check('con Favorito, luce él y la tienda deja un 10 % más', w.park.showcase === 'trex' && Math.abs(mult() / plain - 1 - SHOWCASE.tips) < 1e-9 && w.park.stallMult('family') === fam)
  w.toggleFavorite('triceratops')
  check('cambia con el Favorito', w.park.showcase === 'triceratops')
  w.park.state.shop = 0
  check('sin tienda no hay escaparate', w.park.showcase === null)
}

if (section('Lista 5 · 46. Semáforo de reservas')) {
  const { coverHours, coverLight, COVER, RESOURCES } = m
  const SUPPLY_IDS = ['forage', 'protein', 'power']
  check('las horas salen de la reserva y de lo que se gasta', coverHours(600, 10, 0) === 1 && coverHours(600, 10, 5) === 2 && coverHours(0, 3, 1) === 0 && coverHours(-4, 3, 1) === 0)
  check('si se repone lo mismo o más, no baja', coverHours(5, 2, 2) === Infinity && coverHours(0, 0, 3) === Infinity)
  check('verde, ámbar y rojo', coverLight(Infinity) === 'ok' && coverLight(COVER.ok) === 'ok' && coverLight(COVER.ok - 0.01) === 'low' && coverLight(COVER.low - 0.01) === 'out' && coverLight(0) === 'out')
  const w = park5(['triceratops', 'trex', 'brachiosaurus', 'stegosaurus', 'allosaurus', 'mosasaurus', 'parasaurolophus', 'ankylosaurus'], 90, 6)
  w.park.state.autoRestock = false
  w.settings = { ...w.settings, weatherEnabled: false }
  for (const k of SUPPLY_IDS) w.park.state.supplies[k] = w.park.supplyCap
  let wrong = 0, falling = 0
  for (const k of SUPPLY_IDS) {
    const h = w.supplyHours(k)
    if (h === Infinity) continue
    falling++
    const before = w.park.state.supplies[k]
    const r = w.park.supplyRate(k)
    if (Math.abs(before / ((r.use - r.prod) * 60) - h) > 1e-9) wrong++
  }
  check('la previsión del Parque cuadra con su gasto', falling > 0 && wrong === 0, `${falling} · ${wrong}`)
  // Se cumple de verdad: a mitad de lo previsto queda la mitad.
  const k = SUPPLY_IDS.find((s) => w.supplyHours(s) !== Infinity)
  w.update(0.1, NOW)
  const rate = w.park.supplyRate(k)
  const start = (w.park.state.supplies[k] = Math.max(2, (rate.use - rate.prod) * 240))
  const h = w.supplyHours(k)
  run5(w, 120)
  const gone = (start - w.park.state.supplies[k]) / start
  check('y se cumple con el paso del tiempo', Math.abs(gone - 120 / (h * 3600)) < 0.12 * (120 / (h * 3600)) + 0.01, `${h.toFixed(3)} h · ${(gone * 100).toFixed(1)} %`)
  w.resources.rations = 60
  check('las raciones, al ritmo al que come el equipo', Math.abs(w.rationHours() - (60 * RESOURCES.eatEvery * (1 + w.crewFx.thrift)) / 3600) < 1e-9 && w.rationHours() > 0)
  w.resources.rations = 0
  check('sin raciones, agotado', w.rationHours() === 0 && coverLight(w.rationHours()) === 'out')
}

if (section('Lista 5 · 47. Lote Especial de Excedentes')) {
  const { surplusLot, offersFor, SURPLUS, BARTER, docked, SKELETON_IDS, INCLUSION_IDS } = m
  const rich = { wood: 4000, stone: 1000, dna: 0, piece: true, inclusion: true }
  const lots = Array.from({ length: 4000 }, (_, i) => surplusLot(i, 2, rich))
  const some = lots.filter(Boolean)
  check('algunos barcos lo traen, no todos', Math.abs(some.length / lots.length - SURPLUS.chance) < 0.03, (some.length / lots.length).toFixed(3))
  check('pide lo que más sobra y nunca más de lo que hay', some.every((o) => o.give.good === 'wood' && o.give.n > 0 && o.give.n <= rich.wood && Number.isInteger(o.give.n)))
  const pieces = some.filter((o) => o.get.good === 'piece').length / some.length
  check('casi siempre una pieza; a veces, una inclusión', Math.abs(pieces - SURPLUS.piece) < 0.04, pieces.toFixed(3))
  check('es siempre el mismo para el mismo barco', lots.every((o, i) => JSON.stringify(o) === JSON.stringify(surplusLot(i, 2, rich))))
  check('sin excedentes, no hay lote', Array.from({ length: 400 }, (_, i) => surplusLot(i, 1, { wood: 200, stone: 300, dna: 50, piece: true, inclusion: true })).every((o) => o === null))
  check('ofrece lo que falta', Array.from({ length: 400 }, (_, i) => surplusLot(i, 2, { ...rich, piece: false })).every((o) => o === null || o.get.good === 'inclusion') && Array.from({ length: 400 }, (_, i) => surplusLot(i, 2, { ...rich, piece: false, inclusion: false })).every((o) => o === null))
  const w = park5(['triceratops'], 91, 2)
  w.settings = { ...w.settings, weatherEnabled: false }
  w.resources.wood = 5000; w.resources.stone = 300; w.funds = 1e7
  // Se busca un barco que lo traiga.
  let now = NOW
  let found = false
  for (let i = 0; i < 30 && !found; i++) {
    now += BARTER.rotateMs
    w.works.barter.lastSeen = 0
    w.resources.wood = 5000
    w.awayMs = 0
    m.tickBarter(w.works.barter, 0, 1, 0)
    w.works.barter.block = Math.floor(now / BARTER.rotateMs) - 1
    for (let k = 0; k < 25; k++) w.update(0.05, now + k * 50)
    found = w.works.barter.lot !== null
  }
  const b = w.works.barter
  check('llega con el barco, como cuarto trueque', found && w.barterOffers.length === BARTER.slots + 1 && JSON.stringify(w.barterOffers.slice(0, 3)) === JSON.stringify(offersFor(b.block, b.park, b.income)), JSON.stringify(b))
  const o = w.barterOffers[3]
  const bits = () => SKELETON_IDS.reduce((n, id) => n + w.lab.pieces(id), 0) + w.lab.inclusionCount
  const had = bits()
  const wood = w.resources.wood
  check('se cambia una sola vez: material por pieza', w.trade(3) && w.resources.wood === wood - o.give.n && bits() === had + 1 && !w.trade(3) && bits() === had + 1, `${o.give.n} · ${bits() - had}`)
  check('el barco no zarpa hasta hacer los otros tres', docked(b))
  b.taken = 15
  check('y zarpa con los cuatro', !docked(b))
  b.taken = 7
  check('con el lote por cambiar, sigue en el muelle', docked(b) && w.barterBlock(3) === null)
  w.resources.wood = 0
  check('sin material no hay trato', w.barterBlock(3) === 'short' && !w.trade(3))
  w.resources.wood = 9e4
  for (const id of SKELETON_IDS) w.lab.state.skeletons[id] = 31
  w.lab.state.inclusions = (1 << INCLUSION_IDS.length) - 1
  check('con todo completo no se lleva nada a cambio de nada', !w.trade(3) && w.resources.wood === 9e4)
  // ADN: solo el de genomas completos, nunca el del objetivo.
  const g = park5(['triceratops', 'trex'], 92, 2)
  g.genome.purity = (id) => (id === 'triceratops' || id === 'trex' ? 100 : 40)
  g.incubator.state.dna.triceratops = 300
  g.incubator.state.dna.trex = 200
  g.incubator.state.dna.stegosaurus = 500
  g.lab.state.target = 'trex'
  g.works.barter.block = 5
  g.works.barter.lot = { give: { good: 'dna', n: 90 }, get: { good: 'piece', n: 1 } }
  check('el ADN que sobra es el de genomas completos', g.trade(3) && g.incubator.state.dna.triceratops === 210 && g.incubator.state.dna.trex === 200 && g.incubator.state.dna.stegosaurus === 500, JSON.stringify([g.incubator.state.dna.triceratops, g.incubator.state.dna.trex]))
  const r = reopen5(g)
  check('el lote se guarda con el barco', JSON.stringify(r.works.barter.lot) === JSON.stringify(g.works.barter.lot) && r.works.barter.taken === 8)
  check('una partida anterior sigue con sus tres', (() => { const v = reopen5(g, (s) => { delete s.works.barter.lot; s.works.barter.taken = 15 }); return v.works.barter.lot === null && v.works.barter.taken === 7 })())
  check('un lote roto se descarta', [...JUNK, { give: { good: 'funds', n: 5 }, get: { good: 'piece' } }, { give: { good: 'wood', n: -5 }, get: { good: 'piece' } }, { give: { good: 'wood', n: 5 }, get: { good: 'amber' } }].every((v) => reopen5(g, (s) => { s.works.barter.lot = v }).works.barter.lot === null))
}

if (section('Lista 5 · 48. Objetivo sorpresa de los inspectores')) {
  const { InspectionSystem, SURPRISES, SURPRISE, INSPECTION, CLINIC } = m
  const trees = m.SPECIES_IDS.filter((id) => m.preferredHabitat(id) === 'forest' && !['flyer', 'swimmer'].includes(m.SPECIES[id].diet)).slice(0, 4)
  const w = park5([...trees, 'pteranodon', 'mosasaurus'], 93, 2)
  for (const id of trees) w.park.enclosure(id).habitat = 'forest'
  w.park.markRosterDirty()
  w.settings = { ...w.settings, weatherEnabled: false, parkTour: false }
  w.park.state.level = 6
  w.setMode('park')
  run5(w, 1)
  const themed = w.park.plots().some((p) => p.id !== null && w.park.districtOf(p.id) !== null)
  w.park.state.clinic = w.park.state.nursery = true
  w.park.markRosterDirty()
  run5(w, 1)
  const of = (d) => InspectionSystem.surpriseOf(d, w.park)
  const got = new Set(Array.from({ length: 60 }, (_, i) => of(20000 + i)))
  check('sale de lo que el Parque puede enseñar', got.size === (themed ? 3 : 2) && [...got].every((g) => SURPRISES.includes(g)), [...got].join())
  check('el mismo todo el día', Array.from({ length: 60 }, (_, i) => of(20000 + i) === of(20000 + i)).every(Boolean))
  const bare = park5(['triceratops', 'pteranodon', 'mosasaurus'], 94, 2)
  bare.update(0.1, NOW)
  check('sin nada de eso, no piden nada', InspectionSystem.surpriseOf(20000, bare.park) === null)
  // Solo miércoles y sábados; la visita por contratos no lo trae.
  const fresh = () => { const i = new InspectionSystem(w.rng ?? Math.random); return i }
  const by = [0, 1, 2, 3, 4, 5, 6].map((d) => { const i = fresh(); i.check(20000 + d, d, 0, w.park); return i.active ? i.surprise !== null : null })
  check('miércoles y sábados', by.map((v, d) => (v ? d : -1)).filter((d) => d >= 0).join() === '2,5', by.join())
  const c = fresh()
  c.check(20003, 3, INSPECTION.contracts ?? 3, w.park)
  check('si vienen por los contratos, no hay objetivo', c.surprise === null)
  for (const goal of ['vaccine', 'nursery', ...(themed ? ['district'] : [])]) {
    w.inspection.start(w.park, goal)
    w.park.state.enclosures.pteranodon.vaccine = 0
    for (const e of Object.values(w.park.state.enclosures)) e.vaccine = 0
    const medals = w.contracts.state.medals
    if (goal === 'vaccine') {
      check('sin ningún recinto vacunado, no hay adónde llevarlos', !w.goToSurprise())
      w.park.state.enclosures.pteranodon.vaccine = CLINIC.vaccineHours ? CLINIC.vaccineHours * 3600 : 9999
    }
    const x = InspectionSystem.where(goal, w.park)
    const far = w.park.plots().find((p) => p.id !== null && Math.abs((p.left + p.right) / 2 - x) > w.park.width && !InspectionSystem.shows(goal, w.park, (p.left + p.right) / 2))
    if (far) {
      w.park.camera.set((far.left + far.right) / 2 - w.park.width / 2, w.park.worldWidth, w.park.width)
      w.park.watch((far.left + far.right) / 2, 999)
      run5(w, 6)
      check(`${goal}: si no lo ven, no cuenta`, !w.inspection.met || far === undefined)
    }
    check(`${goal}: se les puede llevar`, w.goToSurprise())
    let s = 0
    for (; s < 600 && !w.inspection.met && w.inspection.active; s++) w.update(0.1, NOW + s * 100)
    check(`${goal}: al verlo, ${SURPRISE.medals} Medallas`, w.inspection.met && w.contracts.state.medals === medals + SURPRISE.medals, `${s / 10} s · ${w.contracts.state.medals - medals}`)
    run5(w, 5)
    check(`${goal}: solo una vez`, w.contracts.state.medals === medals + SURPRISE.medals)
    w.inspection.left = 0
  }
}

if (section('Lista 5 · 49. Estilos del Parque')) {
  const { STYLE_IDS, styleGoal, styleUnlocked, COSMETICS, cosmeticMask, PAINT_IDS, PHOTO_FRAME_IDS, newLivery, parseLivery } = m
  const w = park5(['triceratops'], 95, 2)
  const a = w.endgame.archive
  check('cuatro estilos, y la madera viene de serie', STYLE_IDS.length === 4 && newLivery().style === 'timber' && styleUnlocked('timber', a) && STYLE_IDS.slice(1).every((id) => !styleUnlocked(id, a)))
  w.setStyle('amber')
  check('no se puede poner lo que no se ha ganado', w.livery.style === 'timber')
  const goal = { canyon: { kills: COSMETICS.style.canyon }, steel: { focusSeconds: COSMETICS.style.steel * 3600 }, amber: { skeletons: COSMETICS.style.amber } }
  let bits = 0
  for (const [id, set] of Object.entries(goal)) {
    const before = cosmeticMask(a)
    Object.assign(a, set)
    const fresh = cosmeticMask(a) & ~before
    if (fresh & (1 << (STYLE_IDS.indexOf(id) + PAINT_IDS.length + PHOTO_FRAME_IDS.length))) bits++
    w.setStyle(id)
    check(`${id}: se gana con su meta`, styleUnlocked(id, a) && styleGoal(id, a).have >= styleGoal(id, a).need && w.livery.style === id)
  }
  check('cada uno avisa al ganarse', bits === 3 && PAINT_IDS.length + PHOTO_FRAME_IDS.length + STYLE_IDS.length <= 31)
  const r = reopen5(w)
  check('se guarda', r.livery.style === 'amber')
  check('lo roto o lo no ganado vuelve a la madera', JUNK.every((v) => parseLivery({ style: v }).style === 'timber') && reopen5(w, (o) => { o.livery.style = 'steel'; o.endgame.archive.focusSeconds = 0 }).livery.style === 'timber')
}

if (section('Lista 5 · 50. Puertas Abiertas')) {
  const { OPEN_DAYS, VISITORS, LIMITS } = m
  const w = park5(['triceratops', 'stegosaurus', 'trex', 'pteranodon', 'mosasaurus', 'gallimimus'], 96, 2)
  w.settings = { ...w.settings, weatherEnabled: false, parkTour: false }
  w.setMode('park')
  w.funds = 1e9
  w.resources.wood = w.resources.stone = 9000
  // La partida de prueba abre de golpe varios capítulos: se deja pasar esa fiesta.
  run5(w, 3)
  w.park.state.openDoors = 0
  for (const v of w.park.visitors) v.active = false
  const most = (seconds) => { let n = 0; for (let i = 0; i < seconds * 10; i++) { w.update(0.1, NOW + i * 100); n = Math.max(n, w.park.visitors.filter((v) => v.active).length) } return n }
  const usual = most(90)
  check('sin fiesta, los de siempre', !w.park.isOpenDay && usual <= VISITORS.max, String(usual))
  check('subir de nivel el Parque abre las puertas', w.upgradePark() === 'ok' && w.park.state.openDoors === OPEN_DAYS.seconds)
  const rise = []
  for (let i = 0; i < 40; i++) { w.update(0.1, NOW + i * 100); rise.push(w.park.openLevel) }
  check('las guirnaldas entran poco a poco', rise[0] < 0.1 && rise.at(-1) === 1 && rise.every((v, i) => i === 0 || (v >= rise[i - 1] && v - rise[i - 1] < 0.1)))
  const late = [200, 20, OPEN_DAYS.fade * 0.4].map((s) => { w.park.state.openDoors = s; const was = w.park.openLevel; w.park.openDoors(); return Math.abs(w.park.openLevel - was) < 1e-9 && w.park.state.openDoors >= OPEN_DAYS.seconds - OPEN_DAYS.fade })
  check('otra fiesta a medias la alarga sin que se descuelguen', late.every(Boolean), late.join())
  const want = Math.min(VISITORS.pool, Math.ceil(Math.min(VISITORS.max, VISITORS.base + VISITORS.perStar * w.parkStep.stars) * OPEN_DAYS.visitors))
  const party = most(120)
  check('vienen la mitad más, sin pasar del cupo', party > usual && party <= want && want <= VISITORS.pool, `${usual} → ${party} de ${want}`)
  w.setMode('expedition')
  const left = w.park.state.openDoors
  run5(w, 60)
  check('solo corre con el Parque a la vista', w.park.state.openDoors === left)
  w.setMode('park')
  run5(w, left + 2)
  check('se acaba sola', !w.park.isOpenDay)
  run5(w, 60)
  check('y el público vuelve a lo de siempre', w.park.visitors.filter((v) => v.active).length <= Math.min(VISITORS.max, VISITORS.base + VISITORS.perStar * w.parkStep.stars) + 1)
  const ch = park5(['triceratops', 'stegosaurus', 'trex'], 97, 2)
  ch.update(0.1, NOW)
  ch.atlas.advanceChronicle = () => 2
  ch.checkChronicle()
  check('abrir un capítulo de la Crónica también', ch.park.isOpenDay)
  const empty = newWorld(98)
  empty.skipOnboarding?.()
  empty.openDoors()
  check('sin animales no hay a quién abrir', !empty.park.isOpenDay)
  check('se guarda lo que queda', reopen5(ch).park.state.openDoors === ch.park.state.openDoors && JUNK.every((v) => { const s = reopen5(ch, (o) => { o.park.openDoors = v }).park.state.openDoors; return s >= 0 && s <= OPEN_DAYS.seconds }))
  check('las partículas siguen acotadas', w.particles.items === undefined || w.particles.items.length <= LIMITS.particles)
}

if (section('Lista 5 · 51. Secuenciador de ADN')) {
  // Lo que cuenta la hélice: lo leído del genoma, con las tres marcas donde se abren los huecos de rasgo.
  const w = newWorld(51)
  const id = 'triceratops'
  const marks = [m.GENOME.slot1, m.GENOME.slot2, m.GENOME.slot3]
  check('tres marcas en orden, la última al completarla', marks.join() === '50,75,100')
  check('sin muestras, vacía y sin huecos', w.genome.purity(id) === 0 && w.genome.slots(id) === 0)
  let last = 0, down = 0
  const opened = []
  for (let i = 0; i < 4000 && w.genome.purity(id) < 100; i++) {
    const before = w.genome.slots(id)
    w.genome.addDna(id, 1)
    const p = w.genome.purity(id)
    if (p < last || p > 100) down++
    if (w.genome.slots(id) > before) opened.push([last, p])
    last = p
  }
  check('con cada muestra crece y nunca pasa de cien', down === 0 && last === 100, `${last}`)
  check('cada hueco se abre justo al llegar a su marca', opened.length === 3 && opened.every(([a, b], i) => a < marks[i] && b >= marks[i]), JSON.stringify(opened))
  // El dibujo: una tira de fotogramas que da la vuelta entera, encendida o por leer.
  const paper = paperCanvas()
  const sheet = (sp, lit) => paper.run(() => { const c = m.helixSheet(sp, lit); return { w: c.width, h: c.height, d: c.getImageData().data } })
  const cell = m.HELIX_W * m.HELIX_H * 4
  const frame = (s, f) => s.d.subarray(f * cell, (f + 1) * cell)
  const far = (a, b) => { let n = 0; for (let i = 0; i < a.length; i += 4) if (Math.abs(a[i] - b[i]) + Math.abs(a[i + 1] - b[i + 1]) + Math.abs(a[i + 2] - b[i + 2]) + Math.abs(a[i + 3] - b[i + 3]) > 24) n++; return n }
  const lit = sheet(id, true), dim = sheet(id, false)
  check('una tira de veinte fotogramas', lit.w === m.HELIX_W && lit.h === m.HELIX_H * m.HELIX_FRAMES && dim.h === lit.h)
  const steps = Array.from({ length: m.HELIX_FRAMES }, (_, f) => far(frame(lit, f), frame(lit, (f + 1) % m.HELIX_FRAMES)))
  check('gira sin parones, y del último al primero no hay salto', Math.min(...steps) > 0 && steps.at(-1) <= Math.max(...steps.slice(0, -1)) * 1.15, steps.join(' '))
  const glow = (s) => { let t = 0, n = 0; for (let i = 0; i < s.d.length; i += 4) if (s.d[i + 3] > 0) { t += s.d[i] + s.d[i + 1] + s.d[i + 2]; n++ } return t / n }
  check('la parte leída brilla más que la que falta', glow(lit) > glow(dim) * 1.5, `${glow(lit).toFixed(0)} y ${glow(dim).toFixed(0)}`)
  const homes = [...new Set(m.SPECIES_IDS.map((x) => m.SPECIES[x].biome))]
  const prints = homes.map((b) => { const s = sheet(m.SPECIES_IDS.find((x) => m.SPECIES[x].biome === b), true); let h = 0; for (let i = 0; i < cell; i += 5) h = Math.imul(h ^ s.d[i], 16777619) >>> 0; return h })
  check('cada isla tiene los suyos', homes.length === 9 && new Set(prints).size === homes.length, `${homes.length} islas con especies propias`)
}

if (section('Lista 5 · 52. Repetidos y Suero de Adaptación')) {
  const { SPARES, LAB, MORPHS, FEVER, SKELETON_IDS, INCLUSION_IDS, REGION_IDS, LabSystem, newLabState } = m
  const lab = () => new LabSystem(newLabState(), rngOf(3))
  const L = lab()
  check('con la colección vacía no se repite nada', L.spareChance('bones') === 0 && L.spareChance('amber') === 0 && Array.from({ length: 200 }, () => L.repeat('bones', 7)).every((v) => !v) && L.spares === 0)
  for (const id of SKELETON_IDS.slice(0, 5)) L.state.skeletons[id] = 31
  const half = L.spareChance('bones')
  const rolls = 4000
  let n = 0
  for (let i = 0; i < rolls; i++) if (L.repeat('bones', 7)) n++
  check('a media colección, la mitad de la probabilidad máxima', Math.abs(half - SPARES.chance / 2) < 1e-9 && Math.abs(n / rolls - half) < 0.03, (n / rolls).toFixed(3))
  for (const id of SKELETON_IDS) L.state.skeletons[id] = 31
  L.state.inclusions = (1 << INCLUSION_IDS.length) - 1
  check('con todo reunido, cada hallazgo trae un repetido', L.repeat('bones', 7) && L.repeat('amber', 7) && L.state.spareAmber === 1)
  check('la suerte de los repetidos no gasta la del juego', (() => { let calls = 0; const q = new LabSystem(newLabState(), () => { calls++; return 0.5 }); for (let i = 0; i < 50; i++) q.repeat('bones', 9); return calls === 0 })())
  check('nunca pasan del tope', (() => { for (let i = 0; i < SPARES.max * 2; i++) L.repeat('bones', 7); return L.state.spareBones === SPARES.max })())
  // Tallar y preparar sueros en el juego.
  const w = park5(['triceratops'], 131)
  check('sin repetidos no se talla ni se prepara nada', !w.carveSpare() && !w.brewSerum() && w.expedition.state.amberShards === 0)
  w.lab.state.spareAmber = 2; w.lab.state.spareBones = 5
  check('tallar uno da esquirlas, primero las inclusiones', w.carveSpare() && w.lab.state.spareAmber === 1 && w.lab.state.spareBones === 5 && w.expedition.state.amberShards === SPARES.shards)
  w.expedition.state.amberShards = FEVER.shardsPerEgg - SPARES.shards
  const eggs = () => (w.incubator.current ? 1 : 0) + w.incubator.state.queue.length
  const dna = () => Object.values(w.incubator.state.dna).reduce((a, b) => a + b, 0)
  const before = eggs() + dna()
  check('con las que piden, sale el Huevo de Ámbar', w.carveSpare() && w.expedition.state.amberShards === 0 && eggs() + dna() > before)
  check('el suero gasta tres, primero los huesos', w.brewSerum() && w.lab.state.serum === 1 && w.lab.state.spareBones === 2 && w.lab.state.spareAmber === 0 && !w.brewSerum())
  w.lab.state.spareBones = 999
  for (let i = 0; i < 20; i++) w.brewSerum()
  check('como mucho cinco sueros', w.lab.state.serum === SPARES.serumMax && w.lab.state.spareBones === 999 - SPARES.serum * (SPARES.serumMax - 1))
  // El suero sube la adaptación del siguiente huevo que pueda adaptarse, y solo se gasta en él.
  const born = (serum) => {
    let got = 0, spent = 0
    for (let i = 0; i < 400; i++) {
      const v = park5([], 1000 + i)
      v.incubator.state.queue = []
      v.lab.state.serum = serum
      const id = m.SPECIES_IDS.find((s) => m.regionFor(s, 'frost_plateau') !== null)
      v.lab.state.chamber = 'frost_plateau'
      v.incubator.addAmberEgg(id)
      v.handleIncubator(v.incubator.boost(1))
      if (v.park.enclosure(id)?.regions.some((k) => k > 0)) got++
      spent += serum - v.lab.state.serum
    }
    return [got / 400, spent]
  }
  const [plain, none] = born(0)
  const [with1, spent] = born(1)
  check('sin suero, la adaptación de siempre', Math.abs(plain - MORPHS.regionChance) < 0.05 && none === 0, plain.toFixed(3))
  check('con suero, quince puntos más, y se gasta uno por huevo', Math.abs(with1 - MORPHS.regionChance - SPARES.region) < 0.06 && spent === 400, `${with1.toFixed(3)} · ${spent}`)
  const q = park5([], 77)
  q.incubator.state.queue = []
  q.lab.state.serum = 2; q.lab.state.chamber = null
  q.incubator.addAmberEgg('triceratops'); q.handleIncubator(q.incubator.boost(1))
  check('en un huevo que no puede adaptarse, el suero se queda', q.lab.state.serum === 2 && q.park.enclosure('triceratops')?.count === 1)
  const r = reopen5(w).lab.state
  check('se guarda, y lo estropeado no rompe nada', r.serum === 5 && r.spareBones === w.lab.state.spareBones && JUNK.every((x) => { const s = reopen5(w, (o) => { o.lab.serum = x; o.lab.spareAmber = x; o.lab.rolls = x })?.lab.state; return s && s.serum >= 0 && s.serum <= SPARES.serumMax && Number.isInteger(s.spareAmber) && Number.isInteger(s.rolls) }))
  check('una partida anterior empieza sin repetidos', (() => { const s = reopen5(w, (o) => { for (const k of ['serum', 'spareAmber', 'spareBones', 'rolls']) delete o.lab[k] }).lab.state; return s.serum + s.spareAmber + s.spareBones + s.rolls === 0 })())
  void REGION_IDS; void LAB
}

if (section('Lista 5 · 53. Guía de búsqueda de piezas')) {
  const { SKELETON_IDS, PLAYABLE_BIOMES, LAB, LabSystem, newLabState, livesIn, SPECIES, PIECE_GUIDE, MineField, islandOf, buriedAt } = m
  const w = park5([], 141)
  const seed = w.expedition.state.seed
  check('cada esqueleto tiene una isla donde buscarlo, y es de las suyas', SKELETON_IDS.every((id) => { const b = w.pieceHome(id); return b !== null && livesIn(SPECIES[id], b) }))
  const all = SKELETON_IDS.flatMap((id) => PLAYABLE_BIOMES.map((b) => [id, b, w.pieceLeads(id, b)]))
  check('siempre hay al menos un sitio, de más a menos probable', all.every(([, , l]) => l.length >= 1 && l.length <= 3 && l.every((x, i) => x.chance > 0 && x.chance <= 1 && (i === 0 || x.chance <= l[i - 1].chance))))
  check('lo enterrado se señala en su nivel de verdad', all.filter(([, , l]) => l[0].source === 'buried').every(([id, b, l]) => new MineField(b, m.newMineIsle(islandOf(b, seed).seed)).bones.some((x) => x.id === id && x.gallery === l[0].gallery)) && all.some(([, , l]) => l[0].source === 'buried'))
  // Las probabilidades que se enseñan son las que salen.
  const biome = 'fern_valley'
  const count = Object.fromEntries(SKELETON_IDS.map((id) => [id, 0]))
  const N = 6000
  for (let i = 0; i < N; i++) { const L = new LabSystem(newLabState(), rngOf(i + 1)); count[L.dropPiece(biome).skeleton]++ }
  const L = new LabSystem(newLabState(), rngOf(1))
  const worst = Math.max(...SKELETON_IDS.map((id) => Math.abs(count[id] / N - L.pieceShare(id, biome))))
  check('lo que promete es lo que sale', worst < 0.025 && Math.abs(SKELETON_IDS.reduce((a, id) => a + L.pieceShare(id, biome), 0) - 1) < 1e-9, worst.toFixed(3))
  const local = SKELETON_IDS.find((id) => livesIn(SPECIES[id], biome)), far = SKELETON_IDS.find((id) => !livesIn(SPECIES[id], biome))
  check('en su isla sale cuatro veces más', Math.abs(L.pieceShare(local, biome) / L.pieceShare(far, biome) - PIECE_GUIDE.home) < 1e-9)
  check('uno completo no tiene guía ni vuelve a salir', (() => { w.lab.state.skeletons[local] = 31; return w.pieceLeads(local, biome).length === 0 && w.lab.pieceShare(local, biome) === 0 })())
  check('desenterrar un esqueleto da siempre piezas suyas', (() => { const Q = new LabSystem(newLabState(), rngOf(5)); return Array.from({ length: 5 }, () => Q.dropPiece(biome, far)).every((d) => d.skeleton === far) && Q.complete(far) && Q.dropPiece(biome, far).skeleton !== far })())
  check('con todos completos no hay pieza', (() => { const Q = new LabSystem(newLabState(), rngOf(5)); for (const id of SKELETON_IDS) Q.state.skeletons[id] = 31; return Q.dropPiece(biome) === null })())
  check('un esqueleto ya desenterrado deja de señalarse', (() => {
    const [id, b, l] = all.find(([, , x]) => x[0].source === 'buried')
    const isle = m.newMineIsle(islandOf(b, seed).seed)
    const f = new MineField(b, isle)
    const own = f.bones.filter((x) => x.id === id)
    const first = buriedAt(id, b, seed, isle)
    for (const x of own) for (let dy = 0; dy < m.MINE.bones.h; dy++) for (let dx = 0; dx < m.MINE.bones.w; dx++) { if (!f.open(x.c + dx, x.r + dy)) f.dig(m.mineIndex(x.c + dx, x.r + dy)) }
    return first === l[0].gallery && buriedAt(id, b, seed, isle) === -1 && buriedAt(id, b, seed, undefined) === first
  })())
  void LAB
}

if (section('Lista 5 · 54. Pregunta del día')) {
  const { quizFor, quizAnswer, QUIZ_KINDS, QUIZ, PALEO_FACTS, PLANTS, isDinosaur, DailyQuizSystem, SPECIES_IDS } = m
  const pool = SPECIES_IDS.slice(0, 20)
  const cards = Array.from({ length: 1500 }, (_, i) => quizFor(i + 1, 2024, pool))
  check('siempre hay pregunta, con tres opciones y una sola buena', cards.every((c) => c.options.length === QUIZ.options && new Set(c.options).size === QUIZ.options && quizAnswer(c.kind, c.about, c.options) >= 0))
  const kinds = QUIZ_KINDS.map((k) => cards.filter((c) => c.kind === k).length)
  check('salen los nueve tipos por igual', Math.min(...kinds) > 150, kinds.join(' '))
  check('la respuesta no cae siempre en el mismo sitio', [0, 1, 2].every((i) => { const n = cards.filter((c) => quizAnswer(c.kind, c.about, c.options) === i).length; return n > 400 && n < 600 }))
  check('la misma para el mismo mundo y día; otra en otro mundo', JSON.stringify(quizFor(9, 5, pool)) === JSON.stringify(quizFor(9, 5, pool)) && Array.from({ length: 40 }, (_, i) => JSON.stringify(quizFor(i + 1, 5, pool)) !== JSON.stringify(quizFor(i + 1, 6, pool))).filter(Boolean).length > 35)
  check('pregunta por lo que ya se conoce', cards.every((c) => c.about === null || pool.includes(c.about)))
  check('la respuesta sale de los datos reales', cards.every((c) => {
    const a = c.options[quizAnswer(c.kind, c.about, c.options)]
    const rest = c.options.filter((o) => o !== a)
    if (c.kind === 'heavier') return rest.every((o) => PALEO_FACTS[a].kg[0] > PALEO_FACTS[o].kg[1])
    if (c.kind === 'older') return rest.every((o) => PALEO_FACTS[a].ma[1] > PALEO_FACTS[o].ma[0])
    if (c.kind === 'country') return PALEO_FACTS[c.about].at.includes(a) && rest.every((o) => !PALEO_FACTS[c.about].at.includes(o))
    if (c.kind === 'notDino') return !isDinosaur(a) && rest.every(isDinosaur)
    if (c.kind === 'plant') return PLANTS[a].ma[1] === 0 && rest.every((o) => PLANTS[o].ma[1] > 0)
    return true
  }))
  const w = park5(['triceratops'], 151)
  run5(w, 2)
  const card = w.quiz.state.card
  check('la del día aparece sola y espera', card !== null && w.quiz.open && w.quiz.state.total === 0)
  const good = quizAnswer(card.kind, card.about, card.options)
  const bad = reopen5(w)
  const fossils = bad.contracts.state.fossils
  check('fallar no quita nada y enseña la respuesta', bad.answerQuiz((good + 1) % 3) === 'wrong' && bad.contracts.state.fossils === fossils && !bad.quiz.open && bad.quiz.state.right === 0 && bad.quiz.state.total === 1)
  check('solo se contesta una vez', bad.answerQuiz(good) === null && w.answerQuiz(7) === null && w.answerQuiz(-1) === null && w.answerQuiz(0.5) === null)
  // Con huevo en la incubadora: empujón en el momento.
  w.incubator.state.queue = []
  w.incubator.addAmberEgg('triceratops')
  const p0 = w.incubator.currentRatio, f0 = w.contracts.state.fossils
  check('acertar empuja el huevo un 10 % y da un fósil', w.answerQuiz(good) === 'right' && Math.abs(w.incubator.currentRatio - p0 - QUIZ.egg) < 0.011 && w.contracts.state.fossils === f0 + QUIZ.fossils, (w.incubator.currentRatio - p0).toFixed(3))
  // Sin huevo, el empujón espera.
  const v = reopen5(bad, (o) => { o.quiz.card.picked = -1 })
  v.incubator.state.queue = []
  check('sin huevo, el empujón se guarda para el siguiente', v.answerQuiz(good) === 'right' && v.quiz.state.owed === 1 && (() => { const z = reopen5(v); z.incubator.state.queue = []; z.incubator.addAmberEgg('stegosaurus'); run5(z, 2); return z.quiz.state.owed === 0 && z.incubator.currentRatio >= QUIZ.egg })())
  // Atrasar el reloj no trae otra pregunta.
  const day = 86_400_000
  const late = run5(w, 2, NOW + 3 * day)
  const next = w.quiz.state.card
  run5(w, 2, NOW)
  check('un día nuevo trae otra; atrasar el reloj, no', next.day > card.day && next.picked === -1 && w.quiz.state.card === next && late > NOW)
  check('una nueva Reserva conserva los aciertos', (() => { const s = JSON.stringify(w.quiz.state); w.newReserve?.(); return JSON.stringify(w.quiz.state) === s })())
  check('se guarda, y lo manipulado se descarta', reopen5(w).quiz.state.right === w.quiz.state.right && JUNK.every((x) => reopen5(w, (o) => { o.quiz = x }) !== null && reopen5(w, (o) => { o.quiz.card = x }).quiz.state.card === null) && reopen5(w, (o) => { o.quiz.card = { day: 3, kind: 'heavier', about: null, options: ['trex', 'trex', 'trex'], picked: -1 } }).quiz.state.card === null)
  check('una partida anterior la estrena', (() => { const z = reopen5(w, (o) => { delete o.quiz }); run5(z, 2); return z.quiz.open && z.quiz.state.total === 0 })())
  void DailyQuizSystem
}

if (section('Lista 5 · 55. Línea del tiempo')) {
  const { timeSpot, timeAt, periodAt, aliveAt, crowd, busiest, contemporaries, TIME_FROM, TIME_TO, PALEO_FACTS, SPECIES_IDS, plantsAt, plantsWith, PLANTS } = m
  const ages = Array.from({ length: TIME_FROM - TIME_TO + 1 }, (_, i) => TIME_TO + i)
  check('la barra va y vuelve sin perder el sitio', timeSpot(TIME_FROM) === 0 && timeSpot(TIME_TO) === 1 && ages.every((a) => Math.abs(timeAt(timeSpot(a)) - a) <= 1) && ages.every((a, i) => i === 0 || timeSpot(a) < timeSpot(ages[i - 1])))
  check('cada edad, en su periodo', periodAt(66) === 'cretaceous' && periodAt(145) === 'cretaceous' && periodAt(146) === 'jurassic' && periodAt(202) === 'triassic' && periodAt(260) === 'permian')
  check('las 108 aparecen en algún momento', new Set(ages.flatMap((a) => aliveAt(a))).size === SPECIES_IDS.length)
  check('las rayas cuentan de verdad', crowd(60).every((n, i) => n === aliveAt(timeAt((i + 0.5) / 60)).length) && Math.max(...ages.map((a) => aliveAt(a).length)) === aliveAt(busiest()).length)
  const pairs = SPECIES_IDS.flatMap((id) => contemporaries(id).map((c) => [id, c]))
  check('coincidir es mutuo y con años de verdad', pairs.every(([id, c]) => c.shared >= 0 && c.id !== id && contemporaries(c.id).some((x) => x.id === id && x.shared === c.shared && x.near === c.near)))
  check('el tiranosaurio, con el triceratops y nunca con el estegosaurio', contemporaries('trex').some((c) => c.id === 'triceratops' && c.near) && !contemporaries('trex').some((c) => c.id === 'stegosaurus'))
  check('las plantas también tienen su época', plantsAt(70).includes('nypa') && !plantsAt(70).includes('calamites') && plantsWith('dimetrodon').every((p) => PLANTS[p].ma[0] >= PALEO_FACTS.dimetrodon.ma[1]))
}

if (section('Lista 5 · 56. Medallas por Continente')) {
  const { CONTINENT_IDS, CONTINENT_SPECIES, CONTINENT, continentNeed, continentView, continentOf, continentAt, PALEO_FACTS, SPECIES_IDS } = m
  check('toda especie cuenta en algún continente', SPECIES_IDS.every((id) => CONTINENT_IDS.some((c) => CONTINENT_SPECIES[c].includes(id))) && SPECIES_IDS.every((id) => PALEO_FACTS[id].at.every((c) => continentOf(c) !== null)))
  const seen = (n, c) => (id) => CONTINENT_SPECIES[c].indexOf(id) < n && CONTINENT_SPECIES[c].includes(id)
  check('bronce, plata y oro, a un tercio, dos tercios y todas', CONTINENT_IDS.every((c) => { const T = CONTINENT_SPECIES[c].length; return [1, 2, 3].every((r) => { const n = continentNeed(T, r); return continentView(c, seen(n, c), () => true).rank >= r && continentView(c, seen(n - 1, c), () => true).rank < r }) }))
  const w = park5([], 161)
  run5(w, 2)
  const medals = w.contracts.state.medals
  const africa = CONTINENT_SPECIES.africa
  for (const id of africa) w.album.see(id)
  run5(w, 2)
  const i = CONTINENT_IDS.indexOf('africa')
  const paid = [...w.album.state.continents]
  const due = paid.reduce((a, r) => a + CONTINENT.medals.slice(0, r).reduce((x, y) => x + y, 0), 0)
  check('completar África paga sus tres medallas', paid[i] === 3 && w.contracts.state.medals - medals === due, `${paid} · ${w.contracts.state.medals - medals}`)
  const z = reopen5(w)
  const m0 = z.contracts.state.medals
  run5(z, 3)
  check('no se cobra dos veces, ni al reabrir', z.contracts.state.medals === m0 && JSON.stringify(z.album.state.continents) === JSON.stringify(paid))
  check('una partida anterior cobra lo que ya tenía', (() => { const v = reopen5(w, (o) => { delete o.album.continents }); const a = v.contracts.state.medals; run5(v, 2); return v.contracts.state.medals - a === due })())
  check('lo guardado roto se arregla', JUNK.every((x) => reopen5(w, (o) => { o.album.continents = x }).album.state.continents.every((r) => r >= 0 && r <= 3)))
  check('el mapa sabe qué continente es cada tierra', continentAt(0, 0, ['US']) !== undefined)
}

if (section('Lista 5 · 57. Tira de Safari')) {
  const { keepShot, stripShots, shotScore, STRIP, SPECIES_IDS, RARITIES, SPECIES } = m
  const shot = (o = {}) => ({ species: 'triceratops', rare: false, biome: 'fern_valley', phase: 'day', weather: 'clear', moment: 'idle', at: 1, ...o })
  const list = []
  check('se guarda uno por especie, y manda el más vistoso', keepShot(list, shot()) && keepShot(list, shot({ moment: 'roar', at: 2 })) && list.length === 1 && list[0].at === 2 && !keepShot(list, shot({ at: 3 })) && list[0].at === 2)
  SPECIES_IDS.forEach((id, i) => keepShot(list, shot({ species: id, at: i + 10 })))
  check('como mucho doce, y se van los menos vistosos', list.length === STRIP.keep && Math.min(...list.map(shotScore)) >= RARITIES.indexOf('legendary') * 2 - 2 && list.every((s) => SPECIES[s.species]))
  const picks = list.slice(5, 7).map((s) => s.species)
  const four = stripShots(list, picks)
  check('la tira son cuatro, con los elegidos y por fecha', four.length === STRIP.pick && picks.every((id) => four.some((s) => s.species === id)) && four.every((s, i) => i === 0 || s.at >= four[i - 1].at) && stripShots(list.slice(0, 2), []).length === 2 && stripShots([], ['trex']).length === 0)
  const w = park5(['triceratops'], 171)
  run5(w, 1)
  w.keepPhoto('triceratops', 10, 'roar', 3, 100, false, 0, true)
  w.keepPhoto('stegosaurus', 10, 'idle', 2, 100, false, 0)
  const s = w.album.state.shots
  check('solo entran las de tres estrellas, con su sitio, luz, tiempo y fecha', s.length === 1 && s[0].species === 'triceratops' && s[0].rare && s[0].biome === w.expedition.biome && s[0].phase === w.dayNight.phase && s[0].weather === w.weather.kind && s[0].at >= NOW, JSON.stringify(s))
  check('se guardan, y lo roto se descarta', JSON.stringify(reopen5(w).album.state.shots) === JSON.stringify(s) && JUNK.every((x) => reopen5(w, (o) => { o.album.shots = x }).album.state.shots.length === 0) && reopen5(w, (o) => { o.album.shots = [{ ...s[0], species: '__proto__' }, { ...s[0], biome: 'luna' }, s[0], s[0]] }).album.state.shots.length === 1)
}

if (section('Lista 5 · 58. Etiquetas de filtro rápido')) {
  const { SPECIES_CHIPS, chipFits, chipFilter, SPECIES } = m
  const ids = ['triceratops', 'trex', 'stegosaurus', 'pteranodon']
  const w = park5(ids, 181)
  const e = (id) => w.park.state.enclosures[id]
  for (const id of ids) { e(id).fence = 9; e(id).babies = 0; e(id).regions = e(id).regions.map(() => 0); e(id).vaccine = 100 }
  w.park.state.clinic = true
  e('trex').fence = SPECIES.trex.fenceReq - 1
  e('triceratops').babies = 1
  e('stegosaurus').regions[0] = 2
  e('pteranodon').vaccine = 0
  w.toggleFavorite('trex')
  const only = (c) => chipFilter(w, [c], ids).join()
  check('cada etiqueta encuentra lo suyo', only('fence') === 'trex' && only('young') === 'triceratops' && only('adapted') === 'stegosaurus' && only('vaccine') === 'pteranodon' && only('favorite') === 'trex', SPECIES_CHIPS.map((c) => `${c}:${only(c)}`).join(' '))
  check('se pueden sumar', chipFilter(w, ['fence', 'favorite'], ids).join() === 'trex' && chipFilter(w, ['fence', 'young'], ids).length === 0 && chipFilter(w, [], ids).length === 4)
  w.park.state.clinic = false
  check('sin clínica, nadie sale por la vacuna; sin recinto, tampoco por la cerca', only('vaccine') === '' && !chipFits(w, 'fence', 'allosaurus') && !chipFits(w, 'young', 'allosaurus'))
  w.album.see('allosaurus')
  check('los morfos pendientes salen del Álbum, con o sin recinto', chipFits(w, 'morphs', 'allosaurus') && !chipFits(w, 'morphs', 'spinosaurus') === !w.album.state.entries.spinosaurus.seen)
}

if (section('Lista 5 · 59. Notas de campo')) {
  const { NOTE_MAX, cleanNote } = m
  const w = park5(['triceratops'], 191)
  w.setNote('triceratops', '  La que cojea\u0007 un poco\u202e  ')
  check('se limpia y se recorta', w.album.note('triceratops') === 'La que cojea un poco' && [...cleanNote('ñ'.repeat(200))].length === NOTE_MAX && cleanNote('\n\t ') === '')
  w.setNote('trex', '<img src=x onerror=alert(1)>')
  check('el texto es solo texto', w.album.note('trex') === '<img src=x onerror=alert(1)>' && files('src/ui', /\.ts$/).every((f) => !/innerHTML|insertAdjacentHTML|outerHTML/.test(readFileSync(f, 'utf8'))))
  check('se guardan con la partida', reopen5(w).album.note('triceratops') === 'La que cojea un poco')
  w.setNote('triceratops', '   ')
  check('vacía, se borra', w.album.note('triceratops') === '' && !('triceratops' in w.album.state.notes))
  check('lo guardado roto no pasa', JUNK.every((x) => Object.keys(reopen5(w, (o) => { o.album.notes = x }).album.state.notes).length === 0) && reopen5(w, (o) => { o.album.notes = { trex: 'x'.repeat(999), nadie: 'hola', stegosaurus: 5 } }).album.note('trex').length === NOTE_MAX)
}

if (section('Lista 5 · 60. Paleobotánica')) {
  const { PLANT_IDS, PLANTS, PLANT_HUNT, GROVE, cluesNeeded, plantTrail, followTrail, newFloraState, knowsPlant, plantCount, floraOf, plantOf, groveAppeal, sameEra, PLAYABLE_BIOMES } = m
  check('doce plantas con sus datos', PLANT_IDS.length === 12 && GROVE.kinds === 12 && PLANT_IDS.every((id) => { const p = PLANTS[id]; return p.ma[0] > p.ma[1] && p.ma[1] >= 0 && (p.metres === null || p.metres > 0) && p.at.every((c) => /^[A-Z]{2}$/.test(c)) && p.homes.length > 0 && p.homes.every((b) => PLAYABLE_BIOMES.includes(b)) }))
  check('las catorce islas tienen alguna', PLAYABLE_BIOMES.every((b) => PLANT_IDS.some((id) => PLANTS[id].homes.includes(b))))
  check('el orden no cambia: se guarda por número', PLANT_IDS.join() === 'ginkgo,leptocycas,araucaria,calamites,lepidodendron,psaronius,metasequoia,archaeanthus,cycadeoidea,glossopteris,archaeopteris,nypa' && PLANT_IDS.every((id) => plantOf(floraOf(id)) === id) && plantOf(0) === null)
  const needs = PLANT_IDS.flatMap((id) => Array.from({ length: 60 }, (_, s) => cluesNeeded(id, s * 977 + 1)))
  check('cuánto cuesta dar con cada una lo decide la semilla', Math.min(...needs) === PLANT_HUNT.need[0] && Math.max(...needs) === PLANT_HUNT.need[1])
  const s = newFloraState()
  check('el ginkgo se conoce desde el principio', knowsPlant(s, 'ginkgo') && plantCount(s) === 1)
  let steps = 0
  for (const b of PLAYABLE_BIOMES) while (plantTrail(s, b) !== null && steps < 999) { followTrail(s, b, PLANT_HUNT.clues.landmark, 2024); steps++ }
  check('recorriendo todas las islas se encuentran las doce', plantCount(s) === 12 && steps < 160, String(steps))
  // En el juego.
  const w = park5(['triceratops', 'trex'], 201)
  w.expedition.state.seed = 5
  const need = cluesNeeded('leptocycas', 5)
  w.floraClue(need - 1)
  const seeds = w.mine.seeds
  check('faltando un indicio, aún no', !knowsPlant(w.album.state.flora, 'leptocycas') && seeds === 0 && w.plantGrove('trex', 'leptocycas') === 'locked')
  w.floraClue(1)
  check('con el último se encuentra y trae semillas', knowsPlant(w.album.state.flora, 'leptocycas') && w.mine.seeds === PLANT_HUNT.seeds)
  check('se planta la elegida', w.plantGrove('trex', 'leptocycas') === 'ok' && w.park.enclosure('trex').flora === floraOf('leptocycas') && w.mine.seeds === 0)
  w.mine.seeds = 20
  check('se puede cambiar por otra, y no por la misma', w.plantGrove('trex', 'leptocycas') === 'max' && w.plantGrove('trex', 'ginkgo') === 'ok' && w.mine.seeds === 20 - GROVE.seeds)
  check('si vivieron a la vez, luce más', sameEra('ginkgo', 'trex') && !sameEra('leptocycas', 'trex') && Math.abs(groveAppeal('trex', 1) - 1 - GROVE.appeal - PLANT_HUNT.era) < 1e-9 && Math.abs(groveAppeal('trex', 2) - 1 - GROVE.appeal) < 1e-9 && groveAppeal('trex', 0) === 1)
  const f = reopen5(w).album.state.flora
  check('se guarda, y lo roto no rompe nada', JSON.stringify(f) === JSON.stringify(w.album.state.flora) && JUNK.every((x) => { const g = reopen5(w, (o) => { o.album.flora = x }).album.state.flora; return (g.known & 1) === 1 && g.clues.length === 12 }))
  check('una partida anterior conserva sus ginkgos', (() => { const v = reopen5(w, (o) => { delete o.album.flora }); return v.park.enclosure('trex').flora === 1 && plantCount(v.album.state.flora) === 1 })())
}

if (section('Lista 5 · 61. Diarios del equipo')) {
  const { DIARY_LEVELS, SPECIALIST_IDS, pagesAt, unreadPages, hasNews } = m
  check('cinco páginas, en los niveles pedidos', DIARY_LEVELS.join() === '10,25,40,60,80' && [1, 9, 10, 24, 25, 40, 60, 80, 100].map(pagesAt).join() === '0,0,1,1,2,3,4,5,5')
  const w = park5([], 211)
  run5(w, 2)
  check('al principio no hay nada escrito', SPECIALIST_IDS.every((id) => w.squad.pages[id] === 0) && !w.novelty.team)
  w.toasts.items.length = 0
  w.team.member('tracker').level = 26
  run5(w, 2.2)
  check('subir de nivel escribe la página y avisa', w.squad.pages.tracker === 2 && w.squad.pages.vet === 0 && w.novelty.team && unreadPages(w.squad) === 2 && w.toasts.items.some((x) => x.title === m.t('toast.diary', { who: m.specialistName('tracker') })))
  w.seeNovelty('team')
  check('entrar en la pestaña no las da por leídas; abrir el diario, sí', w.novelty.team && (w.openDiary('tracker'), !w.novelty.team && !hasNews(w.squad, 'tracker')))
  const n = w.toasts.items.length
  run5(w, 3)
  check('cada página se avisa una sola vez', w.toasts.items.filter((x) => x.title === m.t('toast.diary', { who: m.specialistName('tracker') })).length <= 1 && w.toasts.items.length <= n + 1)
  w.team.member('tracker').level = 41
  run5(w, 1.2)
  const v = reopen5(w)
  check('lo leído y lo escrito se guardan', v.squad.pages.tracker === 3 && v.squad.read.tracker === 2 && (v.refreshNovelty(), v.novelty.team))
  const old = reopen5(w, (o) => { delete o.squad })
  check('una partida anterior recibe sus páginas sin avisos ni puntos', old.squad.pages.tracker === 3 && !hasNews(old.squad, 'tracker') && !old.novelty.team && !old.toasts.items.some((x) => x.title === m.t('toast.diary', { who: m.specialistName('tracker') })))
  check('nada roto entra por el guardado', JUNK.every((x) => { const g = reopen5(w, (o) => { o.squad = x }); return SPECIALIST_IDS.every((id) => g.squad.pages[id] >= 0 && g.squad.pages[id] <= 5 && g.squad.read[id] <= g.squad.pages[id]) }))
  const all = new Set()
  for (const id of SPECIALIST_IDS) for (let i = 1; i <= 5; i++) { const s = m.t(`diary.${id}.${i}`); if (s.length > 20 && s.length <= 170) all.add(s) }
  check('treinta páginas distintas y cortas', all.size === 30, String(all.size))
}

if (section('Lista 5 · 62. Frase de regreso')) {
  const { HOMECOMING, RETURN, PRESENCE } = m
  const back = (away, edit = () => {}) => {
    const w = park5([], 212)
    w.settings = { ...w.settings, weatherEnabled: false }
    edit(w)
    w.presence.armed = true
    let now = run5(w, 5)
    now = run5(w, PRESENCE.minutes * 60 + 2, now, 0.5)
    now += Math.max(0, away - 60) * 1000
    now = run5(w, 60, now, 0.5)
    const slept = w.resting
    w.presence.seen()
    now = run5(w, 0.1, now)
    return { w, now, slept }
  }
  const a = back(600)
  check('al volver, quien lidera dice su frase ante el campamento', a.slept && !a.w.resting && a.w.homecoming.left > 0 && a.w.homecoming.who === a.w.team.leader && a.w.campShown)
  check('mientras habla, los clics no tocan la escena', !a.w.isInteractiveAt(600, 90))
  run5(a.w, HOMECOMING.seconds + 0.3, a.now)
  check('y en unos segundos salen hacia la isla', a.w.homecoming.left <= 0 && !a.w.campShown)
  const long = back(RETURN.awaySeconds + 600)
  check('tras una ausencia larga la frase es otra', long.w.homecoming.line === HOMECOMING.lines + 1 && a.w.homecoming.line <= HOMECOMING.lines)
  check('sin frases en Ajustes, en modo Enfoque o con el juego oculto, ni una palabra', back(600, (w) => { w.settings.banter = false }).w.homecoming.left <= 0 && back(600, (w) => { w.settings.viewMode = 'focus' }).w.homecoming.left <= 0)
  const lines = new Set(m.SPECIALIST_IDS.flatMap((id) => Array.from({ length: HOMECOMING.lines + 1 }, (_, i) => m.t(`homecoming.${id}.${i + 1}`))))
  check('cada cual con sus palabras, en una línea', lines.size === 6 * (HOMECOMING.lines + 1) && [...lines].every((s) => s.length <= 60), String(Math.max(...[...lines].map((s) => s.length))))
}

if (section('Lista 5 · 63. Recuerdos del campamento')) {
  const { KEEPSAKE } = m
  const w = park5([], 213)
  w.park.state.level = 1
  check('al empezar, el claro está desnudo', w.keepsakes === 0)
  for (let i = 0; i < KEEPSAKE.skeletons - 1; i++) w.lab.state.skeletons[m.SKELETON_IDS[i]] = 31
  check('con cuatro esqueletos, aún no', w.lab.completeCount === KEEPSAKE.skeletons - 1 && w.keepsakes === 0)
  w.lab.state.skeletons[m.SKELETON_IDS[KEEPSAKE.skeletons - 1]] = 31
  check('con cinco aparece la caja de fósiles', w.keepsakes === 1)
  w.park.state.level = KEEPSAKE.reserveLevel
  check('la canoa luce el escudo', w.keepsakes === (1 | 4))
  w.park.state.level = KEEPSAKE.parkLevel
  check('y desde el Parque Nv. 6, los faroles', w.keepsakes === 7)
  w.park.state.level = 1; w.prestige.count = 1
  check('una Nueva Reserva no se lleva los recuerdos', (w.keepsakes & 6) === 6)
}

if (section('Lista 5 · 64. Mascotas libres')) {
  const { strollAt, newStrollPose, PET_IDS } = m
  const s = { a: 100, b: 220, speed: 30, rest: 6, phase: 2.5 }
  const out = newStrollPose()
  let px = NaN, jump = 0, lo = Infinity, hi = -Infinity, still = 0, wrong = 0
  for (let t = 0; t < 200; t += 0.05) {
    strollAt(s, t, out)
    if (!Number.isNaN(px)) { jump = Math.max(jump, Math.abs(out.x - px)); if (out.moving && Math.abs(out.x - px) > 1e-6 && Math.sign(out.x - px) !== out.dir) wrong++ }
    px = out.x; lo = Math.min(lo, out.x); hi = Math.max(hi, out.x); if (!out.moving) still++
  }
  check('pasean sin saltos y sin salirse', jump <= 30 * 0.05 + 1e-6 && lo >= 100 && hi <= 220 && hi - lo > 118, `${jump.toFixed(2)} ${lo} ${hi}`)
  check('miran hacia donde andan', wrong === 0, String(wrong))
  check('y descansan más o menos lo que dicen', Math.abs(still / 4000 - 12 / 20) < 0.05, String(still / 4000))
  const w = park5([], 214)
  for (const id of PET_IDS) w.album.state.entries[id].rescued = 0
  check('sin crías rescatadas no hay ninguna', w.firePet === null)
  w.album.state.entries[PET_IDS[1]].rescued = 1; w.album.state.entries[PET_IDS[2]].rescued = 1
  check('junto a la fogata duerme la primera que haya', w.firePet === PET_IDS[1])
  w.park.state.favorite = PET_IDS[2]
  check('o la favorita', w.firePet === PET_IDS[2])
  w.setPet(PET_IDS[1])
  check('o la que acompaña al equipo', w.firePet === PET_IDS[1])
}

if (section('Lista 5 · 65. Gestos de maestría')) {
  const { MASTERY_HATCH, SPECIALIST, SPECIALIST_IDS, emoteOf, emoteRank, emotePose, EMOTE_FRAMES, specialistRank } = m
  const w = park5([], 215)
  for (const id of SPECIALIST_IDS) w.team.member(id).level = 1
  const base = w.incubatorSpeed(true)
  check('sin rangos, nada', w.masteryHatch === 0)
  w.team.member('vet').level = SPECIALIST.masteryLevels[0]
  check('cada rango, +2 % de incubación con alguien trabajando', MASTERY_HATCH === 0.02 && near4(w.incubatorSpeed(true) - base, 0.02))
  check('y nada en la ausencia', near4(w.incubatorSpeed(false), base) || w.incubatorSpeed(false) < w.incubatorSpeed(true))
  for (const id of SPECIALIST_IDS) w.team.member(id).level = SPECIALIST.masteryLevels[2]
  check('el equipo entero de leyendas suma 36 %', near4(w.masteryHatch, 0.36))
  check('tres gestos según el rango', [1, 2, 3].map(emoteOf).join() === 'emote1,emote2,emote3' && [1, 2, 3].every((r) => emoteRank(emoteOf(r)) === r) && emoteRank('walk') === 0 && specialistRank(SPECIALIST.masteryLevels[1]) === 2)
  const seen = new Set()
  let smooth = 0
  for (const id of SPECIALIST_IDS) {
    seen.add(JSON.stringify(Array.from({ length: EMOTE_FRAMES }, (_, i) => emotePose(id, i, 1))))
    const nums = ({ beat: _, ...p }) => { const o = []; JSON.stringify(p, (_, v) => { if (typeof v === 'number') o.push(v); return v }); return o }
    const a = nums(emotePose(id, 0, 1)), z = nums(emotePose(id, EMOTE_FRAMES - 1, 1))
    smooth = Math.max(smooth, ...a.map((v, k) => Math.abs(v - (z[k] ?? 0))))
  }
  check('seis gestos distintos, que acaban como empiezan', seen.size === 6 && smooth < 1.5, `${seen.size} ${smooth}`)
}

if (section('Lista 5 · 66. Retratos vivos')) {
  const { kitNow, inGoodSpirits } = m
  const w = park5([], 216)
  const kits = m.BIOME_IDS.map((b) => { w.expedition.state.biome = b; return kitNow(w) })
  check('el retrato lleva la ropa de la isla', new Set(kits).size >= 10 && kits.every((k, i) => k === m.kitOf(m.BIOME_IDS[i])), kits.join())
  check('cara de siempre en un día normal', !inGoodSpirits(w))
  w.streak.state.restedLeft = 60
  check('y feliz si el equipo ha descansado bien', inGoodSpirits(w))
}

if (section('Lista 5 · 67. Cartas de la Dra. Mar Arce')) {
  const { LETTER, LETTER_IDS, letterCount } = m
  check('las metas son las del encargo', LETTER.crystal === 1 && LETTER.species === 50 && LETTER.focus === 100 && LETTER.mine === 10 && LETTER.sky === 5)
  const w = park5([], 217)
  run5(w, 1.5)
  check('al empezar no hay cartas', letterCount(w.squad) === 0)
  const seenAll = Object.values(w.album.state.entries)
  seenAll.forEach((e, i) => { e.seen = i < 49 })
  w.endgame.archive.focusSeconds = 99.9 * 3600
  run5(w, 1.5)
  const none = letterCount(w.squad)
  seenAll[49].seen = true
  w.endgame.archive.focusSeconds = 100 * 3600
  w.toasts.items.length = 0
  run5(w, 1.2)
  check('llegan justo al cumplirse, con aviso, fecha y punto en la Crónica', none === 0 && Object.keys(w.squad.letters).sort().join() === 'focus,species' && /^\d{4}-\d{2}-\d{2}$/.test(w.squad.letters.focus) && w.toasts.items.some((x) => x.title === m.t('toast.letter')) && w.novelty['map.chronicle'], JSON.stringify(w.squad.letters))
  w.seeNovelty('map.chronicle')
  check('al leer la Crónica se apaga', !w.novelty['map.chronicle'])
  const v = reopen5(w)
  check('se guardan con su fecha y no vuelven a llegar', JSON.stringify(v.squad.letters) === JSON.stringify(w.squad.letters) && (run5(v, 1.5), letterCount(v.squad) === 2))
  const old = reopen5(w, (o) => { delete o.squad })
  check('una partida anterior las recibe sin fecha ni avisos', letterCount(old.squad) === 2 && Object.values(old.squad.letters).every((d) => d === '') && !old.novelty['map.chronicle'])
  check('una fecha rota se queda en blanco', reopen5(w, (o) => { o.squad.letters = { focus: '<b>', nadie: '2026-01-01', mine: 7 } }).squad.letters.focus === '')
  check('cinco cartas con título y texto', LETTER_IDS.every((id) => m.t(`letter.${id}.title`).length > 3 && m.t(`letter.${id}.text`).length > 80))
}

if (section('Lista 5 · 68. Nombres propios')) {
  const { cleanName, SQUAD_NAME_MAX, specialistName, specialistTrade } = m
  check('se limpian y se recortan', cleanName('  Nilo\u0007 \u202e ') === 'Nilo' && [...cleanName('ñ'.repeat(99))].length === SQUAD_NAME_MAX && cleanName('{who}<b>|') === 'whob' && cleanName(' \n ') === '')
  const w = park5([], 218)
  check('sin nombre, el de su oficio', specialistName('tracker') === specialistTrade('tracker'))
  run5(w, 1.5)
  w.renameSpecialist('tracker', 'Nilo')
  check('con nombre, se usa en los textos', specialistName('tracker') === 'Nilo' && specialistTrade('tracker') !== 'Nilo')
  w.team.member('tracker').level = 12
  w.toasts.items.length = 0
  run5(w, 1.5)
  check('también en los avisos', w.toasts.items.some((x) => x.title.includes('Nilo')))
  const v = reopen5(w)
  check('se guarda', v.squad.names.tracker === 'Nilo' && specialistName('tracker') === 'Nilo')
  v.renameSpecialist('tracker', '')
  check('«Restaurar» devuelve el del oficio', specialistName('tracker') === specialistTrade('tracker') && !('tracker' in v.squad.names))
  check('lo guardado roto no pasa', JUNK.every((x) => Object.keys(reopen5(w, (o) => { o.squad.names = x }).squad.names).length === 0) && reopen5(w, (o) => { o.squad.names = { tracker: 'x'.repeat(500), nadie: 'Ana', vet: 5 } }).squad.names.tracker.length === SQUAD_NAME_MAX)
  newWorld(1)
  check('una partida nueva empieza con los nombres del oficio', specialistName('tracker') === specialistTrade('tracker'))
}

if (section('Lista 5 · 69. Quien lidera, al volante')) {
  const src = (f) => readFileSync(path.join(root, f), 'utf8')
  check('jeep, submarino, helicóptero y jeep de emergencia llevan a quien lidera', /led/.test(src('src/render/FieldVehicles.ts')) && /'drive'/.test(src('src/render/vehicles/JeepCrew.ts')) && /'pilot'/.test(src('src/render/vehicles/HeliRenderer.ts')) && /JeepCrew/.test(src('src/render/EmergencyRenderer.ts')))
  const w = park5([], 219)
  const seats = new Set()
  for (const id of m.SPECIALIST_IDS) { w.team.setLeader(id); seats.add(w.formation()[0]) }
  check('al cambiar de líder cambia quien conduce', seats.size === 6, [...seats].join())
}

if (section('Lista 5 · 70. Insignias de servicio')) {
  const { SERVICE, SERVICE_GOAL, SERVICE_STATS, SPECIALIST_IDS, medalCount, hasMedal } = m
  check('tres por persona, todas distintas', SPECIALIST_IDS.every((id) => SERVICE[id].length === 3) && new Set(SERVICE_STATS).size === 18)
  check('las del encargo, con su cifra', SERVICE_GOAL.stars3 === 100 && SERVICE_GOAL.blocks === 1000 && SERVICE_GOAL.rescues === 50 && SERVICE_GOAL.contained === 25)
  // Ninguna puede pedir más de lo que hay en el mundo.
  const top = { sectors: m.BIOME_IDS.length * m.SECTORS, portraits: m.SPECIES_IDS.length, inclusions: m.INCLUSION_IDS.length, techs: m.TECH_IDS.length, studies: m.SPECIES_IDS.length * 3, digs: m.BIOME_IDS.length }
  check('todas se pueden alcanzar', Object.entries(top).every(([k, max]) => SERVICE_GOAL[k] <= max * 0.9), JSON.stringify(top))
  const w = park5([], 220)
  run5(w, 1.5)
  check('al empezar no hay ninguna', SPECIALIST_IDS.every((id) => w.squad.medals[id] === 0))
  w.album.state.threeStar = 99; w.mine.tiles = 1000; w.emergency.state.contained = 25
  w.toasts.items.length = 0
  run5(w, 1.2)
  check('se prenden al llegar a la cifra y no antes', !hasMedal(w.squad, 'photographer', 0) && hasMedal(w.squad, 'paleontologist', 0) && hasMedal(w.squad, 'ranger', 0) && w.toasts.items.some((x) => x.title === m.t('toast.medal', { name: m.t('medal.blocks') })))
  check('la cuenta se ve en la ficha', w.serviceCount('stars3') === 99 && w.serviceCount('blocks') === 1000)
  w.mine.tiles = 0
  run5(w, 1.2)
  check('ganada, no se pierde aunque la cuenta vuelva a cero', hasMedal(w.squad, 'paleontologist', 0) && medalCount(w.squad, 'paleontologist') === 1)
  check('se guardan', reopen5(w).squad.medals.ranger === 1 && reopen5(w, (o) => { o.squad.medals = { ranger: 999, vet: -4 } }).squad.medals.ranger === (999 & 7))
  for (const k of SERVICE_STATS) if (m.t(`medal.${k}`) === `medal.${k}` || m.t(`medal.${k}.need`, { n: 5 }).includes('{')) check(`texto de ${k}`, false)
}

if (section('Lista 5 · 71. Reloj en la escena y 75. Noche de oficina')) {
  const w = newWorld(301), at = (h, min = 0) => new Date(2026, 5, 10, h, min).getTime()
  check('los dos vienen apagados y se guardan', !w.settings.sceneClock && !w.settings.softNight && (() => { w.settings = { ...w.settings, sceneClock: true, softNight: true }; const s = reopen5(w).settings; return s.sceneClock && s.softNight })())
  check('un ajuste roto vuelve a apagado', JUNK.filter((x) => x !== true).every((x) => !m.parseSettings({ sceneClock: x }).sceneClock && !m.parseSettings({ softNight: x }).softNight))
  w.update(0.1, at(14, 37))
  check('la hora del cartel es la de la computadora', w.localMinute === 14 * 60 + 37, String(w.localMinute))
  // El reloj del cartel sigue en marcha aunque la historia espere.
  w.presence.armed = true; w.presence.report(0, true)
  w.update(0.1, at(14, 38)); w.update(0.1, at(14, 39))
  check('también en el campamento, con el juego en espera', w.resting && w.localMinute === 14 * 60 + 39, String(w.localMinute))
  check('el rótulo de nivel tiene la palabra al llegar y luego la cede', m.titleUp(0) && m.titleUp(3) && !m.titleUp(6) && !m.titleUp(-1))
  // Noche de oficina: de 21:00 a 06:00, y solo con el ajuste.
  const n = newWorld(302)
  n.settings = { ...n.settings, softNight: true }
  const soft = (h, min) => { n.update(0.1, at(h, min)); return n.softLight }
  check('suaviza de 21:00 a 06:00', [[20, 59, false], [21, 0, true], [23, 59, true], [0, 0, true], [5, 59, true], [6, 0, false], [12, 0, false]].every(([h, min, on]) => soft(h, min) === on))
  soft(23, 0)
  n.settings = { ...n.settings, softNight: false }
  check('apagado, la noche es la de siempre', soft(23, 1) === false)
  m.setSoft(true, false)
  const low = { ...m.soft }
  m.setSoft(false, false)
  check('relámpagos, flashes y faros bajan a menos de la mitad y vuelven', [low.bolt, low.flash, low.beam].every((v) => v > 0 && v < 0.5) && m.soft.bolt === 1 && m.soft.flash === 1 && m.soft.beam === 1)
}

if (section('Lista 5 · 72. Focos encadenados y 77. Pausa y atajos')) {
  const { PomodoroSystem, POMODORO, chainBoost } = m
  check('+35, +45 y +55 %; la serie de cuatro repite el último', [1, 2, 3, 4].map((k) => Math.round(chainBoost(k) * 100)).join() === '35,45,55,55' && chainBoost(0) === 0.35 && chainBoost(NaN) > 0)
  const p = new PomodoroSystem()
  const walk = (links) => { p.start(1500, 0, 300, links); const seen = []; for (let s = 0; s < 12000 && p.state !== 'idle'; s++) { const r = p.update(s * 1000); if (r) seen.push(`${r}@${s}`) } return seen }
  check('una serie de tres: foco, descanso y otra vez, sin tocar nada', walk(3).join() === 'completed@1500,nextFocus@1800,completed@3300,nextFocus@3600,completed@5100,breakOver@5400')
  check('uno suelto acaba como siempre', walk(1).join() === 'completed@1500,breakOver@1800' && !p.chained)
  check('la serie no pasa de cuatro', (() => { p.start(1500, 0, 300, 99); const n = p.links; p.cancel(); return n === 4 && p.links === 1 && POMODORO.chain.max === 4 })())
  // En el mundo: el huevo avanza más con cada foco y solo la serie entera deja la Medalla.
  const w = park5(['trex'], 303)
  w.settings = { ...w.settings, autoParkBreak: false, eyeBreak: false }
  w.team.addTeamXp = () => []
  let now = NOW
  const boosts = [], real = w.incubator.pomodoroCompleted.bind(w.incubator)
  w.incubator.pomodoroCompleted = (b) => { boosts.push(b); return real(b) }
  const live = (secs) => { for (let i = 0; i < secs; i++) { w.presence.seen(); w.update(0.1, (now += 1000)) } }
  const had = w.contracts.state.medals
  w.pomodoro.start(10, now, 10, 3)
  live(12)
  check('el primer foco no da Medalla', boosts.join() === '0.35' && w.contracts.state.medals === had)
  live(46)
  check('al acabar la serie: tres empujones crecientes y una Medalla', boosts.join() === '0.35,0.45,0.55' && w.contracts.state.medals === had + 1 && w.pomodoro.completed === 3, `${boosts} ${w.contracts.state.medals - had}`)
  check('cada foco cuenta como un Pomodoro del día', w.dayLog.days.at(-1).pomodoros === 3 && w.focusLog.days.at(-1).done.reduce((a, b) => a + b) === 3)
  live(12)
  boosts.length = 0
  w.pomodoro.start(10, now, 10, 1); live(12)
  check('un Pomodoro suelto ni da Medalla ni empuja más', boosts.join() === '0.35' && w.contracts.state.medals === had + 1)
  w.pomodoro.cancel()
  w.pomodoro.start(10, now, 10, 2); live(5); w.cancelPomodoro(); live(30)
  check('cancelar a mitad no paga nada', boosts.length === 1 && w.contracts.state.medals === had + 1 && w.pomodoro.state === 'idle')
  check('la elección se guarda y la rota vuelve a uno', [2, 3, 4].every((k) => { w.settings = { ...w.settings, pomoChain: k }; return reopen5(w).settings.pomoChain === k }) && [0, 5, '2', null, 2.5].every((v) => m.parseSettings({ pomoChain: v }).pomoChain === 1))

  // Pausa a mano (la del atajo).
  const q = newWorld(304)
  now = NOW
  const beat = (secs) => { for (let i = 0; i < secs; i++) { q.presence.seen(); q.update(0.1, (now += 1000)) } }
  check('un gesto lo inicia', q.pomodoroToggle(now) === 'start' && q.pomodoro.isFocus)
  beat(60)
  check('otro lo pausa', q.pomodoroToggle(now) === 'pause' && q.pomodoro.paused && !q.pomodoro.isFocus && q.pomodoro.rewardMult === 1)
  const left = q.pomodoro.remaining(now), logged = JSON.stringify(q.focusLog.days)
  beat(600)
  check('en pausa ni corre ni se anota', q.pomodoro.remaining(now) === left && JSON.stringify(q.focusLog.days) === logged && q.pomodoro.state === 'focus')
  check('y otro lo sigue por donde iba', q.pomodoroToggle(now) === 'resume' && Math.abs(q.pomodoro.remaining(now) - left) < 0.01)
  beat(Math.ceil(left) + 1)
  const total = q.focusLog.days.reduce((n, d) => n + d.secs.reduce((a, b) => a + b, 0), 0)
  check('al final se anotan justo los minutos enfocados', q.pomodoro.state === 'break' && Math.abs(total - POMODORO.defaultSeconds) <= 1, String(total))
  check('en el descanso de uno suelto, empieza otro', q.pomodoroToggle(now) === 'start' && q.pomodoro.isFocus && q.pomodoro.link === 1)
  q.pomodoro.start(20, now, 300, 2); beat(21)
  check('en el de una serie, salta ya al foco siguiente', q.pomodoro.state === 'break' && q.pomodoroToggle(now) === 'start' && (beat(1), q.pomodoro.isFocus && q.pomodoro.link === 2))

  // Atajos globales: listas cerradas, sin teclas de escritura y sin que dos hagan lo mismo.
  const lists = [m.MEETING_ACCELERATORS, m.DUCK_ACCELERATORS, m.POMO_ACCELERATORS, m.SHOT_ACCELERATORS]
  const all = lists.flatMap((l) => Object.values(l)).filter((x) => x !== null)
  check('ninguna combinación se repite entre los cuatro atajos ni pisa Ctrl+Shift+H', new Set(all).size === all.length && !all.includes('CommandOrControl+Shift+H'))
  check('los nuevos son teclas de función con Ctrl+Shift', [m.POMO_KEYS, m.SHOT_KEYS].every((l) => l.at(-1) === 'none' && l.slice(0, -1).every((k) => /^ctrl_shift_f\d+$/.test(k))))
  check('de serie, ninguno de los dos', m.DEFAULT_SETTINGS.pomoKey === 'none' && m.DEFAULT_SETTINGS.shotKey === 'none' && m.sanitizeWindowPrefs({}).pomoKey === 'none')
  check('uno inventado no pasa ni al guardar ni a la ventana', ['F1', 'CommandOrControl+A', 'toString', '__proto__', 7, null].every((k) => m.parseSettings({ pomoKey: k, shotKey: k }).pomoKey === 'none' && m.sanitizeWindowPrefs({ pomoKey: k, shotKey: k }).shotKey === 'none'))
  check('el aviso de atajo ocupado llega limpio', JUNK.every((x) => { const r = m.parseExtraKeys(x); return r.pomo === true && r.shot === true }) && m.parseExtraKeys({ pomo: false }).pomo === false)
  const src = files('electron', /\.ts$/).map((f) => [path.basename(f), readFileSync(f, 'utf8')])
  check('solo registran atajos los dos archivos de siempre', src.filter(([, s]) => /globalShortcut\.register\(/.test(s)).map(([f]) => f).sort().join() === 'bossKey.ts,meetingKey.ts')
  const main = src.find(([f]) => f === 'preload.ts')[1]
  check('por el puente llega solo el aviso, sin tecla', /PomodoroKey, (?:\(\) =>|listener|fn|handler|on)/.test(main) || !/PomodoroKey[^\n]*(key|code)\b/i.test(main))
}

if (section('Lista 5 · 73. Boletín semanal de enfoque')) {
  // Racha, resumen y boletín cuentan el mismo día: el del reloj de la partida, nunca otro.
  const clock = newWorld(73)
  clock.update(0.1, NOW)
  clock.noteRescue()
  const at = m.dateKey(new Date(NOW))
  check('un rescate cuenta para el día del reloj de la partida', clock.streak.state.lastCompletedDate === at || clock.streak.state.todayDate === at, `${clock.streak.state.lastCompletedDate} / ${clock.streak.state.todayDate}`)
  check('y el resumen lo apunta ese mismo día', clock.dayLog.days.some((d) => d.day === at && d.rescued === 1), JSON.stringify(clock.dayLog.days))
  const day = (d, h = 10) => new Date(2026, 5, d, h)      // 1, 8, 15 y 22 de junio de 2026 son lunes.
  const focus = [
    { day: '2026-05-27', secs: [1200, 0, 0, 0] },
    { day: '2026-06-01', secs: [3600, 0, 600, 0] }, { day: '2026-06-03', secs: [0, 7200, 0, 0] }, { day: '2026-06-07', secs: [600, 0, 0, 0] },
    { day: '2026-06-08', secs: [9999, 0, 0, 0] },
  ]
  const tallies = [{ day: '2026-06-01', pomodoros: 2, rescued: 1, hatched: 1 }, { day: '2026-06-07', pomodoros: 1, rescued: 0, hatched: 2 }, { day: '2026-06-08', pomodoros: 9, rescued: 9, hatched: 9 }]
  check('cada día sabe su lunes', [[1, '2026-06-01'], [7, '2026-06-01'], [8, '2026-06-08'], [14, '2026-06-08']].every(([d, k]) => m.mondayOf(day(d)) === k))
  const r = m.weekReport('2026-06-08', focus, tallies)
  check('suma de lunes a domingo, ni un día más', r.days.length === 7 && r.days[0].day === '2026-06-01' && r.days[6].day === '2026-06-07' && r.seconds === 12000 && r.pomodoros === 3 && r.hatched === 3, JSON.stringify([r.seconds, r.pomodoros, r.hatched]))
  check('la etiqueta con más minutos y la semana de antes', r.best === m.FOCUS_TAGS[1] && r.bestSeconds === 7200 && r.before === 1200)
  const sys = new m.FocusReportSystem()
  check('el lunes sale; sin cerrarlo no se repite', sys.check(day(8), focus, tallies) && !sys.check(day(9), focus, tallies) && sys.ready.seconds === 12000)
  sys.dismiss()
  check('cerrado, no vuelve en toda la semana', sys.ready === null && [8, 9, 14].every((d) => !sys.check(day(d), focus, tallies)))
  check('ni atrasando el reloj', [1, 3, 7].every((d) => !sys.check(day(d), focus, tallies)) && sys.state.seen === '2026-06-08')
  check('al lunes siguiente sale el nuevo', sys.check(day(16), focus, tallies) && sys.ready.monday === '2026-06-15' && sys.ready.seconds === 9999)
  const none = new m.FocusReportSystem()
  check('una semana vacía se salta sin molestar', !none.check(day(8), [], []) && none.ready === null && none.state.seen === '2026-06-08')
  const far = new m.FocusReportSystem()
  far.state = { seen: '2031-01-06' }
  far.check(day(3), focus, tallies)
  check('un reloj que estuvo adelantado no lo apaga para siempre', far.state.seen === '2026-06-01' && far.check(day(8), focus, tallies))
  check('lo guardado se limpia', JUNK.concat([{ seen: 5 }, { seen: 'ayer' }]).every((x) => m.parseFocusReport(x).seen === ''))
  // En el juego: aparece solo, avisa una vez y se cierra desde la Tableta.
  const w = newWorld(305)
  w.focusLog.days.push({ day: '2026-06-03', secs: [3000, 0, 0, 0] })
  w.toasts.items.length = 0
  run5(w, 2.5, day(8).getTime())
  check('avisa y espera en la Tableta', w.bulletin.ready?.seconds === 3000 && w.toasts.items.filter((x) => x.title === m.t('toast.bulletin')).length === 1)
  check('si no se cierra, al volver a abrir sigue ahí', (() => { const v = reopen5(w, () => {}, day(8).getTime()); run5(v, 1.5, day(8).getTime() + 5000); return v.bulletin.ready !== null })())
  w.bulletin.dismiss()
  check('cerrado, se recuerda', (() => { const v = reopen5(w, () => {}, day(8).getTime()); run5(v, 1.5, day(8).getTime() + 5000); return v.bulletin.ready === null && v.bulletin.state.seen === '2026-06-08' })())
  check('una partida anterior carga sin la sección', reopen5(w, (o) => { delete o.focusReport }).bulletin.state.seen === '' && JUNK.every((x) => reopen5(w, (o) => { o.focusReport = x })?.bulletin.state.seen === ''))
  const h = park5([], 306)
  h.incubator.state.dna.triceratops = 500
  h.incubator.prepare('triceratops', false)
  h.handleIncubator(h.incubator.boost(1.01))
  check('las eclosiones se anotan en su día', h.dayLog.days.at(-1)?.hatched === 1, JSON.stringify(h.dayLog.days))
}

if (section('Lista 5 · 74. Horario tranquilo')) {
  const S = (o = {}) => ({ on: true, from: 540, to: 600, mode: 'meeting', work: false, ...o })
  const off = S({ on: false })
  const at = (slots, min, day = 3) => m.quietSlotAt(slots, min, day)?.mode ?? null
  check('dentro sí; el minuto final ya no', at([S(), off], 540) === 'meeting' && at([S(), off], 599) === 'meeting' && at([S(), off], 600) === null && at([S(), off], 539) === null)
  check('pasa de medianoche', [[1410, true], [0, true], [359, true], [360, false], [1200, false]].every(([k, on]) => (at([S({ from: 1380, to: 360 }), off], k) !== null) === on))
  check('misma hora de principio y fin: nunca', [0, 540, 1439].every((k) => at([S({ to: 540 }), off], k) === null))
  check('de lunes a viernes', [1, 2, 3, 4, 5].every((d) => at([S({ work: true }), off], 550, d)) && [0, 6].every((d) => !at([S({ work: true }), off], 550, d)))
  const night = [S({ from: 1380, to: 360, work: true }), off]
  check('la madrugada del sábado es aún del viernes; la del lunes, del domingo', at(night, 100, 6) !== null && at(night, 100, 1) === null && at(night, 1400, 5) !== null && at(night, 1400, 0) === null)
  check('si coinciden, manda la reunión', at([S({ mode: 'peaceful' }), S()], 550) === 'meeting' && at([S(), S({ mode: 'peaceful' })], 550) === 'meeting')
  // En el juego.
  const T = (h, min = 0) => new Date(2026, 5, 10, h, min).getTime()
  const go = (w, h, min) => { w.update(0.1, T(h, min)); return w.settings }
  const w = newWorld(307)
  w.settings = { ...w.settings, quiet: [S(), S({ from: 840, to: 960, mode: 'peaceful' })] }
  go(w, 8, 50)
  check('antes, nada', !w.settings.meeting && w.quietSlot === null)
  check('a su hora se enciende y a su hora se apaga', go(w, 9, 1).meeting && w.quietSlot?.to === 600 && !go(w, 10, 1).meeting && w.settings.quietAuto === 'none')
  check('la segunda franja, con su propio modo', go(w, 14, 5).peaceful && !w.settings.meeting && !go(w, 16, 5).peaceful)
  const b = newWorld(308)
  b.settings = { ...b.settings, quiet: [S(), off], meeting: true }
  go(b, 8, 50); go(b, 9, 5)
  check('lo que ya estaba encendido a mano no lo apaga el horario', go(b, 10, 5).meeting)
  const c = newWorld(309)
  c.settings = { ...c.settings, quiet: [S(), off] }
  go(c, 8, 50); go(c, 9, 5)
  c.settings = { ...c.settings, meeting: false }
  check('apagado a mano a mitad, no se vuelve a encender ese día', !go(c, 9, 10).meeting && !go(c, 9, 50).meeting && !go(c, 10, 5).meeting && c.settings.quietAuto === 'none')
  const e = newWorld(310)
  e.settings = { ...e.settings, quiet: [S(), off] }
  go(e, 9, 5)
  const v = reopen5(e, () => {}, T(9, 6))
  check('cerrar el juego dentro de la franja no la deja encendida para siempre', v.settings.meeting && v.settings.quietAuto === 'meeting' && !go(v, 12, 0).meeting)
  const g = newWorld(311)
  g.settings = { ...g.settings, quiet: [S(), off] }
  g.presence.armed = true; g.presence.report(0, true)
  go(g, 8, 50)
  check('también cuenta con el equipo en la base', g.resting && go(g, 9, 5).meeting && !go(g, 10, 5).meeting)
  g.quietHold = true
  check('mientras se eligen las horas no cambia nada', !go(g, 9, 5).meeting && (g.quietHold = false, go(g, 9, 6).meeting))
  check('de serie, dos franjas apagadas', m.DEFAULT_SETTINGS.quiet.length === 2 && m.DEFAULT_SETTINGS.quiet.every((s) => !s.on))
  check('lo guardado vuelve igual y lo roto, a fábrica', JSON.stringify(reopen5(w).settings.quiet) === JSON.stringify(w.settings.quiet) && JUNK.every((x) => { const q = m.parseQuietSlots(x); return q.length === 2 && q.every((s) => !s.on && s.from >= 0 && s.to < 1440) }))
  const odd = m.parseQuietSlots([{ on: true, from: -50, to: 1e9, mode: 'fiesta', work: 'no' }, { on: 1, from: 547, to: NaN }])
  check('las horas imposibles se acercan a un cuarto de hora del día', odd[0].from === 0 && odd[0].to < 1440 && odd[0].mode === 'meeting' && odd[1].from === 540 && !odd[1].on, JSON.stringify(odd))
  check('del campo de hora al minuto', m.fromField('09:30') === 570 && m.fromField('23:59') === 0 && m.fromField('9:07') === 540 && ['', '24:00', 'ab', '7'].every((x) => m.fromField(x) === null))
}

if (section('Lista 5 · 76. Cinta mínima y 78. Claro del cursor')) {
  const { MiniWalk, MINI_STRIP, STRIP_HEIGHTS } = m
  check('48 px, la primera de la lista y nunca la de serie', STRIP_HEIGHTS.mini === 48 && m.STRIP_SIZES[0] === 'mini' && m.DEFAULT_STRIP !== 'mini')
  check('la guía del principio, que la cinta oculta, no encoge la Tableta', /html\.snug:not\(\.mini\):has\(\.coach[^{]*\{ height: 178px/.test(readFileSync(path.join(root, 'src/ui/ui.css'), 'utf8')))
  check('recuerda a qué tamaño volver', m.parseSettings({ strip: 'mini', stripBack: 'huge' }).stripBack === 'huge' && ['mini', 'xl', null].every((x) => m.parseSettings({ stripBack: x }).stripBack === m.DEFAULT_STRIP))
  // El paseo: siempre dentro, sin saltos, sin patinar y con vida propia (una hora de cada uno).
  const STEPS = 72000, full = STEPS * 0.05 * 14, S = m.MINI_STUNT
  for (const gait of ['land', 'river', 'air', 'sea']) {
    const w = new MiniWalk(rngOf(5)), acts = new Set(), sides = new Set(), afoot = gait === 'land' || gait === 'river'
    for (let i = 0; i < 20; i++) w.step(0.1, 14, gait)
    const early = w.x
    w.room(40, 700)
    let bad = '', lx = -1, run = 0, leaps = 0, wet = 0, first = -1
    for (let i = 0; i < STEPS; i++) {
      const ph = w.phase, was = w.stunt, side = w.dir
      w.step(0.05, 14, gait)
      if (was < 0 && w.stunt >= 0) { leaps++; if (first < 0) first = i * 0.05 }
      if (was >= 0 && w.dir !== side) bad = 'se gira en pleno salto'
      wet += w.splashes.filter((s) => s.t === 0).length
      acts.add(w.act); sides.add(w.dir)
      if (w.x < 40 || w.x > 700) bad = `fuera ${w.x}`
      if (lx >= 0 && Math.abs(w.x - lx) > (w.stunt >= 0 || was >= 0 ? 14 + S.boost : 14) * 0.05 + 1e-6) bad = `salto ${w.x - lx}`
      if (afoot && lx >= 0 && w.x !== lx && w.phase === ph) bad = 'patina'
      run += lx >= 0 ? Math.abs(w.x - lx) : 0
      lx = w.x
    }
    check(`${gait}: sin saltos, sin patinar y dentro de su sitio`, bad === '' && early === -1 && sides.size === 2, bad)
    check(afoot ? `${gait}: anda, pasta, otea y descansa` : `${gait}: no se para en el aire ni en el agua`, afoot ? acts.size === 4 && run < full * 0.92 : acts.size === 1 && run > full * 0.92, `${[...acts]} ${Math.round(run)}`)
    if (afoot) check(`${gait}: por el suelo no hay saltos ni picados`, leaps === 0 && wet === 0)
    else check(gait === 'sea' ? 'sea: salta fuera del agua cada poco y salpica al salir y al caer' : 'air: baja en picado de vez en cuando, sin salpicar', leaps > 60 && leaps < 260 && first < 30 && Math.abs(wet - (gait === 'sea' ? leaps * 2 : 0)) <= 2, `${leaps} saltos, ${wet} salpicaduras, el primero a los ${first.toFixed(1)} s`)
  }
  // Cada animal en su medio: los marinos nadan (y saltan), los voladores vuelan y los semiacuáticos van por el río.
  const realm = (id) => m.SPECIES[id].diet === 'swimmer' ? 'sea' : m.SPECIES[id].diet === 'flyer' ? 'air' : m.AMPHIBIOUS.has(id) ? 'river' : 'land'
  const realms = Object.keys(m.SPECIES).map((id) => [id, m.miniGait(id)])
  check('las 108 especies salen en su medio', realms.length === 108 && realms.every(([id, g]) => g === realm(id)) && ['sea', 'air', 'river', 'land'].every((g) => realms.some((r) => r[1] === g)), JSON.stringify(['sea', 'air', 'river', 'land'].map((g) => realms.filter((r) => r[1] === g).length)))
  check('el salto se hunde para tomar impulso, llega arriba y vuelve al agua', m.stuntRise(0) === 0 && Math.abs(m.stuntRise(1)) < 1e-9 && Math.abs(m.stuntRise(0.5) - 1) < 1e-9 && m.stuntRise(0.18) < -0.15 && m.stuntRise(0.82) < -0.15)
  check('y su inclinación es la de esa curva', [0.1, 0.3, 0.45, 0.6, 0.9].every((p) => Math.abs((m.stuntRise(p + 1e-5) - m.stuntRise(p - 1e-5)) / 2e-5 - m.stuntSlope(p)) < 1e-3))
  const quiet = new MiniWalk(rngOf(5))
  quiet.room(40, 700)
  let hops = 0
  for (let i = 0; i < 12000; i++) { quiet.step(0.05, 14, 'sea', i > 6000, i <= 6000); if (quiet.stunt >= 0) hops++ }
  check('con el movimiento reducido, o con una alarma, no salta', hops === 0)
  const small = new MiniWalk(rngOf(5))
  small.room(40, 2000)
  while (small.stunt < 0.3) small.step(0.05, 14, 'sea')
  small.room(40, small.x - 5)
  let out = ''
  for (let i = 0; i < 400; i++) { small.step(0.05, 14, 'sea'); if (small.x > small.to || small.x < 40) out = `fuera ${small.x}` }
  check('si la ventana encoge a mitad de un salto, lo acaba dentro y sigue', out === '' && small.dir !== 0 && small.x < small.to)
  const a = new MiniWalk(rngOf(6))
  a.room(40, 700)
  for (let i = 0; i < 100; i++) a.step(0.1, 14, 'land')
  for (let i = 0; i < 100; i++) a.step(0.1, 14, 'land', true)
  const was = a.x
  for (let i = 0; i < 100; i++) a.step(0.1, 14, 'land', true)
  check('con una alarma en el Parque se queda mirando', a.act === 'look' && a.x === was && a.pace === 0)
  a.room(40, 90)
  check('si la ventana encoge, entra en ella', a.x >= 40 && a.x <= 90)
  // Quién sale y qué pasa con el resto del juego.
  const w = park5(['triceratops', 'trex'], 312)
  w.park.state.enclosures.trex.trust = 40; w.park.state.enclosures.triceratops.trust = 5
  check('sin favorito, con quien más vínculo hay; con él, él', w.miniSpecies === 'trex' && (w.toggleFavorite('triceratops'), w.miniSpecies === 'triceratops'))
  check('sin dinosaurios no sale nadie y no falla', (() => { const v = newWorld(313); v.settings = { ...v.settings, strip: 'mini' }; run5(v, 5); return v.miniSpecies === null })())
  const play = (strip) => { const v = newWorld(314); v.settings = { ...v.settings, strip, weatherEnabled: false }; for (let i = 0; i < 6000; i++) { v.presence.seen(); v.update(0.1, NOW + i * 100) } return [v.funds, v.expedition.distance, JSON.stringify(v.expedition.state.level), v.team.member('tracker').xp].join('|') }
  check('es solo otra forma de mirar: el juego avanza exactamente igual', play('mini') === play('large'))
  check('cada animal cabe en la cinta', MINI_STRIP.tall + MINI_STRIP.soil < STRIP_HEIGHTS.mini * MINI_STRIP.density)
  // Atenuado al pasar el cursor: tres opciones, y quien usaba la antigua la conserva.
  check('de serie no hace nada', m.DEFAULT_SETTINGS.hoverDim === 'off' && m.HOVER_DIMS.join() === 'off,strip,spot')
  check('quien atenuaba la franja entera lo sigue haciendo', m.parseSettings({ dimOnHover: true }).hoverDim === 'strip' && m.parseSettings({ dimOnHover: false }).hoverDim === 'off' && m.parseSettings({ dimOnHover: true, hoverDim: 'spot' }).hoverDim === 'spot')
  check('una opción rota vuelve a la de serie', ['todo', 1, null, {}].every((x) => m.parseSettings({ hoverDim: x }).hoverDim === 'off'))
  check('el claro deja algo de escena y no llega a tapar la franja', m.HOVER_SPOT.rest > 0 && m.HOVER_SPOT.rest < 0.3 && m.HOVER_SPOT.radius * 2 < 140)
}

if (section('Lista 5 · 79. Diario de enfoque en CSV')) {
  const { csvCell, toCsv, parseCsvRows, focusRows, FOCUS_TAGS } = m
  // Lector mínimo de RFC 4180, para comprobar que lo escrito se lee igual.
  const read = (text) => {
    const rows = [[]]
    let cell = '', q = false
    for (let i = 0; i < text.length; i++) {
      const c = text[i]
      if (q) { if (c === '"') { if (text[i + 1] === '"') { cell += '"'; i++ } else q = false } else cell += c }
      else if (c === '"') q = true
      else if (c === ',') { rows.at(-1).push(cell); cell = '' }
      else if (c === '\r' && text[i + 1] === '\n') { rows.at(-1).push(cell); cell = ''; rows.push([]); i++ }
      else cell += c
    }
    rows.pop()
    return rows
  }
  const nasty = ['hola', 'a,b', 'dice "sí"', 'dos\nlíneas', 'con\r\nretorno', '', ' espacio ', 'ñandú · 32 %']
  check('comas, comillas y saltos se leen igual que se escribieron', JSON.stringify(read(toCsv([nasty]).slice(1))) === JSON.stringify([nasty]))
  const evil = ['=1+1', '+cmd', '-2+3', '@SUM(A1)', '\t=1', '\r=1', '  =HYPERLINK("x")', '\u00a0=1', '＝1+1', '＠x', '\n@a']
  check('ninguna celda puede ser una fórmula', evil.every((x) => /^"?'/.test(csvCell(x)) && read(`${csvCell(x)}\r\n`)[0][0] === `'${x}`), evil.filter((x) => !/^"?'/.test(csvCell(x))).join('|'))
  check('lo normal queda intacto', ['2026-06-01', '25', 'Trabajo', 'a=b', '3-4'].every((x) => csvCell(x) === x))
  check('lleva la marca que hace legibles los acentos y acaba en salto', toCsv([['a']]) === '\ufeffa\r\n')
  check('por el puente solo pasa una tabla de textos', JUNK.concat([[['a', 1]], [['a', null]], [Array(13).fill('a')], Array(4001).fill(['a']), [[{}]]]).every((x) => parseCsvRows(x) === null) && parseCsvRows([['a', 'b'], ['x'.repeat(999), '']])[1][0].length === 200)
  const head = ['Fecha', 'Minutos', 'Etiqueta', 'Pomodoros']
  const focus = [{ day: '2026-06-02', secs: [1500, 0, 3000, 0], done: [1, 0, 1, 0] }, { day: '2026-06-01', secs: [600, 1800, 0, 0] }]
  const tallies = [{ day: '2026-06-01', pomodoros: 2, rescued: 0, hatched: 0 }, { day: '2026-06-02', pomodoros: 3, rescued: 1, hatched: 0 }, { day: '2026-05-30', pomodoros: 1, rescued: 0, hatched: 0 }]
  const rows = focusRows(focus, tallies, head, (t) => t)
  check('una fila por día y etiqueta, en orden', JSON.stringify(rows) === JSON.stringify([head, ['2026-05-30', '0', '', '1'], ['2026-06-01', '10', FOCUS_TAGS[0], '0'], ['2026-06-01', '30', FOCUS_TAGS[1], '2'], ['2026-06-02', '25', FOCUS_TAGS[0], '1'], ['2026-06-02', '50', FOCUS_TAGS[2], '2']]), JSON.stringify(rows))
  check('los Pomodoros de cada día cuadran con el diario', tallies.every((d) => rows.filter((r) => r[0] === d.day).reduce((n, r) => n + Number(r[3]), 0) === d.pomodoros))
  check('sin nada anotado, solo la cabecera', focusRows([], [], head, String).length === 1)
  check('un año entero cabe por el puente', m.FOCUS_LOG.keepDays * FOCUS_TAGS.length + 1 <= m.CSV_MAX_ROWS)
  check('los Pomodoros por etiqueta se guardan y se limpian', JSON.stringify(m.parseFocusLog([{ day: '2026-06-01', secs: [60, 0, 0, 0], done: [2, -1, NaN, 5000] }])[0].done) === '[2,0,0,999]' && m.parseFocusLog([{ day: '2026-06-01', secs: [60, 0, 0, 0] }])[0].done === undefined)
}

if (section('Lista 5 · 80. Con batería: música y paisaje más ligeros')) {
  check('de serie, encendido, y se guarda', m.DEFAULT_SETTINGS.batterySaver === true && (() => { const w = newWorld(315); w.settings = { ...w.settings, batterySaver: false }; return reopen5(w).settings.batterySaver === false })())
  // La misma pieza con menos voces: se comprueba en todas, de día, de noche, en calma y en batalla.
  let kept = 0, total = 0, bad = ''
  const lead = (bar) => bar.reduce((n, x) => Math.max(n, x.midi), 0), low = (bar) => bar.reduce((n, x) => Math.min(n, x.midi), 999)
  for (const id of Object.keys(m.THEMES)) {
    const c = new m.Composer(rngOf(9), id)
    for (let k = 0; k < 24; k++) {
      const bar = c.next(k % 2 ? 'field' : 'calm', k % 3 === 0, k / 24).notes
      const light = m.lightNotes(bar)
      total += bar.length; kept += light.length
      const pitched = (l) => l.filter((x) => !m.UNPITCHED.has(x.voice))
      if (light.some((x) => !bar.includes(x))) bad = `${id}: inventa notas`
      if (pitched(bar).length && (lead(pitched(light)) !== lead(pitched(bar)) || low(pitched(light)) !== low(pitched(bar)))) bad = `${id}: pierde la melodía o el bajo`
      if (light.some((x) => ['tick', 'shaker', 'bells', 'cymbal'].includes(x.voice))) bad = `${id}: conserva adornos`
    }
  }
  check('conserva melodía y bajo de todas las piezas', bad === '', bad)
  check('y ahorra una parte de las notas', kept < total * 0.92 && kept > total * 0.4, `${kept}/${total}`)
  const beds = m.bedsFor('fern_valley', 'storm', true), few = m.lightBeds(beds), on = (b) => Object.values(b).filter((v) => v > 0).length
  check('del paisaje quedan las dos capas que más suenan', on(few) === 2 && on(beds) > 2 && Object.keys(few).every((k) => few[k] === 0 || few[k] === beds[k]) && few.rain === beds.rain, JSON.stringify(few))
  check('un lugar tranquilo se queda como está', (() => { const q = m.bedsFor('mine', 'clear', false); return on(m.lightBeds(q)) === Math.min(2, on(q)) })())
}

const calm9 = (scene, o = {}) => {
  const bars = []
  // Muchas vueltas distintas: una sola puede salir más o menos poblada por azar.
  for (let seed = 1; seed <= (o.seeds ?? 14); seed++) {
    const c = new m.Composer(rngOf(seed), scene)
    for (let k = 0; k < 120; k++) bars.push(c.next('calm', o.night === true, 0.4, 0, o.air ?? m.PLAIN_AIR))
  }
  const seconds = bars.reduce((n, b) => n + b.beats * b.beatSeconds, 0)
  const notes = bars.flatMap((b) => b.notes)
  return { bars, notes, seconds, beat: bars[0].beatSeconds, count: (v) => notes.filter((x) => x.voice === v).length }
}
const energy9 = (x) => x.reduce((n, v) => n + v * v, 0)
/** Parte de la energía que va en los agudos: la de los saltos entre muestras. */
const bright9 = (x) => { let d = 0; for (let i = 1; i < x.length; i++) d += (x[i] - x[i - 1]) ** 2; return d / energy9(x) }
const peak9 = (x) => x.reduce((n, v) => Math.max(n, Math.abs(v)), 0)

if (section('Lista 5 · 81. «Solo naturaleza»: calla la música y queda el lugar')) {
  const mu = new m.MusicSystem(rngOf(1))
  mu.play()
  const loud = mu.targetGain
  mu.applyPrefs({ ...m.DEFAULT_SETTINGS, natureOnly: true })
  check('de serie apagado; al ponerlo, los instrumentos callan sin parar la gramola', m.DEFAULT_SETTINGS.natureOnly === false && loud > 0 && mu.targetGain === 0 && mu.playing)
  mu.applyPrefs({ ...m.DEFAULT_SETTINGS })
  check('y al quitarlo vuelven como estaban', mu.targetGain === loud)
  let bad = ''
  for (const biome of m.PLAYABLE_BIOMES ?? m.BIOME_IDS) {
    const w = newWorld(401)
    w.expedition.state.opened = [...m.BIOME_IDS]
    w.expedition.setBiome(biome, 99)
    w.setMode('expedition')
    const far = w.farVoices()
    if (far.length < 1 || far.length > m.FAR_FAMILIES || new Set(far).size !== far.length || far.includes('fish')) bad = `${biome}: ${far}`
    if (m.isSea(biome) !== far.includes('marine')) bad = `${biome}: ${far} (mar)`
  }
  check('en cada isla llaman a lo lejos los suyos: de una a tres voces, y las del mar solo en el mar', bad === '', bad)
  const p = park5(['brachiosaurus', 'velociraptor', 'mosasaurus'], 402)
  p.setMode('park')
  check('en el Parque, los que viven en él y respiran aire', p.farVoices().join() === 'sauropod,raptor', p.farVoices().join())
  check('vacío, nadie', (() => { const w = newWorld(403); w.setMode('park'); return w.farVoices().length === 0 })())
  const calls = m.farCallers(['sauropod', 'theropod'], 'clear'), storm = m.farCallers(['sauropod', 'theropod'], 'storm')
  check('uno cada medio minuto largo, y con tormenta aún menos', 1 / calls.reduce((n, c) => n + 1 / c.every, 0) >= 30 && storm.every((c, i) => c.every > calls[i].every && Number.isFinite(c.every)))
  const near = m.bakeVoice('theropod', 0), away = m.bakeFar('theropod', 0)
  check('la voz lejana es más oscura, más floja y se alarga con el eco', bright9(away) < bright9(near) * 0.7 && Math.sqrt(energy9(away) / away.length) < 0.031 && away.length > near.length && away.every(Number.isFinite), `${bright9(away)} ${bright9(near)}`)
  check('se guarda, y un valor raro no lo enciende', (() => { const w = newWorld(404); w.settings = { ...w.settings, natureOnly: true }; return reopen5(w).settings.natureOnly === true && [7, 'x', null, {}].every((v) => reopen5(w, (o) => { o.settings.natureOnly = v }).settings.natureOnly === false) })())
}

if (section('Lista 5 · 82. La música del Parque según la noche, la lluvia y la fiesta')) {
  let h = 2166136261
  for (const sc of m.MUSIC_SCENES) for (const night of [false, true]) {
    if (night && m.ARRANGED.has(sc)) continue
    const c = new m.Composer(rngOf(9), sc)
    for (let i = 0; i < 90; i++) {
      const b = c.next('calm', night)
      h = fnv(h, JSON.stringify([b.beats, +b.beatSeconds.toFixed(6), b.notes.map((n) => [n.voice, n.midi, +n.beat.toFixed(4), +n.length.toFixed(4), +n.velocity.toFixed(4)])]))
    }
  }
  check('sin lluvia ni fiesta, las 20 piezas suenan nota por nota como antes', h >>> 0 === 2164939026, String(h >>> 0))
  for (const scene of [...m.ARRANGED]) {
    const plain = calm9(scene), rain = calm9(scene, { air: { rain: true, fest: 0 } }), night = calm9(scene, { night: true }), fest = calm9(scene, { air: { rain: false, fest: 1 } }), wet = calm9(scene, { night: true, air: { rain: true, fest: 1 } })
    const per = (r, k) => r.count(k) / r.bars.length
    // La misma noche sin arreglar, para comparar.
    m.ARRANGED.delete(scene)
    const dark = calm9(scene, { night: true })
    m.ARRANGED.add(scene)
    const dry = (r) => r.notes.length - r.count('kalimba')
    const comp = scene === 'sanctuary' ? 'piano' : 'harp'
    check(`${scene}: con lluvia va algo más despacio, nunca se arrastra`, rain.beat > plain.beat * 1.015 && rain.beat < plain.beat * 1.06 && wet.beat < plain.beat * 1.2, `${plain.beat} ${rain.beat} ${wet.beat}`)
    check(`${scene}: y con menos dedos en el acompañamiento`, per(rain, comp) < per(plain, comp) && per(night, comp) < per(dark, comp) && night.beat > dark.beat, `${per(plain, comp)} ${per(rain, comp)} · ${per(dark, comp)} ${per(night, comp)}`)
    check(`${scene}: caen gotas de kalimba solo cuando llueve`, per(rain, 'kalimba') > per(plain, 'kalimba') + 0.3 && per(rain, 'kalimba') < per(plain, 'kalimba') + 1.6, `${per(plain, 'kalimba')} ${per(rain, 'kalimba')}`)
    check(`${scene}: en fiesta va más viva y con más notas, y bajo la lluvia se recoge`, fest.beat < plain.beat && fest.notes.length / fest.bars.length > plain.notes.length / plain.bars.length * 1.04 && dry(wet) < dry(fest), `${plain.notes.length} ${fest.notes.length} ${dry(wet)}`)
    const all = [rain, night, fest, wet].flatMap((r) => r.notes)
    check(`${scene}: siempre en calma: sin tambores ni metales, y todo en su registro`, all.every((n) => n.velocity > 0 && n.velocity <= 1 && n.midi >= 28 && n.midi <= 103 && Math.abs(n.shift) < 0.5 && !['drum', 'snare', 'conga', 'cymbal', 'horn', 'stacc'].includes(n.voice)), JSON.stringify(all.find((n) => !(n.velocity > 0 && n.velocity <= 1 && n.midi >= 28 && n.midi <= 103))))
  }
  const other = calm9('jungle'), same = calm9('jungle', { air: { rain: true, fest: 1 } })
  check('las piezas de las islas no cambian', JSON.stringify(other.bars) === JSON.stringify(same.bars))
}

if (section('Lista 5 · 83. La acústica de cada piso')) {
  for (const place of m.SOUND_PLACES.filter((x) => x !== 'open')) {
    const [l, r] = m.placeEcho(place, 32000)
    check(`${place}: eco limpio, de la misma fuerza a los dos lados y distinto en cada uno`, [l, r].every((x) => x.every(Number.isFinite) && Math.abs(energy9(x) - 1) < 0.01) && l.some((v, i) => Math.abs(v - r[i]) > 1e-3) && l.length < 32000 * 1.8)
    check(`${place}: se apaga del todo`, energy9(l.subarray(Math.floor(l.length * 0.9))) < 0.01 && Math.abs(l[l.length - 1]) < 1e-3)
  }
  const tail = (p) => { const [x] = m.placeEcho(p, 32000); let e = 0, k = 0; while (e < 0.9) e += x[k] ** 2, k++; return k / 32000 }
  check('la mina resuena más que el agua', tail('mine') > tail('sea') * 1.5, `${tail('mine')} ${tail('sea')}`)
  const T = m.PLACE_TONE
  check('al aire libre no se toca nada', T.open.echo === 0 && T.open.low >= 18000 && T.open.high <= 20)
  check('bajo el agua se pierden los agudos; en el cielo, el retumbe', T.sea.low < 1200 && T.sky.low >= 18000 && T.sky.high > 80 && T.mine.echo > T.sky.echo && T.mine.low > T.sea.low * 3)
}

if (section('Lista 5 · 84. Los coros del Parque')) {
  const listen = (ids, phase, rain, seconds = 420, edit = () => {}) => {
    const w = park5(ids, 411, 2)
    w.settings = { ...w.settings, weatherEnabled: rain, parkTour: false }
    w.setMode('park')
    edit(w)
    const heard = []
    let now = NOW, poses = 0, notes = 0
    for (let i = 0; i < seconds * 10; i++) {
      w.dayNight.setOverride(phase)
      if (rain) { w.weather.kind = 'rain'; w.weather.timer = 99 }
      w.update(0.1, now += 100)
      for (const e of w.events.drain()) if (e.type === 'choir') {
        heard.push({ at: i / 10, ...e })
        if (w.park.walkers.some((x) => x.pose === 'roar' && x.bubble === 'note')) notes++
        if (w.park.walkers.some((x) => x.pose === 'roar')) poses++
      }
    }
    return { heard, parts: heard.map((e) => e.part), poses, notes, w }
  }
  const HADRO = ['parasaurolophus', 'edmontosaurus'].filter((id) => m.SPECIES[id]), WET = [...m.AMPHIBIOUS].slice(0, 2)
  check('hay a quién oír', HADRO.length === 2 && HADRO.every(m.trumpets) && WET.length === 2)
  const dusk = listen(HADRO, 'dusk', false)
  check('al atardecer, dos trompetean por turnos y acaban a dúo', dusk.parts.length >= 8 && dusk.parts.length % 4 < 4 && dusk.parts.slice(0, 4).join() === 'duskCall,duskAnswer,duskCall,duskAnswer', dusk.parts.join())
  check('levantan la cabeza al cantar', dusk.poses === dusk.heard.length && dusk.notes > 0, `${dusk.poses}/${dusk.heard.length}`)
  const starts = dusk.heard.filter((e, i) => i % 4 === 0).map((e) => e.at)
  check('sin agobiar: más de un minuto entre un coro y el siguiente', starts.length >= 2 && starts.every((t, i) => i === 0 || t - starts[i - 1] > 60), starts.join())
  check('cada voz, por su lado de la pantalla y sin salirse', dusk.heard.every((e) => Math.abs(e.pan) <= m.PARK_CHOIR.pan))
  const rain = listen([...HADRO, ...WET], 'day', true)
  check('con lluvia contestan los anfibios, dos frases cortas', rain.parts.length >= 4 && rain.parts.every((p) => p.startsWith('rain')) && rain.parts.slice(0, 2).join() === 'rainCall,rainAnswer', rain.parts.join())
  check('de día y sin lluvia, nadie', listen([...HADRO, ...WET], 'day', false, 200).parts.length === 0)
  check('un solo hadrosaurio no canta a dúo', (() => { const r = listen([], 'dusk', false, 120, (w) => w.park.addDino(HADRO[0], false)); return r.parts.length === 0 })())
  check('desde la expedición no se oyen', listen(HADRO, 'dusk', false, 120, (w) => w.setMode('expedition')).parts.length === 0)
  check('siempre al volumen de oficina', m.CHOIR.gain <= 0.35 && m.CHOIR.lowpass <= 1500 && m.CHOIR_PARTS.every((p) => { const x = m.bakeChoir(p); return x.every(Number.isFinite) && peak9(x) < 0.4 }))
}

if (section('Lista 5 · 85. Favoritas de la gramola, por turnos')) {
  const mu = new m.MusicSystem(rngOf(2))
  mu.play()
  const favs = ['jungle', 'lagoon', 'mist']
  const prefs = (o) => mu.applyPrefs({ ...m.DEFAULT_SETTINGS, ...o })
  prefs({ musicPiece: 'favorites', musicFavs: favs })
  check('empieza por la primera marcada, en su cara tranquila', mu.choose('calm', false) === 'jungle' && mu.moodFor({ park: false, boss: true, peaceful: false, focus: false }, 0) === 'calm')
  const lap = [mu.choose('calm', false)]
  for (let k = 0; k < 3; k++) { const up = mu.upNext; mu.turnFavourite(); lap.push(mu.choose('calm', true)); if (up !== lap.at(-1)) lap.push('?') }
  check('pasan todas, en orden, y vuelve a empezar', lap.join() === 'jungle,lagoon,mist,jungle', lap.join())
  mu.turnFavourite(-1)
  check('hacia atrás, también', mu.choose('calm', false) === 'mist')
  prefs({ musicPiece: 'auto', musicFavs: favs })
  mu.scene = 'lagoon'
  mu.choose('calm', false)
  prefs({ musicPiece: 'favorites', musicFavs: favs })
  check('si ya suena una de ellas, sigue sin cortarse', mu.choose('calm', false) === 'lagoon')
  prefs({ musicPiece: 'favorites', musicFavs: ['jungle', 'mist'] })
  check('al desmarcar la que suena, pasa a otra', favs.includes(mu.choose('calm', false)) && mu.choose('calm', false) !== 'lagoon')
  prefs({ musicPiece: 'favorites', musicFavs: ['mist'] })
  check('con una sola no hay turno: se repite', mu.upNext === null && mu.choose('calm', false) === 'mist')
  prefs({ musicPiece: 'favorites', musicFavs: [] })
  mu.scene = 'dunes'
  check('sin ninguna, manda el lugar', mu.upNext === null && mu.choose('calm', false) === 'dunes' && mu.favourite === null)
  let bad = ''
  for (const id of m.MUSIC_SCENES) {
    const c = new m.Composer(rngOf(5), id)
    let bars = 0, seconds = 0, last = null
    if (c.turned) bad = `${id}: acabada antes de empezar`
    do { last = c.next('calm', false); bars++; seconds += last.beats * last.beatSeconds } while (!c.turned && bars < 400)
    if (!c.turned || last.notes.length > 0 || seconds < 60 || seconds > 420) bad = `${id}: ${bars} compases, ${seconds.toFixed(0)} s, ${last.notes.length} notas al final`
  }
  check('el relevo llega con la vuelta entera, tras el silencio y en la barra del compás', bad === '', bad)
  check('la lista se limpia al abrir: sin repetidas ni inventadas, en el orden de la gramola', m.parseFavs(['mist', 'x', 'jungle', 'mist', 4, null]).join() === m.MUSIC_SCENES.filter((s) => s === 'mist' || s === 'jungle').join() && JUNK.every((v) => m.parseFavs(v).length === 0))
  check('y se guarda', (() => { const w = newWorld(421); w.settings = { ...w.settings, musicPiece: 'favorites', musicFavs: ['jungle', 'mist'] }; const s = reopen5(w).settings; return s.musicPiece === 'favorites' && s.musicFavs.join() === 'jungle,mist' })())
}

if (section('Lista 5 · 86. El ascensor y el helicóptero se oyen')) {
  for (const [name, order, key, first] of [['mina', 'orderMine', 'mineVisit', 'down'], ['cielo', 'orderSky', 'skyVisit', 'heli']]) {
    const w = newWorld(431)
    w.skipOnboarding()
    w.settings = { ...w.settings, weatherEnabled: false }
    w.setMode('expedition')
    let now = NOW, bad = ''
    const seen = []
    for (let i = 0; i < 9000 && !(seen.length >= 4 || (seen.includes(first) && w[key].phase === 'off')); i++) {
      if (i % 20 === 0 && !seen.length) w[order]()
      if (i > 0 && w[key].phase === 'work' && seen.at(-1) === null) w[key].leave?.()
      w.update(0.1, now += 100)
      if (!w.resting && (w.riding !== null) !== (w[key].phase === 'ride')) bad = `${w.riding} en ${w[key].phase}`
      if (seen.at(-1) !== w.riding) seen.push(w.riding)
    }
    check(`${name}: suena mientras dura el viaje, y solo entonces`, bad === '' && seen.includes(first), `${bad} ${seen.join()}`)
    if (name === 'mina') check('mina: baja soltando cable', seen.find((x) => x !== null) === 'down', seen.join())
  }
  check('en el Parque no viaja nadie', (() => { const w = newWorld(432); w.setMode('park'); return w.riding === null })())
  for (const k of m.RIDES) {
    const x = m.bakeRide(k)
    let step = 0
    for (let i = 1; i < x.length; i++) step = Math.max(step, Math.abs(x[i] - x[i - 1]))
    check(`${k}: suave y sin salto al repetirse`, x.every(Number.isFinite) && peak9(x) < 0.2 && Math.abs(x[0] - x[x.length - 1]) <= step, `${peak9(x)} ${Math.abs(x[0] - x[x.length - 1])} ${step}`)
  }
}

if (section('Lista 5 · 87. Micro-celebración al descubrir algo')) {
  const w = park5([], 441)
  w.setMode('expedition')
  w.events.drain()
  const kinds = () => w.events.drain().filter((e) => e.type === 'unlock').map((e) => e.what).join()
  w.keepPhoto('triceratops', 10, 'roar', 3, 100, false, 0)
  const once = kinds()
  w.keepPhoto('triceratops', 10, 'roar', 3, 100, false, 0)
  check('avisa la primera vez que se ve una especie, y ninguna más', once === 'species' && kinds() === '')
  let done = ''
  for (let k = 0; k < 400 && done === ''; k++) { const d = w.lab.dropPiece('fern_valley', null); if (d) w.gainPiece(d, 100, false); done = kinds() }
  check('y al completar un esqueleto', done === 'skeleton', done)
  const p = w.particles
  p.particles.length = 0
  p.groundY = 124
  const before = p.particles.length
  check('caen pétalos de verdad, dentro del cupo', w.celebrate('species', 40) && p.particles.length - before === m.CELEBRATE.petals && p.particles.length <= m.LIMITS.particles && p.particles.every((q) => q.sway > 0 && q.vy > 0))
  check('no se encadenan', !w.celebrate('skeleton', 40))
  let low = true, rested = 0
  for (let i = 0; i < 90; i++) { p.update(0.1); rested = Math.max(rested, p.particles.filter((q) => q.sway === 0).length); if (p.particles.some((q) => q.y > 124 || !Number.isFinite(q.x))) low = false }
  check('llegan al suelo, se posan y se van solos', low && rested > 0 && p.particles.length === 0, String(rested))
  check('el cupo de 60 no se pasa nunca', (() => { for (let i = 0; i < 9; i++) p.petals(50, 50, 40, ['#fff'], 20); const n = p.particles.length; p.particles.length = 0; return n === m.LIMITS.particles })())
  w.time += 60
  const s = w.settings
  const never = [{ meeting: true }, { peaceful: true }, { strip: 'mini' }].filter((o) => { w.settings = { ...s, ...o }; return w.celebrate('species', 40) })
  w.settings = s
  check('en una reunión, en calma y en la cinta mínima, nada', never.length === 0 && p.particles.length === 0, JSON.stringify(never))
  w.lowPower = true
  check('con batería, la mitad', w.celebrate('species', 40) && p.particles.length === m.CELEBRATE.few)
}

if (section('Lista 5 · 88. Tres sonidos para la Tableta')) {
  check('clásico de serie, y las tres opciones se guardan', m.DEFAULT_SETTINGS.uiSound === 'classic' && m.UI_SOUNDS.every((id) => { const w = newWorld(451); w.settings = { ...w.settings, uiSound: id }; return reopen5(w).settings.uiSound === id }))
  check('un valor raro vuelve al clásico', JUNK.every((v) => { const w = newWorld(452); return reopen5(w, (o) => { o.settings.uiSound = v }).settings.uiSound === 'classic' }))
  let bad = ''
  for (const k of m.TABLET_SOUNDS) {
    const wood = m.bakeWood(k), old = m.bakeEffect(k)
    if (!wood.every(Number.isFinite) || peak9(wood) > 0.4 || wood.length === 0) bad = `${k}: roto`
    if (energy9(wood) / wood.length > energy9(old) / old.length) bad = `${k}: más fuerte que el clásico`
    if (bright9(wood) > bright9(old)) bad = `${k}: más agudo (${bright9(wood).toFixed(3)} / ${bright9(old).toFixed(3)})`
  }
  check('la madera es más floja y más cálida que el clásico en todos', bad === '', bad)
  check('las voces, las campanas y las alarmas no dependen de esto', ['roar', 'warn', 'bellField', 'eyeDone', 'shutter'].every((k) => !m.isTabletSound(k)) && ['click', 'tab'].every(m.isTabletSound))
}

if (section('Lista 5 · 89. «Sonando ahora»')) {
  const d = m.DEFAULT_SETTINGS
  check('puesto de serie; se quita y se guarda', d.musicLabel === true && (() => { const w = newWorld(461); w.settings = { ...w.settings, musicLabel: false }; return reopen5(w).settings.musicLabel === false })())
  check('solo cuando no estorba', m.labelFits(d) && [{ musicLabel: false }, { meeting: true }, { peaceful: true }, { viewMode: 'focus' }, { strip: 'mini' }].every((o) => !m.labelFits({ ...d, ...o })))
  check('tres segundos, y nunca dos seguidos', m.LABEL_MS === 3000 && m.LABEL_GAP_MS > m.LABEL_MS * 2)
}

if (section('Lista 5 · 90. El limitador maestro')) {
  const loose = files('src/audio').filter((f) => !f.endsWith('Limiter.ts') && /\.destination\b/.test(readFileSync(f, 'utf8')))
  check('nada sale al altavoz sin pasar por él', loose.length === 0 && /connect\(ctx\.destination\)/.test(readFileSync(path.join(root, 'src/audio/Limiter.ts'), 'utf8')), loose.join())
  const outside = files('src').filter((f) => !f.includes(`${path.sep}audio${path.sep}`) && /new AudioContext|\.createGain\(/.test(readFileSync(f, 'utf8')))
  check('ni hay otro audio fuera de esa carpeta', outside.length === 0, outside.join())
  const rng = rngOf(3)
  let worst = 0, least = 1
  for (let i = 0; i < 500; i++) {
    const top = m.shareOut({ music: rng() * 1.5, fx: rng() * 0.6, nature: rng() * 0.5 })
    const sum = top.music + top.fx + top.nature
    worst = Math.max(worst, sum); least = Math.min(least, sum, top.music, top.fx, top.nature)
  }
  check('los techos suman siempre menos que el tope', worst <= m.CEILING + 1e-9 && m.CEILING < 1 && least >= 0, String(worst))
  check('en silencio no se guarda sitio a nadie', Object.values(m.shareOut({ music: 0, fx: 0, nature: 0 })).every((v) => v === 0) && near4(m.shareOut({ music: 0.4, fx: 0, nature: 0 }).music, m.CEILING))
  const def = m.shareOut({ music: 0.5 * m.PEAK.music, fx: 0.5 * m.PEAK.fx, nature: 0.35 * m.PEAK.nature })
  check('con los volúmenes de fábrica cabe entera la música en calma', def.music >= 0.5 * 0.86 && def.fx >= 0.3 && def.nature >= 0.17, JSON.stringify(def))
  const curve = m.softCeiling()
  check('la curva no pasa de 1 ni se dobla', peak9(curve) <= 1 && curve.every((v, i) => i === 0 || v >= curve[i - 1]) && Math.abs(curve[Math.floor(curve.length * 0.75)] - 0.5) < 0.01)
  const sh = new m.Shares()
  sh.update({ music: 0.5, fx: 0.3, nature: 0.2 }, 0.2)
  const soon = sh.update({ music: 0, fx: 0.3, nature: 0.2 }, 0.2)
  let late = soon
  for (let i = 0; i < 60; i++) late = sh.update({ music: 0, fx: 0.3, nature: 0.2 }, 0.2)
  check('lo que se apaga conserva su sitio mientras se funde, y luego lo cede', soon.music > 0.4 && late.music === 0 && late.fx > soon.fx)
  check('y lo que vuelve lo recupera al momento', near4(sh.update({ music: 0.5, fx: 0.3, nature: 0.2 }, 0.2).music, 0.5 * m.CEILING))
}

if (section('Lista 5 · 92. Tres partidas independientes')) {
  const { SaveSlots, ARCHIVE_DIR, createSaveStore, leaveCarry, takeCarry, slotCard, SAVE_SLOTS, isSaveSlot, IpcChannel } = m
  const dirs = []
  const temp = () => { const d = mkdtempSync(path.join(os.tmpdir(), 'af-slots-')); dirs.push(d); return d }
  const read = (...p) => readFileSync(path.join(...p), 'utf8')
  const list = (...p) => { try { return readdirSync(path.join(...p)).sort().join() } catch { return '' } }
  const game = (seed, extra = {}) => { const w = newWorld(seed); return JSON.stringify({ ...w.toSaveData(NOW), ...extra }) }
  const [a, b, c] = [game(11), game(22), game(33)]
  check('hay tres ranuras y nada más', SAVE_SLOTS.join() === '1,2,3' && [0, 4, 1.5, '1', null].every((x) => !isSaveSlot(x)))

  // Migración: la partida de siempre pasa a la primera ranura y los archivos de antes no se tocan.
  const old = temp()
  writeFileSync(path.join(old, 'save.json'), a)
  writeFileSync(path.join(old, 'save.bak.1.json'), b)
  writeFileSync(path.join(old, 'save.bak.2.json'), c)
  const s = new SaveSlots(old)
  check('la partida de antes es la primera', s.active === 1 && s.load(1).data === a && s.load(2).data === null && s.load(3).data === null)
  check('y sus archivos siguen donde estaban', read(old, 'save.json') === a && read(old, 'save.bak.1.json') === b && read(old, 'save.bak.2.json') === c)
  check('con sus dos copias', read(old, 'slot1', 'save.bak.1.json') === b && read(old, 'slot1', 'save.bak.2.json') === c && !list(old).includes('nuevo'))
  // No se vuelve a traer, aunque la primera quede vacía.
  s.select(2)
  s.archive(1, NOW)
  check('vaciada, no revive la de antes', new SaveSlots(old).load(1).data === null)

  // Independencia: escribir en una no toca las otras ni sus copias.
  const root3 = temp()
  const t3 = new SaveSlots(root3)
  t3.write(1, a, false, NOW)
  t3.write(2, b, false, NOW)
  t3.write(1, c, true, NOW + 1)
  t3.write(1, a, true, NOW + 2)
  check('cada una guarda lo suyo', t3.load(1).data === a && t3.load(2).data === b && t3.load(3).data === null)
  check('las copias son de cada una', read(root3, 'slot1', 'save.bak.1.json') === c && read(root3, 'slot1', 'save.bak.2.json') === a && list(root3, 'slot2') === 'save.json')
  t3.select(2)
  check('se recuerda la abierta', new SaveSlots(root3).active === 2)
  writeFileSync(path.join(root3, 'slots.json'), '{roto')
  check('un índice roto no pierde nada', new SaveSlots(root3).active === 1 && new SaveSlots(root3).load(1).data === a && new SaveSlots(root3).load(2).data === b)

  // Daños: la copia más reciente, el temporal ya comprobado y, sin nada válido, se dice.
  writeFileSync(path.join(root3, 'slot1', 'save.json'), a.slice(0, 200))
  const fixed = t3.load(1)
  check('dañada: entra la copia', fixed.data === c && fixed.recoveredFromBackup === true)
  writeFileSync(path.join(root3, 'slot2', 'save.tmp.json'), c)
  renameSync(path.join(root3, 'slot2', 'save.json'), path.join(root3, 'slot2', 'otro.json'))
  check('un corte a media escritura no pierde la partida', t3.load(2).data === c && t3.load(2).ok)
  t3.write(3, a, false, NOW)
  writeFileSync(path.join(root3, 'slot3', 'save.json'), '{}')
  check('sin copia válida, avisa', !t3.load(3).ok && t3.load(3).data === null)
  check('no escribe lo que no es una partida', !t3.write(3, '{}').ok && !t3.write(3, 'x').ok && !t3.write(3, 7).ok)

  // Vaciar: aparte y recuperable; de la abierta solo se saca copia.
  const root4 = temp()
  const t4 = new SaveSlots(root4)
  t4.write(1, a, false, NOW)
  t4.write(2, b, false, NOW)
  t4.archive(2, NOW)
  t4.archive(1, NOW)
  const kept = readdirSync(path.join(root4, ARCHIVE_DIR))
  check('vaciar la guarda aparte', t4.load(2).data === null && kept.length === 2 && kept.some((d) => read(root4, ARCHIVE_DIR, d, 'save.json') === b))
  check('la abierta no se vacía', t4.load(1).data === a && kept.some((d) => read(root4, ARCHIVE_DIR, d, 'save.json') === a))
  check('lo de la nube anterior al vaciado no vuelve', !t4.fresher(2, NOW - 1) && t4.fresher(2, NOW + 1) && !new SaveSlots(root4).fresher(2, NOW))
  t4.write(2, c, false, NOW + 5)
  t4.archive(2, NOW)
  check('dos el mismo segundo no se pisan', readdirSync(path.join(root4, ARCHIVE_DIR)).length === 3)

  // Desde el juego: cada escritura lleva su ranura, también la que quedó a medias al cambiar.
  const disk = { 1: a, 2: null, 3: null }
  const order = []
  let active = 1
  const later = []
  const bridge = {
    loadSave: async () => ({ ok: true, slot: active, data: disk[active] }),
    writeSave: (slot, text) => new Promise((r) => later.push(() => { disk[slot] = text; order.push(slot); r({ ok: true }) })),
    writeSaveSync: (slot, text) => { disk[slot] = text; order.push(slot); return { ok: true } },
    saveSlots: async () => SAVE_SLOTS.map((slot) => ({ ok: true, slot, data: disk[slot] })),
    selectSlot: async (slot) => { active = slot; return true },
    archiveSlot: async (slot) => { disk[slot] = null; return true },
  }
  const box = () => { const o = new Map(); return { getItem: (k) => o.get(k) ?? null, setItem: (k, v) => void o.set(k, String(v)), removeItem: (k) => void o.delete(k), keys: () => [...o.keys()] } }
  const one = createSaveStore(bridge, box(), 'k')
  await one.load()
  one.write(b)
  await one.select(2)
  const two = createSaveStore(bridge, box(), 'k')
  const empty = await two.load()
  two.writeNow(c)
  later.forEach((f) => f())
  check('lo que faltaba por escribir va a su partida', one.slot === 1 && two.slot === 2 && empty.text === null && disk[1] === b && disk[2] === c && order.join() === '2,1')
  check('las tres a la vista', (await two.slots()).map((x) => x.text !== null).join() === 'true,true,false')
  // En el navegador, la primera conserva su clave.
  const web = box()
  web.setItem('k', a)
  const w1 = createSaveStore(undefined, web, 'k')
  check('en el navegador, la de siempre es la primera', (await w1.load()).text === a && w1.slot === 1)
  await w1.select(3)
  const w3 = createSaveStore(undefined, web, 'k')
  check('y cada una tiene su clave', (await w3.load()).text === null && w3.slot === 3 && w3.writeNow(b) && web.getItem('k') === a && web.getItem('k.slot3') === b)
  await w3.archive(1)
  check('vaciar en el navegador deja copia', web.getItem('k') === null && web.keys().some((k) => k.startsWith('k.archive.1.') && web.getItem(k) === a))

  // Los ajustes cruzan a una partida nueva; el recado se lee una vez y uno roto no estorba.
  const mail = box()
  leaveCarry(mail, { slot: 2, settings: { locale: 'fr', strip: 'compact' } })
  const got = takeCarry(mail)
  check('los ajustes cruzan una sola vez', got.slot === 2 && m.parseSettings(got.settings).locale === 'fr' && takeCarry(mail) === null)
  for (const bad of ['{', 'null', '7', '{"slot":9}', '[]']) { mail.setItem('amber.slot', bad); check(`recado roto ${bad}`, takeCarry(mail) === null) }

  // La vista previa.
  const p5 = park5(['trex', 'triceratops'])
  p5.livery.crest = { shield: 'hex', icon: 'claw', field: 3, mark: 0 }
  const card = slotCard(JSON.stringify(p5.toSaveData(NOW)))
  check('la tarjeta dice emblema, semilla y especies', card.livery.crest.shield === 'hex' && card.seed === p5.expedition.campaign.seed && card.species === m.previewOf(m.parseSaveText(JSON.stringify(p5.toSaveData(NOW))), m.SAVE.version).species)
  check('una ranura libre o ilegible no tiene tarjeta', slotCard(null) === null && slotCard('{') === null && slotCard(JSON.stringify({ version: 9999 })) === null)
  check('los canales no se repiten', new Set(Object.values(IpcChannel)).size === Object.values(IpcChannel).length)
  for (const d of dirs) rmSync(d, { recursive: true, force: true })
}
if (section('Lista 5 · 93. Pionero de la Demo')) {
  const { PIONEER, PIONEER_CREST, isPioneer, ownCrest, framesShown, frameUnlocked, PHOTO_FRAME_IDS, cosmeticMask } = m
  const w = newWorld(5)
  const raw = w.toSaveData(NOW)
  const open = (edit) => { const g = structuredClone(raw); edit(g); const x = newWorld(1); x.load(parseSaveText(JSON.stringify(g)), NOW); return x }
  const full = open(() => {})
  check('sin demo no hay obsequio', !isPioneer(full.endgame.archive) && !framesShown(full.endgame.archive).includes('pioneer') && full.findCrest(PIONEER_CREST, full.endgame.archive) === null && !full.setPackCrest(PIONEER_CREST))
  const demo = open((g) => { g.demo = true })
  check('una partida de la demo lo trae', demo.endgame.archive.pioneer === PIONEER.given && frameUnlocked('pioneer', demo.endgame.archive) && framesShown(demo.endgame.archive).length === PHOTO_FRAME_IDS.length)
  check('el progreso es el mismo', demo.expedition.campaign.seed === w.expedition.campaign.seed && demo.funds === w.funds)
  check('el emblema se pone y se ve', demo.setPackCrest(PIONEER_CREST) && demo.crest.art.figure.length === 11 && demo.crest === ownCrest(PIONEER_CREST, demo.endgame.archive))
  demo.greetPioneer()
  const again = newWorld(1)
  again.load(parseSaveText(JSON.stringify(demo.toSaveData(NOW))), NOW)
  check('saluda una sola vez y no se pierde', again.endgame.archive.pioneer === PIONEER.greeted && again.crest.art !== undefined)
  // Quien ya la había pasado al juego completo antes de existir el obsequio también lo recibe.
  check('también para quien la trajo antes', open((g) => { g.routine.fromDemo = true }).endgame.archive.pioneer === PIONEER.given)
  // Va en el archivo histórico: sobrevive a la Nueva Reserva.
  check('un archivo trucado se corrige', open((g) => { g.endgame.archive.pioneer = 99 }).endgame.archive.pioneer <= 2 && open((g) => { g.endgame.archive.pioneer = 'x' }).endgame.archive.pioneer === 0)
  const quietOne = open((g) => { g.demo = true })
  const said = []
  quietOne.toasts.push = (title) => said.push(title)
  run5(quietOne, 4)
  check('el marco no avisa como si se hubiera ganado jugando', cosmeticMask(quietOne.endgame.archive) > cosmeticMask(full.endgame.archive) && !said.includes(m.t('toast.frame')), said.join())
  const figure = demo.crest.art.figure
  check('la brújula es un dibujo de 11×11', figure.every((r) => r.length === 11 && /^[.#+-]+$/.test(r)))
}
if (section('Lista 5 · 94. Seis semillas destacadas')) {
  const { CURATED, CURATED_IDS, curatedOf, curatedFacts, Island, MineField, newMineIsle, SkyField, newSkyIsle } = m
  const biomes = m.BIOME_IDS.filter((b) => m.isPlayableBiome(b))
  check('son seis, con nombre, isla y semilla propias', CURATED_IDS.length === 6 && new Set(CURATED_IDS.map((id) => CURATED[id].seed)).size === 6 && new Set(CURATED_IDS.map((id) => CURATED[id].biome)).size === 6)
  check('se reconocen por su número', CURATED_IDS.every((id) => curatedOf(CURATED[id].seed) === id && m.seedFrom(String(CURATED[id].seed)) === CURATED[id].seed) && curatedOf(2024) === null)
  // Lo que se dice de cada una, contado en el terreno…
  const told = { giants: [6, 6], ring: [5, 538], bones: [10, 21], polar: [35, 6], nests: [8, 6], abyss: [10, 12] }
  for (const id of CURATED_IDS) check(`${id}: las cifras son las suyas`, curatedFacts(id).join() === told[id].join(), curatedFacts(id).join())
  // …y de verdad por encima de lo corriente: ninguna de cien semillas cualesquiera la supera en lo suyo.
  const score = { giants: ([a, b]) => a + b, ring: ([a, b]) => a * 1000 + b, bones: ([, b]) => -b, polar: ([a]) => a, nests: ([a]) => a, abyss: ([a, b]) => Math.min(a, b) }
  for (const id of CURATED_IDS) {
    const own = score[id](curatedFacts(id))
    let over = 0
    for (let s = 0; s < 100; s++) if (score[id](curatedFacts(id, 90_000 + s * 7)) > own) over++
    check(`${id}: destaca en lo que promete`, over === 0, `${over} de 100 la superan`)
  }
  // Los 16 niveles de sus 14 islas están completos.
  for (const id of CURATED_IDS) {
    const bad = []
    for (const b of biomes) {
      const isle = new Island(b, CURATED[id].seed)
      const mine = new MineField(b, newMineIsle(isle.seed))
      const sky = new SkyField(b, newSkyIsle(isle.seed))
      if (new Set(isle.marks.map((q) => q.bit)).size !== 6 || isle.herds.length !== 6 || !Number.isFinite(isle.mineX + isle.padX + isle.wonder.x)) bad.push(`${b} isla`)
      if (mine.bones.length !== 10 || mine.caves.length < 10) bad.push(`${b} mina`)
      if (sky.rows.length !== 5 || sky.rows.some((r) => r.peaks.filter((p) => p.kind === 'camp').length !== 1)) bad.push(`${b} cielo`)
    }
    check(`${id}: 14 islas con sus 16 niveles`, bad.length === 0, bad.slice(0, 4).join())
  }
  // Desembarcar en una conserva lo ganado y se puede jugar.
  const w = park5(['triceratops'])
  const kept = [w.park.speciesCount, w.funds]
  check('se cambia de mundo sin perder nada', w.setSeed(CURATED.ring.seed) && w.expedition.campaign.seed === CURATED.ring.seed && w.park.speciesCount === kept[0] && w.funds === kept[1])
  run5(w, 60)
  check('y se explora', Number.isFinite(w.funds) && w.expedition.campaign.seed === CURATED.ring.seed)
}
if (section('Lista 5 · 95. Modo Streamer')) {
  const { sanitizeWindowPrefs, DEFAULT_WINDOW_PREFS, activeShotKey, SHOT_KEYS, isShotKind, parseSettings, DEFAULT_SETTINGS, CLEAN_SHOT, SKY_FADE } = m
  const src = (f) => readFileSync(path.join(root, f), 'utf8')
  check('de entrada está apagado', DEFAULT_SETTINGS.streamer === false && DEFAULT_WINDOW_PREFS.streamer === false && parseSettings({}).streamer === false)
  check('se guarda y vuelve', parseSettings(JSON.parse(JSON.stringify({ ...DEFAULT_SETTINGS, streamer: true }))).streamer === true)
  check('un valor raro no lo enciende', JUNK.every((v) => v === true || (parseSettings({ streamer: v }).streamer === false && sanitizeWindowPrefs({ ...DEFAULT_WINDOW_PREFS, streamer: v }).streamer === false)))
  check('el proceso principal lo recibe', sanitizeWindowPrefs({ ...DEFAULT_WINDOW_PREFS, streamer: true }).streamer === true)
  // El atajo: el que se haya elegido; sin ninguno, uno de la lista cerrada, y solo en este modo.
  check('sin elegir atajo hay uno para la captura', activeShotKey({ shotKey: 'none', streamer: true }) !== 'none' && SHOT_KEYS.includes(activeShotKey({ shotKey: 'none', streamer: true })))
  check('fuera de este modo no se ocupa ninguna tecla', activeShotKey({ shotKey: 'none', streamer: false }) === 'none')
  check('se respeta el atajo elegido', SHOT_KEYS.filter((k) => k !== 'none').every((k) => activeShotKey({ shotKey: k, streamer: true }) === k && activeShotKey({ shotKey: k, streamer: false }) === k))
  check('solo dos nombres de imagen', isShotKind('postal') && isShotKind('captura') && JUNK.every((v) => !isShotKind(v)) && !isShotKind('../captura'))
  // Sin notificaciones del sistema, por los dos lados.
  check('la página no pide notificaciones', /pomoNotify && !world\.settings\.meeting && !world\.settings\.streamer &&/.test(src('src/main.ts')))
  check('y el proceso principal tampoco las muestra', /settings\.window\.meeting \|\| settings\.window\.streamer\) return/.test(src('electron/main.ts')))
  // Ninguna ventana del sistema ni carpeta a la vista al guardar imágenes.
  const card = src('electron/cardExport.ts')
  check('las imágenes van a su carpeta sin abrir el diálogo', card.indexOf('if (streaming()) return writeShot') > 0 && card.indexOf('if (streaming()) return writeShot') < card.indexOf('showSaveDialog'))
  // Lo tuyo, sin nombre: Steam, música y paquetes.
  check('se oculta el nombre de Steam', /streamer \? t\('ui\.set\.steamHidden'\) : st\.personaName/.test(src('src/ui/tabs/SettingsTab.ts')))
  check('y los de la música y los paquetes', /streamer \? t\('music\.ownTrack'/.test(src('src/main.ts')) && /streamer \? t\('ui\.packs\.fileHidden'/.test(src('src/ui/packsBlock.ts')))
  const paths = m.LOCALES.filter((l) => /\{(path|dir|folder)\}|[A-Z]:\\\\|\/Users\/|AppData/.test(src(`src/i18n/locales/${l}.ts`)))
  check('ningún texto escribe una ruta del disco', m.LOCALES.length === 5 && paths.length === 0, paths.join())
  const shown = files('src/ui', /\.ts$/).filter((f) => /musicTracks\[|userData|\.filePath/.test(readFileSync(f, 'utf8')))
  check('ni la interfaz', shown.length === 0, shown.join())
  check('la captura recorta el cielo que se desvanece', CLEAN_SHOT.top === SKY_FADE && CLEAN_SHOT.scale > CLEAN_SHOT.small)
}

if (section('Lista 5 · 96. Reducir movimiento y fuente limpia')) {
  const { parseSettings, DEFAULT_SETTINGS, setSoft, soft, rocking, SOFT_NIGHT } = m
  const src = (f) => readFileSync(path.join(root, f), 'utf8')
  check('mientras nadie lo toque manda el sistema', DEFAULT_SETTINGS.reduceMotion === null && parseSettings({}).reduceMotion === null && /reduceMotion \?\? calmQuery\.matches/.test(src('src/main.ts')))
  check('lo elegido se guarda', [true, false].every((v) => parseSettings({ reduceMotion: v }).reduceMotion === v) && parseSettings({ cleanFont: true }).cleanFont === true && parseSettings({}).cleanFont === false)
  check('un valor raro vuelve al del sistema', JUNK.every((v) => typeof v === 'boolean' || (parseSettings({ reduceMotion: v }).reduceMotion === null && parseSettings({ cleanFont: v }).cleanFont === false)))
  setSoft(false, true)
  check('ni relámpagos ni flashes', soft.bolt === 0 && soft.flash === 0 && soft.beam === 1)
  check('ni vaivenes', rocking(3) === 0 && rocking(-2.5) === 0)
  setSoft(true, true)
  check('de noche en la oficina, además, faros suaves', soft.bolt === 0 && soft.flash === 0 && soft.beam === SOFT_NIGHT.beam)
  setSoft(true, false)
  check('y sin él, lo de siempre', soft.bolt === SOFT_NIGHT.bolt && rocking(3) === 3)
  setSoft(false, false)
  check('a plena luz nada cambia', soft.bolt === 1 && soft.flash === 1 && soft.beam === 1 && rocking(-2) === -2)
  // Vaivén de plantas y telas, y sacudidas: cada sitio que las dibuja lo pregunta.
  check('el viento se para', /export function wind\([^)]*\): number \{\n  if \(soft\.still\) return 0/.test(src('src/render/Motion.ts')) && /soft\.still/.test(src('src/render/scape/ScapeRenderer.ts')) && /soft\.still/.test(src('src/render/backgrounds/drawPlane.ts')))
  const loose = files('src/render', /\.ts$/).filter((f) => /(roll|bob|swing) = (Math\.round\()?Math\.sin\((w\.time|time|t) /.test(readFileSync(f, 'utf8'))).map((f) => path.basename(f))
  check('ningún vehículo cabecea por su cuenta', loose.filter((f) => f !== 'SafariRenderer.ts').length === 0, loose.join())
  check('la escena no se sacude', /s\.screenShake && !w\.still/.test(src('src/render/Renderer.ts')))
  // El paseo del Parque: no arranca solo, pero quien lo pide lo tiene.
  const w = park5(['triceratops', 'stegosaurus'])
  w.setMode('park')
  w.settings = { ...w.settings, parkTour: true }
  w.still = true
  run5(w, 1)
  const [asleep, x0] = [w.tours, w.park.camera.x]
  run5(w, 20)
  check('la cámara del Parque se queda quieta', !asleep && w.park.camera.x === x0, `${x0} → ${w.park.camera.x}`)
  w.tourAsked = true
  run5(w, 20)
  check('y pasea si se le pide', w.tours && w.park.camera.x !== x0)
  w.still = false
  w.tourAsked = false
  check('con el movimiento normal, pasea sola', w.tours)
  const css = src('src/ui/ui.css')
  check('las animaciones de la interfaz obedecen al ajuste, no al sistema', !/prefers-reduced-motion/.test(css) && (css.match(/html\.still /g) ?? []).length >= 8)
  const spun = [...css.matchAll(/([^{}\n]+)\{[^{}]*animation:[^{};]*infinite[^{}]*\}/g)].map((q) => q[1].trim()).filter((sel) => !css.includes(`html.still ${sel} { animation: none`))
  check('nada gira ni parpadea sin fin con menos movimiento', spun.length === 0, spun.join(' | '))
  check('la fuente limpia no es de ancho fijo', /html\.clean-font \{ --font: 'Segoe UI'[^}]*sans-serif;/.test(css))
}

if (section('Lista 5 · 97. Guía «?» de las pestañas')) {
  const { TAB_GUIDES, TAB_IDS, hasGuide, guideOpen, setGuide, LOCALES, tIn } = m
  const src = (f) => readFileSync(path.join(root, f), 'utf8')
  const tabs = Object.keys(TAB_GUIDES)
  check('Mapa, Parque y Laboratorio tienen guía', ['map', 'park', 'lab'].every((id) => tabs.includes(id) && hasGuide(id)) && tabs.every((id) => TAB_IDS.includes(id)) && !hasGuide('settings'))
  check('cuatro líneas cada una', tabs.every((id) => TAB_GUIDES[id].length === 4 && new Set(TAB_GUIDES[id].map(([, k]) => k)).size === 4))
  const long = LOCALES.flatMap((l) => tabs.flatMap((id) => TAB_GUIDES[id].filter(([, k]) => !tIn(l, k) || tIn(l, k).length > 125).map(([, k]) => `${l}:${k} ${tIn(l, k)?.length}`)))
  check('en los 5 idiomas, y breves', LOCALES.length === 5 && long.length === 0, long.join())
  check('de entrada, plegada', !guideOpen('map') && !guideOpen('lab'))
  setGuide('map')
  check('se despliega la de su pestaña y ninguna otra', guideOpen('map') && !guideOpen('park'))
  setGuide('settings')
  check('una pestaña sin guía no la abre', !guideOpen('settings') && !guideOpen('map'))
  setGuide(null)
  const tablet = src('src/ui/Tablet.ts')
  check('el botón «?» se puede pulsar y se anuncia desplegado', /this\.guideBtn = button\('\?'/.test(tablet) && /guideBtn\.setAttribute\('aria-expanded'/.test(tablet) && /setAttribute\('data-interactive', ''\)/.test(src('src/ui/dom.ts')))
  check('Escape la pliega antes que nada más', tablet.indexOf('if (guideOpen(this.current))') > 0 && tablet.indexOf('if (guideOpen(this.current))') < tablet.indexOf('if (!goHome()) return false'))
}

if (section('Lista 5 · 98. Diagnóstico anónimo')) {
  const { scrub, errorLine, ErrorLog, diagnosticText, parseSystemInfo, FpsMeter, DIAGNOSTIC, SYSTEM_FAILURES, STEAM_OFFLINE, IpcChannel } = m
  const src = (f) => readFileSync(path.join(root, f), 'utf8')
  // Nombres inventados: ninguno puede aparecer, venga como venga la ruta.
  const who = ['Lucia', 'Prado', 'lprado', 'Trufa']
  const nasty = [
    "ENOENT: no such file or directory, open 'C:\\Users\\Lucia Prado\\AppData\\Roaming\\Amber Frontier\\saves\\save.json'",
    'EPERM: operation not permitted, rename C:\\Users\\lprado\\save.tmp -> C:\\Users\\lprado\\save.json',
    'cannot open C:/Users/Lucia Prado/Music/Trufa.mp3',
    'cannot open \\\\SERVIDOR\\Lucia Prado\\Trufa.ogg',
    'cannot read /home/lprado/.config/Amber Frontier/slots.json',
    'cannot read ~/Trufa/slots.json',
    'Failed to load file:///C:/Users/Lucia%20Prado/AppData/Local/amber/index.html?x=lprado',
    `Unexpected token 'L', ..."name":"Lucia","pet":"Trufa"... is not valid JSON`,
    'Unexpected token in JSON: "Lucia Prado',
    'contact lucia.lprado@example.com',
    'user 76561198000000001 not found',
    'nickname \u00abTrufa\u00bb is taken',
    'nickname \u201cTrufa\u201d is taken',
    'fetch https://example.com/lprado/Trufa failed',
  ]
  const leak = nasty.filter((x) => who.some((n) => scrub(x).toLowerCase().includes(n.toLowerCase())) || /\d{9}|@|Users|home|[a-z]:[\\/]/i.test(scrub(x)))
  check('ni rutas, ni nombres, ni correos, ni números de cuenta', leak.length === 0, leak.map((x) => `${x} => ${scrub(x)}`).join(' | '))
  check('queda lo que sirve para arreglarlo', scrub("Cannot read properties of undefined (reading 'park')") === 'Cannot read properties of undefined (reading <park>)' && scrub('w.update is not a function') === 'w.update is not a function' && scrub("It isn't a number and/or a string") === "It isn't a number and/or a string")
  const err = new TypeError("Cannot read properties of null (reading 'width')")
  err.stack = `TypeError: ${err.message}\n    at Renderer.render (file:///C:/Users/Lucia%20Prado/AppData/Local/Programs/amber/resources/app.asar/dist/assets/index-Bx12.js:14:20233)`
  check('con el archivo del juego donde pasó, sin su carpeta', errorLine(err) === 'TypeError: Cannot read properties of null (reading <width>) (index-Bx12.js:14:20233)', errorLine(err))
  check('aguanta lo que se le tire', [...JUNK, Symbol('x'), 5n, () => 1].every((v) => typeof errorLine(v) === 'string') && scrub('a'.repeat(5000)).length <= 140)
  const log = new ErrorLog()
  const oops = (n) => new Error(`fallo ${n}`)
  for (let i = 0; i < 40; i++) log.add(oops(i % 4), NOW + i * 1000)
  for (let i = 0; i < 40; i++) log.add(oops(4 + (i % 9)), NOW + 40_000 + i * 1000)
  log.add(oops(3 + 9), NOW + 90_000)
  check('los errores repetidos se cuentan y solo quedan los últimos', log.total === 81 && log.notes.length === DIAGNOSTIC.errors && log.notes[0].text.startsWith('Error: fallo 12') && log.notes[0].times === 2 && new Set(log.notes.map((n) => n.text)).size === DIAGNOSTIC.errors, JSON.stringify(log.notes))
  // Fotogramas por segundo.
  const fps = new FpsMeter(100, 1)
  check('sin fotogramas no inventa', fps.mean === 0 && fps.slow === 0)
  for (let i = 0; i < 250; i++) fps.frame(1000 + i * 40)
  check('25 por segundo son 25', Math.abs(fps.mean - 25) < 0.01 && Math.abs(fps.slow - 40) < 0.01, `${fps.mean} ${fps.slow}`)
  fps.frame(1000 + 249 * 40 + 600_000)
  check('una pausa no es un fotograma lento', Math.abs(fps.mean - 25) < 0.01)
  // El informe entero.
  const system = parseSystemInfo({ os: 'Windows 10.0.22631', arch: 'x64', electron: '33.2.0', gpu: true, memory: 312.4, displays: 2, failures: ['GPU crashed'], user: 'Lucia', home: 'C:\\Users\\lprado' })
  const text = diagnosticText({
    version: '0.1.0', store: 'steam', demo: false, system, screen: { w: 1536, h: 864, ratio: 1.25 }, window: { w: 1536, h: 455 }, canvas: { w: 2460, h: 280 }, locale: 'es',
    strip: 'large', anchor: 'full', edge: 'bottom', uiScale: 1, flags: ['still'], fps: { mean: 29.84, slow: 34.2, target: 30 }, battery: false,
    steam: { on: true, cloud: true, failed: false }, save: { version: 9, slot: 2, failing: false }, minutes: 42, now: NOW + 120_000, errors: log,
  })
  check('versión, sistema, pantalla y escala, FPS, Steam y errores', ['Amber Frontier 0.1.0 (steam)', 'Windows 10.0.22631 x64', '1536x864 @1.25', '29.8 of 30', 'steam: on, cloud on', 'save: v9, slot 2, ok', `errors: ${log.total + 1} in 42 min`, 'main: GPU crashed'].every((x) => text.includes(x)), text)
  check('nada de quien juega', !who.some((n) => text.includes(n)) && Object.keys(system).join() === 'os,arch,electron,gpu,memory,displays,failures')
  check('cabe en un mensaje', text.length < 1900, `${text.length}`)
  check('lo que llega torcido del sistema no rompe', JUNK.every((v) => { const s = parseSystemInfo(v); return s === null || (typeof s.os === 'string' && s.failures.length === 0) }) && parseSystemInfo({ failures: Array(50).fill('x') }).failures.length === SYSTEM_FAILURES)
  check('fuera del escritorio también se copia', diagnosticText({ version: 'dev', store: 'none', demo: true, system: null, screen: { w: 1, h: 1, ratio: 1 }, window: { w: 1, h: 1 }, canvas: { w: 1, h: 1 }, locale: 'de', strip: 'mini', anchor: 'full', edge: 'top', uiScale: 1.5, flags: [], fps: { mean: 0, slow: 0, target: 30 }, battery: true, steam: { on: STEAM_OFFLINE.available, cloud: false, failed: false }, save: { version: 9, slot: 1, failing: true }, minutes: 0, now: NOW, errors: new ErrorLog() }).includes('system: web'))
  const main = src('src/main.ts')
  const body = main.slice(main.indexOf('async function diagnostic()'), main.indexOf('const loop = new GameLoop'))
  check('no se le pasan nombre, tareas, música ni semilla', body.length > 300 && !/personaName|musicTracks|nickname|seed|pomodoroTask|crest|note/i.test(body))
  const sys = src('electron/systemInfo.ts')
  check('ni se piden al sistema', typeof IpcChannel.SystemInfo === 'string' && !/hostname|userInfo|homedir|getPath|environ|process\.env|networkInterfaces|getLocale/.test(sys))
}

if (section('Lista 5 · 99. Resumen de Carrera')) {
  const w = newWorld(9901)
  let c = m.careerOf(w)
  check('una partida recién empezada da una tarjeta vacía, sin fallar', c.loved.length === 0 && c.mine.level === 0 && c.sky.level === 0 && c.mine.isle === null && c.focusSeconds === 0 && c.wonders === 0 && c.wondersAll === 14 && c.speciesAll === m.SPECIES_IDS.length)
  // Los más queridos.
  for (const id of ['trex', 'triceratops', 'kronosaurus', 'velociraptor']) w.park.addDino(id, id === 'triceratops')
  const e = w.park.state.enclosures
  Object.assign(e.trex, { trust: 100 }); Object.assign(e.triceratops, { trust: 300 }); Object.assign(e.kronosaurus, { trust: 200 }); Object.assign(e.velociraptor, { trust: 0 })
  const ids = () => m.careerOf(w).loved.map((d) => d.species).join()
  check('salen tres, por orden de confianza', ids() === 'triceratops,kronosaurus,trex' && m.CAREER.loved === 3)
  w.park.setFavorite('kronosaurus')
  check('el Favorito parte con ventaja, pero no se salta a quien es mucho más querido', ids() === 'triceratops,kronosaurus,trex' && (e.kronosaurus.trust = 260, ids() === 'kronosaurus,triceratops,trex'))
  w.park.setFavorite('velociraptor')
  check('un Favorito recién llegado va por detrás de los que ya confían', ids() === 'triceratops,kronosaurus,trex' && m.beloved(w, 4)[3].favorite)
  w.park.state.nicknames.trex = 'Rexi'
  const [t0, , t2] = m.careerOf(w).loved
  check('lleva apodo, color raro y vínculo', t2.nickname === 'Rexi' && t0.nickname === null && t0.rare && !t2.rare && t0.bond === m.bondLevel(300))
  e.trex.count = 0
  check('quien ya no vive en el Parque no sale', !ids().includes('trex'))
  // Récords.
  const ex = w.expedition
  const mine = w.mineVisit.fieldOf(ex.biome, ex.island.seed).isle
  const sky = w.skyVisit.fieldOf(ex.biome, ex.island.seed).isle
  mine.deep = 4
  sky.high = 3
  c = m.careerOf(w)
  check('los récords dicen nivel, metros e isla', c.mine.level === -4 && c.sky.level === 3 && c.sky.metres === m.skyMetres(2) && c.mine.metres === Math.round(m.floorY(3) / m.PX_PER_METRE) && c.mine.biome === ex.biome && c.sky.biome === ex.biome)
  const other = m.PLAYABLE_BIOMES.find((b) => b !== ex.biome)
  w.mine.islands[other] = { ...m.newMineIsle(77), deep: 7 }
  check('cuenta la mina más honda de todas las islas', m.careerOf(w).mine.level === -7 && m.careerOf(w).mine.biome === other)
  w.mine.islands[other] = m.newMineIsle(77, 1)
  c = m.careerOf(w)
  check('una mina agotada que empieza otra veta conserva su récord', c.mine.level === -m.MINE.galleries && c.mine.isle.deep === m.MINE.galleries && w.mine.islands[other].deep === 1)
  w.endgame.archive.focusSeconds = 7200
  w.incubator.state.focusSeconds = 3600
  check('las horas enfocadas son las de toda la carrera, no solo las de esta Reserva', m.careerOf(w).focusSeconds === 7200)
  // La tarjeta.
  const src = readFileSync(path.join(root, 'src/render/CareerCardExport.ts'), 'utf8')
  check('la tarjeta es vertical, a tamaño de historia del móvil', /CAREER_W = 1080/.test(src) && /CAREER_H = 1920/.test(src))
  check('el Álbum la ofrece en la Vitrina y se llega por su ancla', /careerBlock\(world, actions\)/.test(readFileSync(path.join(root, 'src/ui/tabs/AlbumTab.ts'), 'utf8')) && /career: \['album', 'showcase'\]/.test(readFileSync(path.join(root, 'src/ui/views.ts'), 'utf8')))
  check('leer la carrera no cambia la partida', (() => { const a = saveText(w); m.careerOf(w); return saveText(w) === a })())
  const keys = ['career.title', 'career.loved', 'career.none', 'career.focus', 'career.wonders', 'career.species', 'career.sky', 'career.mine', 'career.skyNone', 'career.mineNone', 'ui.career.hint', 'ui.career.save', 'ui.career.copy', 'toast.careerSaved', 'toast.careerCopied']
  check('sus textos están en los cinco idiomas', keys.every((k) => new Set(m.LOCALES.map((l) => m.tIn(l, k))).size >= 4 && m.LOCALES.every((l) => m.tIn(l, k) !== k)))
}
// ---------------------------------------------------------------- L5·100: ampliaciones sin tocar las semillas
if (section('Lista 5 · 100. Contrato de ampliación: las semillas no cambian')) {
  const { EXPANSION, SPECIES_IDS, BIOME_IDS, SKELETON_IDS, WEEKLY_MODS, SECTOR_MODS, Island, ISLAND, SPECIES, ISLAND_LENGTH, expansionRng, mulberry } = m
  // Los números repartidos: lo del juego base no se mueve de su sitio, porque con él se escriben los códigos.
  const order = (list) => fnv(2166136261, list.join())
  check('las 108 especies, en su orden de siempre', order(SPECIES_IDS.slice(0, 108)) === 2127224787, `${order(SPECIES_IDS.slice(0, 108))}`)
  check('las catorce islas, en su orden de siempre', order(BIOME_IDS.slice(0, 14)) === 3543605291, `${order(BIOME_IDS.slice(0, 14))}`)
  check('los diez esqueletos, los ocho modificadores y los cuatro sectores, también', order([...SKELETON_IDS.slice(0, 10), ...WEEKLY_MODS.slice(0, 8), ...SECTOR_MODS.slice(0, 4)]) === 4122425757, `${order([...SKELETON_IDS.slice(0, 10), ...WEEKLY_MODS.slice(0, 8), ...SECTOR_MODS.slice(0, 4)])}`)
  const top = EXPANSION.species.base + EXPANSION.species.pack * EXPANSION.packs
  check('los tramos caben en los códigos', top <= EXPANSION.species.codes && SPECIES_IDS.length <= top && SKELETON_IDS.length <= EXPANSION.skeletons.codes && BIOME_IDS.length <= EXPANSION.biomes.base + EXPANSION.biomes.pack * EXPANSION.packs, `${top}`)
  check('y las listas de los demás campos de PARQUE-, también', m.MORPH_IDS.length <= 8 && m.REGION_IDS.length <= 3 && m.HABITAT_IDS.length <= 8 && m.SHIELD_IDS.length <= 4 && m.CREST_ICONS.length <= 8 && m.CREST_COLORS.length <= 16)
  check('todas las especies e islas de hoy son del juego base', SPECIES_IDS.every((id) => m.V1_SPECIES.includes(SPECIES[id])) && BIOME_IDS.every((b) => m.packOf(b) === 0 && m.rosterOf(b).length === 108))

  // Diez mundos enteros, del −10 al +5, en un número cada uno. No se cambian nunca: si uno falla, hay partidas que ya no son las mismas.
  const WORLDS = [[2024, 1494760506], [1, 2324375766], [4294967295, 1593964996], [606567758, 2774137161], [3875, 1906019626], [7582, 65619111], [4713, 1306068363], [3612, 1858064904], [1497, 1378050546], [2256, 2161617147]]
  const moved = WORLDS.filter(([seed, was]) => worldPrint(m, seed) !== was).map(([seed]) => seed)
  check('diez mundos fijos, isla por isla y piso por piso', moved.length === 0, moved.join())
  check('una semilla escrita con palabras da siempre el mismo mundo', m.seedFrom('ámbar') === 606567758 && m.seedFrom(' ÁMBAR ') === 606567758)
  const codes = codesPrint(m)
  check('los 10 000 sectores AMBAR- y los códigos RETO- son los de siempre', codes.sectors === 3340388594 && codes.retos === 2284062604, JSON.stringify(codes))

  // El juego como quedaría con una ampliación puesta: doce especies y dos islas inventadas, un esqueleto y modificadores nuevos.
  const out = mkdtempSync(path.join(os.tmpdir(), 'af-exp-'))
  const { build } = await import('vite')
  const { x, newcomers, isles, undo } = await expandedBundle({ build, root, out, modules: ['src/game/config', 'src/game/speciesCatalog', 'src/game/world/biomes', 'src/game/world/AtlasSystem', 'src/game/world/Island', 'src/game/world/Mine', 'src/game/world/Depths', 'src/game/world/Sky', 'src/game/world/Heights', 'src/game/world/curatedSeeds', 'src/game/endgame/Challenge', 'src/game/sanctuary/Lab', 'src/game/ParkVisitCodec'] })
  try {
    check('la ampliación inventada está puesta', x.SPECIES_IDS.length === 120 && x.BIOME_IDS.length === 16 && x.SKELETON_IDS.length === 11 && x.livesIn(x.SPECIES.nueva_1, 'ochre_dunes'))
    const off = WORLDS.filter(([seed, was]) => worldPrint(x, seed) !== was).map(([seed]) => seed)
    check('con ella, los diez mundos siguen iguales', off.length === 0, off.join())
    const c2 = codesPrint(x)
    check('y los códigos, también', c2.sectors === codes.sectors && c2.retos === codes.retos, JSON.stringify(c2))
    const card = { crest: { shield: 'hex', icon: 'claw', field: 1, mark: 4 }, level: 5, museum: 513, pens: [{ species: 'trex', nickname: 'Ámbar', morph: 'albino', region: 'polar', habitat: 'forest', fence: 3 }, { species: 'deinosuchus', nickname: '', morph: 'normal', region: null, habitat: 'swamp', fence: 2 }] }
    const text = m.encodePark(card)
    check('un PARQUE- de hoy se lee igual entonces', text === x.encodePark(card) && JSON.stringify(x.readPark(text)) === JSON.stringify(card), text)
    const later = x.encodePark({ ...card, pens: [{ ...card.pens[0], species: newcomers[0] }] })
    check('uno de entonces con una especie nueva, aquí se rechaza entero sin romper nada', x.readPark(later) !== null && m.readPark(later) === null, later)
    // Las islas nuevas son mundos propios, y conocen a las especies nuevas; las de siempre, no.
    const prints = isles.map((b) => islePrint(x, b, 2024))
    check('cada isla nueva tiene su terreno', new Set([...prints, ...m.V1_BIOMES.map((b) => islePrint(m, b, 2024))]).size === 16)
    check('y las especies de su ampliación', isles.every((b) => x.packOf(b) === 1 && x.rosterOf(b).length === 120) && x.rosterOf('fern_valley').length === 108)
  } finally {
    undo()
    rmSync(out, { recursive: true, force: true })
  }

  // Lo que una ampliación lleva a una isla de antes se pone después de todo y en los huecos.
  const pack = (n, ids) => ({ pack: n, guests: Object.fromEntries(BIOME_IDS.map((b) => [b, ids])) })
  const one = pack(1, ['stegosaurus', 'gallimimus'])
  const two = pack(2, ['diplodocus'])
  let same = true, came = 0, asked = 0, crash = '', again = true, apart = true
  for (const b of BIOME_IDS) for (let k = 0; k < 24; k++) {
    const seed = k * 7919 + 3
    const isle = new Island(b, seed, [one, two])
    if (islePrint(m, b, seed, [one, two]) !== islePrint(m, b, seed)) same = false
    if (isle.herds.length !== ISLAND.regions || isle.company.length < isle.herds.length) same = false
    const guests = isle.company.slice(ISLAND.regions)
    asked += 3
    came += guests.length
    if (JSON.stringify(new Island(b, seed, [one, two]).company) !== JSON.stringify(isle.company)) again = false
    // Los de la primera están donde estarían sin la segunda.
    if (JSON.stringify(new Island(b, seed, [one]).company) !== JSON.stringify(isle.company.slice(0, new Island(b, seed, [one]).company.length))) apart = false
    const spans = [[isle.harborX, isle.harborX + ISLAND.harbor.w], [isle.mineX - ISLAND.mine.w / 2, isle.mineX + ISLAND.mine.w / 2], [isle.padX - ISLAND.pad.w / 2, isle.padX + ISLAND.pad.w / 2], [isle.wonder.x, isle.wonder.x + isle.wonder.w]]
    for (let n = 0; n < 6; n++) spans.push([isle.lairAt(n), isle.lairAt(n) + m.DESTINATION.span[isle.lairKind(n)]])
    for (const h of guests) {
      for (const d of h.at) {
        const x = h.x + d
        if (x < 0 || x > ISLAND_LENGTH || spans.some(([p, q]) => x + 40 > p && x - 40 < q) || isle.herds.some((o) => o.at.some((_, i) => Math.abs(isle.grazeX(o, i) - x) < 60))) crash ||= `${b} ${seed} ${h.species} ${x}`
      }
    }
  }
  check('los animales invitados no mueven nada de la isla', same)
  check('caben, y siempre en el mismo sitio', again && came / asked > 0.95, `${came} de ${asked}`)
  check('sin pisar guaridas, bocamina, helipuerto, embarcadero, maravilla ni otra manada', crash === '', crash)
  check('una ampliación no mueve a la anterior', apart)
  check('hoy no ha salido ninguna: cada isla tiene sus seis manadas', m.EXPANSIONS.length === 0 && m.MOST_GUESTS === 0 && new Island('fern_valley', 2024).company.length === ISLAND.regions)
  // El azar de las ampliaciones no repite el de la semilla ni el de sus añadidos de siempre.
  const first = (r) => [r(), r(), r()].join()
  const salts = [0, 0x28f0a7c3, 0x3a7e1b05, 0x5e11f1a7, 0x6b43a9b5, 0x39d1c7e3]
  const runs = new Set()
  let twice = 0
  for (let s = 1; s <= 400; s++) for (const r of [...salts.map((k) => mulberry((s ^ k) >>> 0)), ...[1, 2, 3, 11].map((p) => expansionRng(s, p))]) { const f = first(r); if (runs.has(f)) twice++; runs.add(f) }
  check('el azar de cada ampliación es suyo', twice === 0, `${twice}`)
}

if (section('Lista 5 · 91. Kit de imágenes para Steam')) {
  const { loadKit } = await import('./steam-kit.mjs')
  const { inflateSync } = await import('node:zlib')
  const { createHash } = await import('node:crypto')
  const kit = await loadKit()
  const dir = mkdtempSync(path.join(os.tmpdir(), 'af-kit-'))
  try {
    const files = kit.generateSteamKit(dir)
    const at = (f) => readFileSync(path.join(dir, f))
    // Lector de PNG propio, para no fiarse del que las escribe.
    const pngOf = (f) => {
      const b = at(f)
      const [w, h] = [b.readUInt32BE(16), b.readUInt32BE(20)]
      const idat = []
      for (let i = 8; i < b.length; i += 12 + b.readUInt32BE(i)) if (b.toString('latin1', i + 4, i + 8) === 'IDAT') idat.push(b.subarray(i + 8, i + 8 + b.readUInt32BE(i)))
      const raw = inflateSync(Buffer.concat(idat))
      const px = Buffer.alloc(w * h * 4)
      for (let y = 0; y < h; y++) for (let x = 0; x < w * 4; x++) px[y * w * 4 + x] = raw[y * (w * 4 + 1) + 1 + x] + (raw[y * (w * 4 + 1)] === 2 && y > 0 ? px[(y - 1) * w * 4 + x] : 0)
      return { w, h, px, ok: b.readUInt32BE(0) === 0x89504e47 && b[25] === 6 && raw.length === (w * 4 + 1) * h }
    }
    const api = m.ACHIEVEMENT_IDS.map((id) => m.STEAM_ACHIEVEMENTS[id])
    const names = files.map((f) => f.file)
    check('65 logros en color y en gris, 5 emoticonos en dos tamaños, 3 fondos, los textos y la guía', files.length === 145 && new Set(names).size === 145
      && api.every((a) => names.includes(`achievements/${a}_ACHIEVED.png`) && names.includes(`achievements/${a}_UNACHIEVED.png`)) && names.includes('achievements.csv') && names.includes('LEEME.md')
      && files.every((f) => at(f.file).length === f.bytes), names.length)
    const on = api.map((a) => pngOf(`achievements/${a}_ACHIEVED.png`))
    const off = api.map((a) => pngOf(`achievements/${a}_UNACHIEVED.png`))
    const every = (p, fn) => { for (let i = 0; i < p.px.length; i += 4) if (!fn(p.px[i], p.px[i + 1], p.px[i + 2], p.px[i + 3])) return false; return true }
    check('los iconos miden 256 × 256 y no tienen huecos transparentes', [...on, ...off].every((p) => p.ok && p.w === 256 && p.h === 256 && every(p, (r, g, b, a) => a === 255)))
    check('el bloqueado es gris de verdad y el conseguido tiene color', off.every((p) => every(p, (r, g, b) => r === g && g === b)) && on.every((p) => !every(p, (r, g, b) => Math.abs(r - b) < 40)))
    // El icono de la aplicación: lo que hay en build/ es lo que dibuja el arte del juego, en todos los tamaños de Windows.
    const ico = readFileSync(path.join('build', 'icon.ico'))
    const sizes = Array.from({ length: ico.readUInt16LE(4) }, (_, k) => ({ w: ico[6 + k * 16] || 256, len: ico.readUInt32LE(14 + k * 16), at: ico.readUInt32LE(18 + k * 16) }))
    check('el icono de Windows trae los nueve tamaños, enteros y sin solaparse', JSON.stringify(sizes.map((s) => s.w)) === JSON.stringify(kit.ICON_SIZES) && sizes.every((s, k) => s.at === (k ? sizes[k - 1].at + sizes[k - 1].len : 6 + 16 * sizes.length)) && sizes.at(-1).at + sizes.at(-1).len === ico.length)
    check('y es el dibujo actual del juego', ico.equals(kit.icoFile(kit.png)) && readFileSync(path.join('build', 'icon.png')).equals(Buffer.from(kit.png(kit.appIcon(256)))))
    check('el bloqueado es el mismo dibujo, más apagado', on.every((p, k) => {
      let [sum, light, dark] = [0, 0, 0]
      for (let i = 0; i < p.px.length; i += 4 * 97) { const y = 0.299 * p.px[i] + 0.587 * p.px[i + 1] + 0.114 * p.px[i + 2]; sum += Math.abs(y * 0.78 + 8 - off[k].px[i]); light += y; dark += off[k].px[i] }
      return sum / (p.px.length / 388) < 4 && dark < light
    }))
    const print = (p) => createHash('sha1').update(p.px).digest('hex')
    check('ningún logro repite dibujo', new Set(on.map(print)).size === 65)
    // Dos distintos de verdad: que cambie al menos una décima parte de la imagen entre cualquiera de ellos.
    const far = (a, b) => { let n = 0; for (let i = 0; i < a.px.length; i += 4 * 61) if (Math.abs(a.px[i] - b.px[i]) + Math.abs(a.px[i + 1] - b.px[i + 1]) + Math.abs(a.px[i + 2] - b.px[i + 2]) > 60) n++; return n / (a.px.length / 244) }
    let near = 1
    for (let i = 0; i < 65; i++) for (let j = i + 1; j < 65; j++) near = Math.min(near, far(on[i], on[j]))
    check('y se distinguen a simple vista', near > 0.1, near.toFixed(2))

    const emotes = names.filter((f) => f.startsWith('emoticons/')).map((f) => [f, pngOf(f)])
    check('los emoticonos salen a 18 y 54 px, con el fondo transparente y el dibujo lleno', emotes.length === 10 && emotes.every(([f, p]) => {
      const size = Number(/_(\d+)\.png$/.exec(f)[1])
      let solid = 0
      for (let i = 3; i < p.px.length; i += 4) if (p.px[i] > 200) solid++
      const corner = (x, y) => p.px[(y * size + x) * 4 + 3]
      return p.ok && p.w === size && p.h === size && [18, 54].includes(size) && Math.max(corner(0, 0), corner(size - 1, 0), corner(size - 1, size - 1)) === 0 && solid / (size * size) > 0.45 && solid / (size * size) < 0.95
    }))
    check('con nombres que Steam admite', emotes.every(([f]) => /^emoticons\/[A-Za-z0-9_]+_(18|54)\.png$/.test(f)))
    const jpgs = names.filter((f) => f.startsWith('backgrounds/'))
    check('los fondos son JPG de 1920 × 1080 y pesan menos de 350 KB', jpgs.length === 3 && jpgs.every((f) => {
      const b = at(f)
      const sof = b.indexOf(Buffer.from([0xff, 0xc0]))
      return b.readUInt16BE(0) === 0xffd8 && b.readUInt16BE(b.length - 2) === 0xffd9 && b.readUInt16BE(sof + 5) === 1080 && b.readUInt16BE(sof + 7) === 1920 && b.length < 350_000 && b.length > 150_000
    }), jpgs.map((f) => at(f).length).join(' '))
    const back = kit.withSoftCanvas(() => kit.profile('fern_falls'))
    const lum = (x, y) => { const o = (y * back.width + x) * 4; return back.data[o] + back.data[o + 1] + back.data[o + 2] }
    check('y se apagan hasta el negro por los lados y por abajo', back.width === 480 && back.height === 270 && Array.from({ length: 270 }, (_, y) => Math.max(lum(0, y), lum(479, y))).every((v) => v < 45) && Array.from({ length: 480 }, (_, x) => lum(x, 269)).every((v) => v < 24) && lum(240, 60) > 120)

    // Los textos para copiar en Steamworks: una fila por logro y los cinco idiomas.
    const rows = at('achievements.csv').toString('utf8').replace(/^\ufeff/, '').trim().split('\r\n').map((l) => [...l.matchAll(/("(?:[^"]|"")*"|[^,]*)(?:,|$)/g)].map((x) => x[1].replace(/^"|"$/g, '').replaceAll('""', '"')).slice(0, 14))
    check('el CSV trae los 65 logros con su nombre y su texto en los cinco idiomas', rows.length === 66 && rows[0].slice(4).join() === ['spanish', 'english', 'brazilian', 'french', 'german'].flatMap((l) => [`${l}_name`, `${l}_description`]).join()
      && m.ACHIEVEMENT_IDS.every((id, i) => { const r = rows[i + 1]; return r[0] === api[i] && r[3] === String(m.achievementNeed(id)) && m.LOCALES.every((l, k) => r[4 + k * 2] === m.tIn(l, `ach.${id}.name`) && r[5 + k * 2] === m.tIn(l, `ach.${id}.text`)) }))
    const guide = at('LEEME.md').toString('utf8')
    check('la guía nombra los emoticonos, los fondos y cómo volver a generarlo', emotes.every(([f]) => guide.includes(`:${/\/(.*)_\d+\.png$/.exec(f)[1]}:`)) && jpgs.every((f) => guide.includes(path.basename(f))) && guide.includes('npm run steam:kit') && !guide.includes('undefined'))
    const again = kit.withSoftCanvas(() => kit.pixelsOf(kit.achievementPicture('first_rescue').p.canvas()))
    check('volver a dibujar da la misma imagen', Array.from({ length: 128 }, (_, i) => (i * 128 + i) * 4).every((o) => { const j = (((o / 4 / 129) | 0) * 2 * 256 + ((o / 4 / 129) | 0) * 2) * 4; return again.data[o] === on[0].px[j] && again.data[o + 1] === on[0].px[j + 1] }))
    check('y no deja un navegador de mentira detrás', globalThis.document === undefined && globalThis.ImageData === undefined)
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
  const pkg = JSON.parse(readFileSync(path.join(root, 'package.json'), 'utf8'))
  check('hay un comando para generarlo, y ni el kit ni su carpeta van en el instalador', pkg.scripts['steam:kit'] === 'node scripts/steam-kit.mjs' && readFileSync(path.join(root, '.gitignore'), 'utf8').split('\n').includes('dist-steam-kit') && !JSON.stringify(pkg.build?.files ?? []).includes('steam-kit') && !JSON.stringify(pkg.build?.files ?? []).includes('scripts'))
}

if (section('Modo manual: «Tomar el mando» (opcional)')) {
  const C = m.COMMAND, KEYS = m.COMMAND_KEYS
  const set = (w, want) => { for (const k of KEYS) if (w.command.held[k] !== !!want[k]) w.commandKey(k, !!want[k]) }
  const pilot = (w) => (w.command.place === 'mine' ? w.mineVisit.crew.members : w.cast.members).find((q) => q.id === w.command.who)
  const inMine = (seed, biome = 'fern_valley', width = 1280, deep = 1) => {
    const w = field5(seed, biome)
    w.resize(width)
    until5(w, 200, () => w.orderMine())
    until5(w, 300, () => w.mineVisit.on)
    while (w.mineVisit.field.isle.deep < deep) w.mineVisit.field.deepen()
    until5(w, 200, () => w.mineVisit.phase === 'work')
    until5(w, 2)
    return w
  }
  { // ---- de serie no hay mando
    const w = field5(1)
    check('de serie va solo: nadie lleva a nadie, y en el camino no se puede tomar', !w.command.on && w.commandPlace === null && !w.takeCommand() && !w.command.on)
    for (const k of KEYS) w.commandKey(k, true)
    w.passCommand()
    check('las teclas no hacen nada si no se ha tomado', !w.command.on && KEYS.every((k) => !w.command.has(k)) && w.command.who === null)
    w.releaseCommand()
    check('soltarlo sin llevarlo no hace ni ruido', !w.events.drain().some((e) => e.type === 'command'))
  }
  { // ---- el teclado
    const on = {}, eaten = [], ev = (code, key = code, more = {}) => ({ code, key, repeat: false, isComposing: false, preventDefault: () => eaten.push(code), stopImmediatePropagation: () => {}, ...more })
    const g = globalThis, old = [g.window, g.document, g.HTMLTextAreaElement, g.HTMLInputElement]
    class Area {}
    class Input {}
    g.window = { addEventListener: (type, fn) => { on[type] = fn } }
    g.document = { activeElement: null }
    g.HTMLTextAreaElement = Area
    g.HTMLInputElement = Input
    const w = inMine(3)
    let modal = false
    m.bindCommand(w, () => modal)
    on.keydown(ev('ArrowRight'))
    check('sin el mando, el juego no toca ni una tecla', eaten.length === 0 && !w.command.has('right'))
    w.takeCommand()
    for (const [code, k] of [['ArrowLeft', 'left'], ['KeyA', 'left'], ['ArrowRight', 'right'], ['KeyD', 'right'], ['ArrowUp', 'up'], ['KeyW', 'up'], ['ArrowDown', 'down'], ['KeyS', 'down'], ['Space', 'jump'], ['KeyE', 'use'], ['Enter', 'use']]) {
      on.keydown(ev(code))
      const down = w.command.held[k]
      on.keyup(ev(code))
      check(`${code} es ${k}, y se suelta`, down && !w.command.held[k] && eaten.at(-1) === code)
    }
    const n = eaten.length
    on.keydown(ev('KeyQ'))
    on.keydown(ev('KeyC', 'c', { ctrlKey: true }))
    on.keydown(ev('KeyD', 'd', { ctrlKey: true }))
    check('las demás teclas, y las combinaciones, pasan de largo', eaten.length === n && !w.command.held.right)
    g.document.activeElement = new Area()
    on.keydown(ev('KeyD'))
    check('si se está escribiendo, las letras son letras', eaten.length === n && !w.command.held.right)
    g.document.activeElement = null
    modal = true
    on.keydown(ev('Escape'))
    check('con un diálogo delante, Escape es del diálogo', w.command.on)
    modal = false
    const who = w.command.who
    on.keydown(ev('Tab'))
    const next = w.command.who
    on.keydown(ev('Tab', 'Tab', { repeat: true }))
    check('Tab pasa a la siguiente persona (y mantenido no las recorre todas)', next !== who && next !== null && w.command.who === next)
    on.keydown(ev('Escape'))
    check('Escape lo suelta', !w.command.on)
    ;[g.window, g.document, g.HTMLTextAreaElement, g.HTMLInputElement] = old
  }
  { // ---- en la mina
    for (const [biome, width] of [['fern_valley', 1280], ['coral_lagoon', 300]]) {
      const w = inMine(4, biome, width, 3), v = w.mineVisit, f = v.field
      const hits = [], strike = v.strike.bind(v)
      let mine = 0
      const handle = v.handle.bind(v)
      v.handle = (...a) => { mine++; try { return handle(...a) } finally { mine-- } }
      v.strike = (tile, power) => { if (mine > 0) hits.push([w.now, power]); return strike(tile, power) }
      check(`${biome} ${width}: se toma el mando de quien abre la fila`, w.commandPlace === 'mine' && w.takeCommand() && w.command.who === w.formation()[0])
      let x = pilot(w).x, step = 0, rock = 0, seen = 0, out = 0
      const watch = () => {
        const q = pilot(w)
        if (!q) return
        step = Math.max(step, Math.abs(q.x - x)); x = q.x
        if (v.phase !== 'work') return
        if (!f.open(m.colAt(q.x), m.floorRow(v.gallery) - 1)) rock++
        seen++
        if (Math.abs(q.x - v.view.x - w.width / 2) > w.width / 2 - 10 && Math.abs(q.x - v.view.x) > w.width / 2 - 10) out++
      }
      const v0 = f.version
      set(w, { right: true })
      until5(w, 30, () => false, () => { watch(); set(w, w.command.use === 'pick' ? { use: true } : { right: true }) })
      check(`${biome} ${width}: anda y pica con las teclas: abre galería`, f.version > v0 + 5 && hits.length > 8, `${f.version - v0} cambios, ${hits.length} golpes`)
      check(`${biome} ${width}: cada golpe vale lo que un clic, y al ritmo del pico: ni aporreando la tecla sale a cuenta`, hits.every((h) => h[1] === m.MINE.click) && hits.every((h, i) => i === 0 || h[0] - hits[i - 1][0] >= C.swing * (1 - C.from) * 1000 - 60) && C.swing * (1 - C.from) > 4 * m.MINE.clickEvery, hits.map((h, i) => (i ? h[0] - hits[i - 1][0] : 0)).join())
      // De un lado a otro, saltando: ni atraviesa la roca ni aparece en otro sitio.
      until5(w, 40, () => false, () => { watch(); const p = Math.floor(w.now / 1300) % 5; set(w, { left: p < 3, right: p === 3, jump: Math.floor(w.now / 700) % 3 === 0 }) })
      check(`${biome} ${width}: nunca dentro de la roca, ni a saltos por la pantalla`, rock === 0 && step <= C.walk * 0.05 + 0.01 && seen > 900, `${rock} dentro, paso ${step.toFixed(2)}`)
      check(`${biome} ${width}: la cámara no lo pierde`, out === 0, out)
      set(w, {})
      until5(w, 1)
      let top = 0
      w.commandKey('jump', true)
      until5(w, 1.4, () => false, () => { top = Math.max(top, pilot(w).hop) })
      w.commandKey('jump', false)
      check(`${biome} ${width}: salta y cae de pie`, top > 3 && top <= C.jump + 0.01 && pilot(w).hop === 0 && pilot(w).move !== 'jump', top.toFixed(1))
      // El ascensor.
      const toLift = () => until5(w, 60, () => w.command.hint === 'lift', () => { const q = pilot(w); if (q) set(w, { left: q.x > 6, right: q.x < -6 }) })
      const g0 = v.gallery
      check(`${biome} ${width}: junto al ascensor se ofrece cambiar de nivel`, toLift())
      set(w, {})
      w.commandKey('down', true)
      until5(w, 0.2)
      w.commandKey('down', false)
      check(`${biome} ${width}: abajo baja un nivel y no se pierde el mando`, until5(w, 60, () => v.phase === 'work' && v.gallery === g0 + 1) && w.command.on && until5(w, 6, () => { const q = pilot(w); set(w, { right: true }); return q && !q.aboard && q.x > 8 }))
      // Solo, de vuelta al trabajo.
      set(w, {})
      check(`${biome} ${width}: a los ${C.idle} s sin tocar nada vuelve solo al automático`, !until5(w, C.idle - 1, () => !w.command.on) && until5(w, 3, () => !w.command.on))
      const who = w.formation()[0], hand = v.crew.members.find((q) => q.id === who)
      until5(w, 8)
      check(`${biome} ${width}: y esa persona retoma lo suyo, con los pies en el suelo`, hand.hop === 0 && v.crew.hands.every((h) => h.task !== 'helm') && v.command === null)
    }
    { // Una antorcha a mano cuesta la madera de siempre.
      const w = inMine(6), turn = (w) => Math.floor(w.now / 9000) % 2 === 0
      w.takeCommand()
      const found = until5(w, 90, () => w.command.use === 'torch', () => set(w, { right: turn(w), left: !turn(w) }))
      set(w, {})
      until5(w, 0.4)
      w.resources.wood = 100
      const was = w.command.use
      w.commandKey('use', true)
      until5(w, 3, () => w.resources.wood !== 100)
      check('una antorcha a mano gasta la madera de siempre', found && was === 'torch' && w.resources.wood === 100 - m.MINE.torchWood, `${found} ${was} ${w.resources.wood}`)
    }
  }
  { // ---- tras un animal
    const track = (seed, biome, id, width, bot, onAttack = 'stand') => {
      const w = field5(seed, biome), ex = w.expedition, k = ex.stalk
      w.resize(width)
      for (const x of Object.values(w.team.state.members)) x.level = 30
      w.settings.onAttack = onAttack
      const r = { w, k, ex, phases: [], steps: [], shots: 0, jump: 0, drift: 0, held: 0, out: null }
      if (!ex.orderStalk(id)) return { ...r, out: `sin encargo ${id}` }
      const step = ex.stalkStep.bind(ex)
      ex.stalkStep = (what, ...a) => { r.steps.push(what); return step(what, ...a) }
      let last = null, x = null, at = 0
      until5(w, 900, () => r.out !== null, () => {
        if (k.phase !== last) { r.phases.push(k.phase); last = k.phase }
        if (!w.command.on && w.commandPlace === 'safari' && k.staged) { w.takeCommand(); r.held++; x = null }
        if (w.command.on) bot(w, k, r)
        const q = w.command.on ? pilot(w) : null
        // En la pantalla nadie aparece en otro sitio: ni andando ni mientras avanza el camino.
        if (q && !q.aboard && x !== null && !k.chased) r.jump = Math.max(r.jump, Math.abs(q.x - x) - Math.abs(ex.distance - at))
        x = q && !q.aboard ? q.x : null
        at = ex.distance
        if (r.phases.length > 3 && k.phase === 'off') r.out = 'fin'
      })
      return r
    }
    let flip = 1
    const careful = (w, k) => {
      const c = w.command, want = {}
      if (c.hint === 'follow' || c.hint === 'near') want.right = true
      if (c.hint === 'angle') { if (Math.floor(w.now / 1100) % 2 === 0) flip = 1; else flip = -1; want[flip > 0 ? 'right' : 'left'] = true }
      if (c.use && Math.floor(w.now / 300) % 2 === 0) want.use = true
      set(w, want)
    }
    const clumsy = (w) => set(w, { right: Math.floor(w.now / 800) % 2 === 0, left: Math.floor(w.now / 800) % 2 === 1 })
    const pick = (biome, who) => m.SPECIES_IDS.find((q) => m.appearsIn(m.SPECIES[q], biome) && who(q))
    const tame = (id) => m.TRUST_OF[id] === 'sociable', wary = (id) => !tame(id)
    const good = [['fern_valley', 1280, wary], ['coral_lagoon', 376, wary], ['ash_peaks', 560, wary], ['frost_plateau', 1024, wary], ['fern_valley', 376, tame], ['ochre_dunes', 1280, tame]].map(([b, width, who], i) => track(60 + i, b, pick(b, who), width, careful))
    const tell = (l) => l.map((r) => `${r.k.species} ${r.out} ${r.phases.join('>')} [${r.steps.join()}] salto ${r.jump.toFixed(1)}`).join('; ').slice(0, 900)
    check('siguiendo el rastro y quedándose quietos a tiempo, el estudio sale siempre (salvo emboscada)', good.every((r) => r.out === 'fin' && (r.phases.includes('study') || r.steps.includes('ambush')) && !r.steps.includes('spotted')) && good.filter((r) => r.phases.includes('study')).length > 3, tell(good))
    check('nadie aparece en otro sitio de la pantalla', good.every((r) => r.jump < 6), tell(good))
    check('quedarse quieto cuando mira cuenta como dar la orden', good.slice(0, 4).filter((r) => !r.steps.includes('ambush')).every((r) => r.steps.includes('still') && !r.steps.includes('snap')), tell(good.slice(0, 4)))
    const bad = [['fern_valley', 1280], ['ash_peaks', 560], ['coral_lagoon', 376]].map(([b, width], i) => track(70 + i, b, pick(b, wary), width, clumsy, 'flee'))
    check('moverse mientras mira cruje, y acaba descubriéndolos', bad.every((r) => r.out === 'fin' && r.steps.includes('snap') && !r.phases.includes('study')), tell(bad))
    { // Si quien va al mando no avanza, no avanza nadie.
      const w = field5(80), ex = w.expedition
      ex.orderStalk('any')
      until5(w, 400, () => w.commandPlace === 'safari' && ex.stalk.phase === 'trail')
      w.takeCommand()
      until5(w, 0.5)
      const d0 = ex.distance
      until5(w, 3)
      const d1 = ex.distance
      set(w, { right: true })
      until5(w, 3)
      const d2 = ex.distance
      check('sin pulsar adelante el equipo espera; pulsando, avanza', d1 - d0 < 1 && d2 - d1 > 20, `${(d1 - d0).toFixed(1)} y ${(d2 - d1).toFixed(1)}`)
      w.releaseCommand()
      until5(w, 3)
      check('al soltarlo sigue solo', ex.distance - d2 > 20 && !ex.leadStops && ex.stalk.noise === null)
    }
    { // Lo mismo que un clic: misma foto, mismos fondos.
      const shot = (hand) => {
        const w = field5(81, 'frost_plateau'), ex = w.expedition, k = ex.stalk
        ex.orderStalk(pick('frost_plateau', wary))
        until5(w, 400, () => k.phase === 'watch' && k.mood === 'feed' && k.handy)
        if (hand) { w.takeCommand(); until5(w, 0.05) }
        const f0 = w.funds, a0 = k.shots ?? 0
        if (hand) { w.commandKey('use', true); w.stepCommand(0.01) } else w.engage()
        return [w.funds - f0, (k.shots ?? 0) - a0]
      }
      const a = shot(true), b = shot(false)
      check('una foto a mano da exactamente lo que un clic', a[0] === b[0] && a[1] === b[1] && a[0] > 0, `${a} / ${b}`)
    }
    { // Ante una carga: E planta cara, atrás huye, y quien venía andando no decide sin querer.
      const meet = (keys, seed = 82) => {
        const w = field5(seed, 'ash_peaks'), ex = w.expedition, k = ex.stalk
        for (const x of Object.values(w.team.state.members)) x.level = 30
        w.settings.onAttack = 'stand'
        ex.orderStalk('allosaurus')
        until5(w, 400, () => k.phase === 'watch', () => { if (!w.command.on && w.commandPlace === 'safari') w.takeCommand(); if (w.command.on) set(w, { right: true }) })
        set(w, { left: true })
        // No siempre carga: a veces se deja estudiar. Entonces, con otra semilla.
        if (!until5(w, 60, () => k.phase === 'face', () => { k.alarm = 1; if (k.mood !== 'feed') k.moodT = 99 }) && seed < 90) return meet(keys, seed + 1)
        const t0 = w.now
        until5(w, C.think + 0.2)
        const early = k.phase
        set(w, {})
        until5(w, 0.1)
        set(w, keys)
        until5(w, 1, () => k.phase !== 'face')
        return [early, k.phase, (w.now - t0) / 1000]
      }
      const stand = meet({ use: true }), flee = meet({ left: true })
      check('E planta cara y atrás huye; ir ya hacia atrás no decide por nadie', stand[0] === 'face' && stand[1] === 'stand' && flee[0] === 'face' && flee[1] === 'charge', JSON.stringify([stand, flee]))
    }
  }
  { // ---- safaris de siempre
    const w = field5(90), ex = w.expedition
    ex.state.completed.fern_valley = 3
    ex.rollStalk = () => false
    let used = 0, held = 0, bad = 0, x = null
    until5(w, 500, () => used > 4, () => {
      if (!w.command.on && w.commandPlace === 'safari') { w.takeCommand(); held++; x = null }
      if (!w.command.on) return
      const q = pilot(w)
      if (x !== null && q && Math.abs(q.x - x) > 6) bad++
      x = q && !q.aboard ? q.x : null
      if (w.command.use === 'photo') used++
      set(w, ex.staring ? {} : { use: w.command.use !== null && Math.floor(w.now / 200) % 2 === 0, right: Math.floor(w.now / 1500) % 3 === 0, left: Math.floor(w.now / 1500) % 3 === 1 })
    })
    check('en un safari cualquiera se anda junto al animal y se le hacen fotos', used > 4 && held > 0 && bad === 0, `${used} fotos, ${held} veces, ${bad} saltos`)
  }
  { // ---- se suelta donde toca y no deja rastro
    const w = inMine(5)
    const keys = (o) => JSON.stringify(Object.keys(o).sort())
    const plain = keys(w.toSaveData(w.now))
    const again = () => { until5(w, 2); return w.takeCommand() }
    check('no se guarda en la partida', w.takeCommand() && keys(w.toSaveData(w.now)) === plain && !JSON.stringify(w.toSaveData(w.now)).includes('"command"'))
    w.events.drain()
    w.releaseCommand()
    check('al soltarlo se avisa una vez', w.events.drain().filter((e) => e.type === 'command' && !e.on).length === 1)
    check('se puede volver a tomar', again())
    w.settings.meeting = true
    until5(w, 0.2)
    check('en Modo Reunión se suelta y no se puede tomar', !w.command.on && w.commandPlace === null)
    w.settings.meeting = false
    again()
    w.setMode('park')
    check('al ir al Parque se suelta', !w.command.on && w.commandPlace === null)
    w.setMode('expedition')
    check('y de vuelta en la mina se puede tomar otra vez', again())
    w.mineVisit.leave()
    check('al subir a la superficie se suelta solo', until5(w, 60, () => !w.command.on) && w.mineVisit.command === null)
  }
  { // ---- los rótulos del suelo ceden el sitio a la barra de teclas
    m.takeGround(0, 0)
    const free = m.besideKeys(50, 30) === 50 && !m.onKeys(50, 30)
    m.takeGround(6, 220)
    check('los rótulos se apartan de la barra de teclas solo cuando está', free && m.besideKeys(100, 30) >= 250 && m.besideKeys(700, 30) === 700 && m.onKeys(100, 30) && !m.onKeys(700, 30))
    m.takeGround(0, 0)
  }
}

if (section('Movimiento tranquilo: pasos enteros, arranques suaves y cámara quieta')) {
  const { JOURNEY, STALK, STILL_CAMERA, marchAt, marchSeconds, parseSettings, DEFAULT_SETTINGS, IslandView } = m
  const src = (f) => readFileSync(path.join(root, f), 'utf8')
  const trek = (seed, width, still = null, biome = 'fern_valley') => {
    const w = newWorld(700 + seed)
    w.skipOnboarding()
    w.resize(width)
    w.settings.allPanels = true
    w.settings.stillCamera = still
    w.setMode('expedition')
    Object.assign(w.expedition.state, { seed, biome })
    w.expedition.arrive()
    return w
  }
  const go = (w, seconds, each) => {
    const dt = 1 / 30
    for (let i = 0; i < seconds * 30; i++) {
      w.now = (w.now ?? NOW) + dt * 1000
      w.update(dt, w.now)
      if (i % 10 === 0) w.events.drain()
      if (each(w, i * dt) === false) return i * dt
    }
    return -1
  }

  // El paso: nadie corre más que antes y los arranques no dan tirones.
  check('el vehículo va a menos de tres metros por segundo y huyendo a poco más de cuatro', JOURNEY.drive.pace / m.PX_PER_METRE < 3 && STALK.flee.pace / m.PX_PER_METRE < 4.5 && !('fast' in JOURNEY.drive) && !('longer' in JOURNEY.drive))
  {
    // La velocidad sale de cero y vuelve a cero: nunca cambia de golpe.
    let worst = 0
    for (const ground of [40, 160, 420, 900]) {
      const total = marchSeconds(ground)
      const at = (t) => marchAt(Math.max(0, Math.min(total, t)), total) * ground
      let was = 0
      for (let t = 1 / 30; t <= total + 2 / 30; t += 1 / 30) {
        const v = (at(t) - at(t - 1 / 30)) * 30
        worst = Math.max(worst, Math.abs(v - was))
        was = v
      }
    }
    check('el equipo echa a andar y se detiene poco a poco', worst < 3.5, `${worst.toFixed(2)} px/s de un fotograma a otro`)
  }
  {
    const w = trek(5, 1280)
    const x = w.expedition
    let was = x.distance
    let broken = 0
    let uneven = 0
    let pulled = 0
    let moves = 0
    let frozen = 0
    let top = 0
    let flow = 0
    let prev = -1
    go(w, 900, () => {
      const step = x.distance - was
      was = x.distance
      for (const p of w.cast.members) if (!p.aboard && p.spin <= 0 && (p.move === 'hike' || p.move === 'limp') && Math.abs(p.speed) < m.CREW_STAGE.still) frozen++
      if (Math.abs(step) > 40) { flow = 0; prev = -1; return }
      if (!Number.isInteger(x.distance) || !Number.isInteger(step)) broken++
      const v = Math.abs(x.flow) * 30
      top = Math.max(top, v)
      if (v > 1) moves++
      if (Math.abs(v - flow) > 9) pulled++
      // A paso constante, los pasos son iguales o se llevan un píxel.
      if (v > 30 && Math.abs(v - flow) < 0.5 && prev >= 0 && Math.abs(Math.abs(step) - prev) > 1) uneven++
      prev = v > 30 ? Math.abs(step) : -1
      flow = v
    })
    check('el suelo avanza en píxeles enteros: nada tiembla sobre él', broken === 0 && moves > 3000, `${broken} de ${moves}`)
    check('a paso constante todos los pasos son iguales', uneven === 0, `${uneven}`)
    check('quien se para no se queda a media zancada', frozen === 0, `${frozen}`)
    check('ningún tirón', pulled <= moves * 0.002, `${pulled} de ${moves}`)
    check('nunca se pasa de la huida', top <= STALK.flee.pace * 1.03, `${top.toFixed(1)} px/s`)
  }

  // Cámara quieta: entre un fundido y el siguiente, ni un píxel.
  check('por defecto va con «Reducir movimiento»', DEFAULT_SETTINGS.stillCamera === null && parseSettings({}).stillCamera === null)
  check('lo elegido se guarda y un valor raro no cuenta', [true, false].every((v) => parseSettings(JSON.parse(JSON.stringify({ ...DEFAULT_SETTINGS, stillCamera: v }))).stillCamera === v) && JUNK.every((v) => typeof v === 'boolean' || parseSettings({ stillCamera: v }).stillCamera === null))
  {
    const w = trek(2, 1280)
    w.still = true
    const a = w.stillCamera
    w.settings.stillCamera = false
    const b = w.stillCamera
    w.still = false
    w.settings.stillCamera = true
    check('y se puede elegir aparte', a && !b && w.stillCamera)
  }
  for (const [width, minutes, most] of [[1536, 14, 4.5], [800, 12, 7], [376, 12, 11]]) {
    const w = trek(3, width, true)
    const x = w.expedition
    let old = null
    let slid = 0
    let lost = 0
    let front = 0
    let n = 0
    let cuts = 0
    let idle = 0
    let stuck = 0
    go(w, minutes * 60, () => {
      const deep = w.mineVisit.below ? w.mineVisit.view : w.skyVisit.above ? w.skyVisit.view : null
      const at = { x: deep ? deep.px + w.view.px : x.distance + w.view.px, y: deep?.py ?? 0, j: w.view.jumps + w.mineVisit.view.jumps + w.skyVisit.view.jumps, where: deep ? (w.mineVisit.below ? 1 : 2) : 0 }
      if (old && old.where === at.where && old.j === at.j && (old.x !== at.x || old.y !== at.y)) slid++
      if (old) cuts += at.j - old.j
      old = at
      if (deep) return
      n++
      const off = w.view.px
      const seen = (q) => q - off > 8 && q - off < width - 8
      const nose = w.vehicleX - m.VEHICLE_GAP - off
      const ridden = (x.leg.on && x.leg.ride) || w.cast.members.every((p) => p.aboard)
      if (!w.cast.members.some((p) => !p.aboard && seen(p.x)) && !(ridden && nose > 30 && nose - 130 < width - 30)) lost++
      // Con el equipo trabajando, el encuadre es el de siempre.
      idle = !x.leg.on && !x.exploring && x.groundAhead <= 0 && x.herdAhead <= 0 && w.view.jumps === old.v ? idle + 1 : 0
      if (idle > 60 && off !== 0) stuck++
      if (x.hasEvent && x.event.active && !x.stalk.on && off === 0) front++
    })
    check(`${width} px: entre fundidos no se desliza nada`, slid === 0 && cuts > minutes, `${slid} fotogramas, ${cuts} fundidos`)
    check(`${width} px: siempre se ve a alguien del equipo o su vehículo`, lost === 0, `${lost} de ${n}`)
    check(`${width} px: los fundidos van espaciados`, cuts / minutes <= most, `${(cuts / minutes).toFixed(1)} por minuto`)
    check(`${width} px: al parar a trabajar, el encuadre de siempre`, stuck === 0 && front > 300, `${stuck}, ${front}`)
  }
  // La vista, sola: hacia los dos lados, y volviendo a su sitio.
  for (const dir of [1, -1]) {
    const v = new IslandView()
    v.still = true
    const width = 1280
    const shot = { left: 200, right: 420, lead: 420, first: 200, ahead: 3000, going: true }
    let distance = 50000
    let moved = 0
    let hidden = 0
    v.update(1 / 30, distance, width, shot)
    let px = distance + v.px
    let j = v.jumps
    for (let k = 0; k < 3000; k += 2) {
      distance += dir * 2
      shot.ahead = 3000 - k
      shot.going = shot.ahead > 0
      v.update(1 / 30, distance, width, shot)
      if (v.jumps === j && distance + v.px !== px) moved++
      if (shot.right - v.px < 20 || shot.left - v.px > width - 20) hidden++
      px = distance + v.px
      j = v.jumps
    }
    shot.going = false
    for (let k = 0; k < 40; k++) v.update(1 / 30, distance, width, shot)
    check(`hacia el ${dir > 0 ? 'este' : 'oeste'}: el suelo fijo, el equipo a la vista y al final todo en su sitio`, moved === 0 && hidden === 0 && v.px === 0 && v.jumps >= 3 && v.jumps <= 7, `${moved}/${hidden}/${v.px}/${v.jumps}`)
  }
  // Lo que falta para llegar decide el encuadre: muy cerca del final se pasa ya al de llegada, y no hay otro cambio al parar.
  for (const [dir, width, shot] of [[1, 376, { left: 145, right: 175, lead: 250, first: 90 }], [-1, 376, { left: 145, right: 175, lead: 250, first: 90 }], [1, 376, { left: 94, right: 61, lead: 176, first: 12 }], [1, 1280, { left: 120, right: 420, lead: 405, first: 130 }]]) {
    let double = 0
    let wrong = 0
    let runs = 0
    for (let way = 70; way < 1400; way += 7) {
      const v = new IslandView()
      v.still = true
      let distance = 50000
      const s = { ...shot, ahead: way, going: true }
      v.update(1 / 30, distance, width, s)
      let j = v.jumps
      let at = -99
      let t = 0
      const step = () => { t++; v.update(1 / 30, distance, width, s); if (v.jumps !== j) { if (t - at < 30) double++; at = t; j = v.jumps } }
      for (let k = 1; k <= way; k += 2) { distance += dir * Math.min(2, way - k + 1); s.ahead = Math.max(0, way - k - 1); s.going = s.ahead > 0; step() }
      for (let k = 0; k < 40; k++) step()
      if (v.px !== 0) wrong++
      runs++
    }
    check(`${width} px, hacia el ${dir > 0 ? 'este' : 'oeste'}: nunca dos cambios de encuadre seguidos al llegar`, double === 0 && wrong === 0, `${double} dobles y ${wrong} sin volver de ${runs}`)
  }
  {
    // Un instante entre una tarea y la siguiente no es haberse parado.
    const v = new IslandView()
    v.still = true
    let distance = 50000
    const s = { left: 120, right: 420, lead: 405, first: 130, ahead: 600, going: true }
    v.update(1 / 30, distance, 1280, s)
    for (let k = 0; k < 40; k++) { distance += 2; s.ahead -= 2; v.update(1 / 30, distance, 1280, s) }
    for (let k = 0; k < 60; k++) v.update(1 / 30, distance, 1280, s)
    const was = v.jumps
    v.update(1 / 30, distance, 1280, { ...s, ahead: 0, going: false })
    const blink = v.jumps - was
    for (let k = 0; k < 12; k++) v.update(1 / 30, distance, 1280, { ...s, ahead: 0, going: false })
    check('un parpadeo entre tareas no cambia el encuadre; pararse de verdad, sí', blink === 0 && v.jumps === was + 1 && v.px === 0, `${blink}, ${v.jumps - was}, ${v.px}`)
  }
  // Mina y cielo: un solo cambio de encuadre por viaje y la jaula o el helicóptero entran enseguida.
  for (const where of ['mine', 'sky']) {
    const w = trek(8, 1280, true)
    const x = w.expedition
    const v = where === 'mine' ? w.mineVisit : w.skyVisit
    const y = () => (where === 'mine' ? v.liftY : v.heli.y)
    x.visit(where, (where === 'mine' ? x.island.mineX : x.island.padX) - 60, 1)
    let before = -1
    let rides = 0
    let cuts = 0
    let empty = 0
    let long = 0
    let worked = 0
    let was = v.phase
    let jumps = v.view.jumps
    let at = -9
    let hasty = 0
    let all = 0
    go(w, 1500, (_, t) => {
      if (v.phase === 'ride' && was !== 'ride') { rides++; before = v.view.jumps; empty = 0 }
      if (v.phase === 'ride') {
        if (Math.abs(y() - v.view.y) > STILL_CAMERA.dock.gone + 8) empty++
        long = Math.max(long, empty)
        cuts = Math.max(cuts, v.view.jumps - before)
      }
      if (v.phase === 'work') worked++
      if (v.view.jumps !== jumps) { if (t - at < 2) hasty++; at = t; jumps = v.view.jumps; all++ }
      was = v.phase
      return !(rides >= 2 && v.phase === 'off')
    })
    check(`${where === 'mine' ? 'la mina' : 'el cielo'}: un encuadre por viaje, sin esperas vacías, y se trabaja`, rides >= 2 && cuts === 1 && long <= 3 && worked > 300, `${rides} viajes, ${cuts} cambios, ${long} fotogramas vacíos, ${worked}`)
    check(`${where === 'mine' ? 'la mina' : 'el cielo'}: los fundidos no se amontonan`, hasty === 0 && all <= 4 + worked / 30 / 20, `${hasty} seguidos, ${all} en ${Math.round(worked / 30)} s`)
  }
  // Parque y Safari.
  {
    const w = park5(['triceratops', 'stegosaurus', 'pteranodon', 'mosasaurus'])
    w.resize(1280)
    w.settings.stillCamera = true
    w.setMode('park')
    w.settings.parkView = 'classic'
    const c = w.park.camera
    let slid = 0
    let px = c.px
    let j = c.jumps
    go(w, 400, () => { if (c.jumps === j && c.px !== px) slid++; px = c.px; j = c.jumps })
    check('el Parque se ve por encuadres', slid === 0 && c.jumps >= 5 && c.jumps <= 400 / STILL_CAMERA.park.stay + 3, `${slid}, ${c.jumps}`)
  }
  {
    // Con la cámara de siempre, nada de esto cambia.
    const w = trek(3, 1280, false)
    let cuts = 0
    go(w, 240, () => { cuts = w.view.jumps + Math.abs(w.view.px) })
    check('con la cámara de siempre no hay encuadres', cuts === 0, `${cuts}`)
  }
  check('cada cambio de encuadre se funde', /leaps/.test(src('src/render/SceneFade.ts')) && /skyVisit\.view\.jumps/.test(src('src/render/SceneFade.ts')) && /mineVisit\.view\.jumps/.test(src('src/render/SceneFade.ts')) && /camera\.jumps/.test(src('src/render/SceneFade.ts')))
  check('está en Ajustes, en Accesibilidad', /ui\.set\.stillCam'\), world\.stillCamera/.test(src('src/ui/tabs/SettingsTab.ts')) && /ui\.set\.stillCamNote/.test(src('src/ui/tabs/SettingsTab.ts')))
  // Los rótulos del suelo se leen enteros aunque la vista esté corrida.
  {
    const { inRow, lookFrom, besideKeys, takeGround, onKeys } = m
    lookFrom(300)
    const a = [inRow(310, 40, 800), inRow(600, 40, 800), inRow(1099, 40, 800)]
    takeGround(10, 120)
    const b = [besideKeys(340, 30), besideKeys(700, 30), onKeys(340, 30)]
    lookFrom(0)
    const c = [inRow(-5, 40, 800), besideKeys(40, 30), besideKeys(400, 30)]
    takeGround(0, 0)
    check('y los rótulos se ajustan a lo que se ve', a.join() === '340,600,1060' && b.join() === '455,700,true' && c.join() === '40,155,400', `${a} · ${b} · ${c}`)
  }
}

if (section('Botones que responden siempre y botones de ventana')) {
  const { ClickThroughController, WINDOW_ACTIONS, isWindowAction, STRIP_SIZES, WINDOW_ANCHORS } = m
  const src = (f) => readFileSync(path.join(root, f), 'utf8')
  // Una ventana de mentira con un reloj que se mueve a mano y un botón de 24×24 en (400, 100).
  const kept = { window: globalThis.window, document: globalThis.document, now: performance.now }
  let clock = 1000
  const BTN = { x: 400, y: 100, s: 24 }
  const onButton = (x, y) => x >= BTN.x && x < BTN.x + BTN.s && y >= BTN.y && y < BTN.y + BTN.s
  const fire = (target, type, props) => target.dispatchEvent(Object.assign(new Event(type), props))
  const setup = () => {
    const win = new EventTarget()
    const page = Object.assign(new EventTarget(), { style: {} })
    globalThis.window = win
    globalThis.document = { documentElement: page, elementFromPoint: (x, y) => ({ closest: () => (onButton(x, y) ? {} : null) }) }
    const sent = []
    const late = []
    const c = new ClickThroughController((v) => sent.push(v), (x, y) => late.push([x, y]))
    return { win, page, sent, late, c, move: (x, y, buttons = 0) => fire(win, 'mousemove', { clientX: x, clientY: y, buttons }), down: (x, y) => fire(win, 'pointerdown', { clientX: x, clientY: y, button: 0 }), up: (x, y) => fire(win, 'pointerup', { clientX: x, clientY: y, button: 0 }) }
  }
  try {
    Object.defineProperty(performance, 'now', { value: () => clock, configurable: true, writable: true })
    {
      const t = setup()
      t.move(50, 300)
      check('de entrada los clics son de Windows', t.sent.length === 0)
      t.move(410, 110)
      check('sobre un botón, la ventana los recibe', t.sent.join() === 'true' && t.c.isInteractive)
      clock += 200
      t.move(700, 300)
      clock += 200
      t.c.evaluate()
      check('y al salir los devuelve', t.sent.join() === 'true,false' && !t.c.isInteractive)
    }
    {
      // Quien llega deprisa: a 1,5 px/ms, la petición sale antes de pisar el botón.
      const t = setup()
      let asked = -1
      for (let x = 200; x <= 412; x += 24) {
        t.move(x, 110)
        t.c.evaluate()
        if (asked < 0 && t.sent.at(-1) === true) asked = x
        clock += 16
      }
      check('si la flecha va hacia un botón se pide antes de que llegue', asked > 0 && asked <= BTN.x - 60, `a ${BTN.x - asked} px`)
      const u = setup()
      for (let x = 200; x <= 380; x += 24) { u.move(x, 200); clock += 16 }
      check('si pasa de largo, no', u.sent.length === 0)
    }
    {
      // Movimientos que Windows no reenvía: lo cuenta el proceso principal.
      const t = setup()
      t.c.spot({ x: 410, y: 110 })
      check('sin movimientos, basta con saber dónde está la flecha', t.sent.join() === 'true')
      t.c.spot(null)
      check('y cuándo se ha ido', t.sent.join() === 'true,false')
      // Un botón que aparece debajo de una flecha quieta.
      const u = setup()
      const was = BTN.y
      BTN.y = 400
      u.move(410, 110)
      clock += 500
      u.c.evaluate()
      BTN.y = was
      u.c.evaluate()
      check('un botón que aparece bajo la flecha quieta hace caso', u.sent.join() === 'true')
    }
    {
      // La pulsación se fue a Windows y aquí solo llega el final.
      const t = setup()
      t.move(410, 110)
      clock += 60
      t.up(410, 110)
      check('un clic que llega a medias cuenta', t.late.length === 1 && t.late[0].join() === '410,110')
      t.up(410, 110)
      clock += 400
      t.up(410, 110)
      check('uno entero no se cuenta dos veces', (() => {
        const u = setup()
        u.move(410, 110)
        clock += 30
        u.down(410, 110)
        clock += 50
        u.up(410, 110)
        return u.late.length === 0
      })())
      const v = setup()
      v.move(410, 110)
      clock += 600
      v.up(410, 110)
      check('ni vale soltar mucho después algo que se pulsó en otro sitio', v.late.length === 0)
    }
    {
      const t = setup()
      t.move(410, 110)
      clock += 30
      t.down(410, 110)
      clock += 30
      t.move(900, 300, 1)
      t.c.evaluate()
      const during = t.sent.at(-1)
      fire(t.page, 'mouseleave', {})
      const still = t.sent.at(-1)
      clock += 30
      t.up(900, 300)
      clock += 400
      t.c.evaluate()
      check('arrastrando no se suelta hasta acabar', during === true && still === true && t.sent.at(-1) === false)
      const u = setup()
      u.move(410, 110)
      u.down(410, 110)
      clock += 11_000
      u.c.evaluate()
      check('una pulsación sin final no la deja cogida para siempre', !u.c.pressing)
      const v = setup()
      v.move(410, 110)
      v.c.setEnabled(false)
      const off = v.sent.at(-1)
      v.c.setEnabled(true)
      check('en pausa todo pasa a Windows, y al volver sigue donde estaba', off === false && v.sent.at(-1) === true)
      v.c.dispose()
      check('al cerrarse lo deja todo suelto', v.sent.at(-1) === false)
    }
  } finally {
    delete performance.now
    if (performance.now !== kept.now) performance.now = kept.now
    if (kept.window === undefined) delete globalThis.window
    else globalThis.window = kept.window
    if (kept.document === undefined) delete globalThis.document
    else globalThis.document = kept.document
  }
  // Dónde está la flecha: solo la posición, solo sobre la ventana y sin guardarla.
  const watch = src('electron/cursorWatch.ts')
  check('el vigilante de la flecha no toca teclado, disco ni red', !/uiohook|globalShortcut|writeFile|console\.|fetch|net\.|log\(/.test(watch) && /cursor\.run\(!hidden\)/.test(src('electron/main.ts')))
  check('los mensajes de la flecha se validan al llegar', /subscribe\(IpcChannel\.Cursor, parseCursorSpot/.test(src('electron/preload.ts')) && JSON.stringify(m.parseCursorSpot({ x: 4, y: 9, key: 'a' })) === '{"x":4,"y":9}' && [...JUNK, { x: '4', y: 9 }, { x: 4 }, { x: NaN, y: 2 }].every((v) => m.parseCursorSpot(v) === null))
  // Botones de ventana.
  check('solo hay dos acciones de ventana y nada más se acepta', WINDOW_ACTIONS.join() === 'minimize,close' && WINDOW_ACTIONS.every(isWindowAction) && [...JUNK, 'maximize', 'MINIMIZE', 'close '].every((v) => !isWindowAction(v)))
  const main = src('electron/main.ts')
  check('y solo las pide la propia ventana', /event\.sender !== overlay\.webContents \|\| !isWindowAction\(value\)/.test(main) && /if \(isWindowAction\(action\)\)/.test(src('electron/preload.ts')))
  const bar = src('src/ui/WindowBar.ts')
  check('cerrar pregunta antes', /this\.closeBtn = button\('', \(\) => this\.askClose\(\)/.test(bar) && (bar.match(/act\?\.\('close'\)/g) ?? []).length === 1)
  check('el desplegable ofrece todos los altos y todos los sitios', /for \(const id of STRIP_SIZES\)/.test(bar) && /for \(const id of WINDOW_ANCHORS\)/.test(bar) && STRIP_SIZES.length === 5 && WINDOW_ANCHORS.length === 6)
  check('todo recibe el clic', /setAttribute\('data-interactive'/.test(bar) && /setAttribute\('data-interactive'/.test(src('src/ui/dom.ts')))
  const css = src('src/ui/ui.css')
  check('en la ventana pequeña son un solo botón y en la cinta mínima van en la suya', /html\.snug \.win-bar > :not\(\.win-size\) \{ display: none; \}/.test(css) && /html\.mini \.win-bar \{ display: none; \}/.test(css) && /miniBar = new MiniBar\(.*winBar\.minimize\(\).*winBar\.askClose\(\)/.test(src('src/main.ts')))
  // La regla general de los botones va después en la hoja: las suyas tienen que ser más concretas, o los nombres largos se salen.
  check('sus estilos mandan sobre los de un botón cualquiera', /\.tb-btn\.win-option \{[^}]*white-space: normal/.test(css) && /\.tb-btn\.win-btn \{[^}]*padding: 0/.test(css) && !/^\.win-(?:option|btn) \{/m.test(css))
  check('el menú cabe en la ventana más estrecha', /\.win-pop \{[^}]*max-width: calc\(\(100vw - 16px\)/.test(css))
  check('en la ventana pequeña, la barra del Parque sigue en la misma fila', /html\.snug \.park-nav:not\(\.isle-nav\) > \.hud-btn \{ padding: 1px; \}/.test(css))
  check('las barras de la derecha les dejan sitio', /--win-w: 74px/.test(css) && /html\.snug[^{]*\{ --win-w: 28px/.test(css) && /\.park-nav[^{]*\{[^}]*right: calc\(8px \+ var\(--win-w\)\)/.test(css))
  const keys = ['min', 'minTip', 'size', 'close', 'heights', 'places', 'more', 'closeAsk', 'closeText', 'closeYes', 'stay']
  check('sus textos están en los cinco idiomas', m.LOCALES.every((l) => { const s = src(`src/i18n/locales/${l}.ts`); return keys.every((k) => s.includes(`"ui.win.${k}"`)) }))
}

if (section('8. Textos con clave numérica o de catálogo (5 idiomas)')) {
  const upTo = (n, f) => Array.from({ length: n }, (_, i) => f(i + 1))
  const families = {
    'sonidos de la Tableta': m.UI_SOUNDS.map((k) => `uisound.${k}`),
    'semillas destacadas': m.CURATED_IDS.flatMap((k) => [`seed.${k}.name`, `seed.${k}.text`]),
    'escritorio': [...m.STRIP_SIZES.map((k) => `strip.${k}`), ...m.HOVER_DIMS.map((k) => `hover.${k}`), ...m.QUIET_MODES.map((k) => `quiet.${k}`), ...m.FOCUS_TAGS.map((k) => `focus.${k}`)],
    'niveles del parque': upTo(m.PARK.maxParkLevel, (n) => `parkLevel.${n}`),
    'capítulos de la Crónica': upTo(m.CHAPTERS, (n) => [`chronicle.ch${n}.title`, `chronicle.ch${n}.text`, ...(n > 1 ? [`chronicle.req.${n}`] : [])]).flat(),
    'notas de la Crónica': upTo(m.NOTES, (n) => `chronicle.note${n}`),
    'paletas': [...upTo(m.SHOP_PALETTES_END, (n) => `palette.${n - 1}`), ...upTo(m.GRANTS.palettes, (n) => `wardrobe.grant${n - 1}`)],
    'caracteres de los dinosaurios': m.PERSONA_IDS.flatMap((p) => [`persona.${p}`, `persona.note.${p}`]),
    'detalles de calibración': upTo(m.CALIBRATION.seals.length, (n) => `seal.${n}`),
    'piezas de equipo': m.GEAR_SLOTS.flatMap((s) => upTo(m.SPECIALIST.maxGearTier, (n) => `piece.${s}.${n}`)),
    'diálogos': m.SPECIALIST_IDS.flatMap((s) => upTo(6, (n) => `banter.${s}.${n}`)),
    'objetos únicos': m.UNIQUE_DEFS.flatMap((d) => [`unique.${d.id}.name`, `unique.${d.id}.text`]),
    'muestras': m.SAMPLE_KINDS.map((k) => `sample.${k}`),
    'pulsos y familias': [...m.PULSE_KINDS.map((k) => `pulse.${k}`), ...m.DINO_FAMILIES.map((f) => `family.${f}`)],
    'modos de disparo': m.SPECIALIST_IDS.flatMap((s) => m.STANCES.flatMap((x) => [`stance.${s}.${x}.name`, `stance.${s}.${x}.hint`])),
    'estados alterados': m.STATUS_IDS.map((k) => `status.${k}`),
    'desvíos del camino': [...m.FORK_PICKS.flatMap((p) => [`island.${p}`, `ui.fork.tip.${p}`, `ui.fork.pay.${p}`]), ...m.FORK_PREFS.map((p) => `ui.fork.pref.${p}`)],
    'por qué andaba de noche': m.NIGHT_REASONS.map((r) => `ui.album.nightWhy.${r}`),
    'notas del Cuaderno de Parajes': m.SKETCH_KINDS.map((k) => `sketch.note.${k}`),
    'vínculo': [...upTo(m.MAX_BOND, (n) => `bond.perk${n}`), ...m.WISH_KINDS.filter((k) => k !== 'caress').flatMap((k) => [`ui.care.asks.${k}`, ...(k === 'gift' ? [] : [`ui.care.loves.${k}`])]), ...m.GESTURE_IDS.flatMap((g) => [`ui.care.touch.${g}`, ...(g === 'cub' ? [] : [`ui.care.adores.${g}`])])],
    'santuario avanzado': [...m.DISTRICT_IDS.map((k) => `district.${k}`), 'facility.nursery', 'facility.clinic', 'toast.nurseryBuilt', 'toast.clinicBuilt', 'facility.viewpoint', 'toast.viewpointBuilt'],
    'programa del Parque': [...m.STYLE_IDS.flatMap((k) => [`style.${k}`, `style.${k}.text`, `style.need.${k}`]), ...m.SURPRISES.map((k) => `ui.surprise.${k}`), ...m.SURPLUS_GOODS.map((k) => `good.${k}`), ...m.SURPLUS_PRIZES.map((k) => `good.${k}`), ...m.COMMENT_KINDS.map((k) => `comment.${k}`)],
    'tareas del día': m.DAILY_KINDS.map((k) => `daily.${k}`),
    'eventos de oleada': [...m.WAVE_EVENT_KINDS, 'fever', 'pair'].flatMap((k) => [`wave.${k}.name`, `wave.${k}.text`]),
    'reliquias': [...m.RELIC_IDS.flatMap((k) => [`relic.${k}.name`, `relic.${k}.fx`]), ...new Set(m.RELIC_IDS.map((k) => `relic.goal.${m.RELICS[k].stat}`))],
    'biomas y climas': [...m.BIOME_IDS.map((k) => [`biome.${k}.name`, `biome.${k}.blurb`]).flat(), ...m.WEATHER_KINDS.flatMap((k) => [`weather.${k}.name`, `weather.${k}.fx`]), ...m.OUTER_BIOMES.flatMap((k) => [`night.${k}.name`, `night.${k}.fx`])],
    'contención': [...m.RIG_KINDS.map((k) => `rig.${k}`), ...m.PROTOCOL_IDS.map((k) => `protocol.${k}`)].flatMap((k) => [`${k}.name`, `${k}.text`]),
    'destinos': m.DESTINATION_KINDS.flatMap((k) => [`dest.${k}`, `dest.extra.${k}`]),
    'mascotas y dron': [...m.PET_IDS.map((k) => `pet.${k}.fx`), ...m.DRONE_MODES.flatMap((k) => [`drone.${k}.name`, `drone.${k}.hint`])],
    'vehículo y rangos': [...upTo(m.VEHICLES.upgrades.length, (n) => `vehicle.level.${n}`), ...upTo(m.SPECIALIST.masteryLevels.length, (n) => `rank.${n}`)],
    'sinergias y sus diálogos': [...m.SYNERGIES.flatMap((s) => [`synergy.${s.id}.name`, `synergy.${s.id}.fx`]), ...['mesh', 'laser'].flatMap((k) => upTo(m.SYNERGY.duoLines, (n) => `banter.${k}.${n}`))],
    'insumos': ['darts', 'lure', 'extraction', 'battery', 'repair'].flatMap((k) => [`ui.supplies.${k}`, `ui.supplies.${k}.hint`]),
    'mina y cielo': [...m.MINE.zones.map((k) => `mine.zone.${k}`), ...m.MINERAL_IDS.map((k) => `mineral.${k}`), ...m.SKY.zones.map((k) => `sky.zone.${k}`), ...m.SKY_FINDS.map((k) => `sky.find.${k}`), ...m.SKY_GOODS.map((k) => `skyGood.${k}`), ...m.SKY_TOOLS.flatMap((k) => [`ui.sky.${k}`, `ui.sky.${k}Fx`])],
    'esqueletos': m.SKELETON_IDS.map((k) => `skeleton.bonus.${m.SKELETON_BONUS[k]}`),
    'pinturas y emblema': [...m.PAINT_IDS.flatMap((k) => [`paint.${k}`, `paint.${k}.text`, `paint.need.${k}`]), ...m.SHIELD_IDS.map((k) => `crest.shield.${k}`), ...m.CREST_ICONS.map((k) => `crest.icon.${k}`), ...m.CREST_COLORS.map((_, i) => `crest.color.${i}`)],
    'morfos, adaptaciones y rasgos': [...m.MORPH_IDS.map((k) => `morph.${k}`), ...m.REGION_IDS.map((k) => `region.${k}.name`), ...m.TRAIT_IDS.flatMap((k) => [`trait.${k}.name`, `trait.${k}.text`])],
    'datos reales': [...m.SPECIES_IDS.map((k) => `species.${k}.means`), ...new Set(m.SPECIES_IDS.map((k) => `eats.${m.eats(k)}`)), ...new Set(Object.values(m.REAL_GROUP).map((k) => `group.${k}`))],
    'inclusiones': m.INCLUSION_IDS.flatMap((k) => [`inclusion.${k}`, `inclusion.${k}.text`]),
    'cladograma': m.CLADE_IDS.flatMap((k) => [`clade.${k}`, `clade.fx.${m.CLADE_BONUS[k]}`]),
    'módulos de la Tableta': m.PANEL_IDS.flatMap((k) => [`panel.${k}.name`, `panel.${k}.text`]),
    'cría y visitas': [...['pair', 'welfare', 'queued', 'full', 'dna'].map((k) => `ui.breed.no.${k}`), ...['sniff', 'pet', 'curl', 'look'].map((k) => `ui.return.visit.${k}`)],
    'fenómenos y bitácora': [...m.PHENOMENON_IDS.flatMap((k) => [`phenomenon.${k}.name`, `phenomenon.${k}.text`]), ...m.LOG_KINDS.map((k) => `log.${k}`)],
    'mesa de ambiente y atajos': [...m.STUDY_LAYERS.map((k) => `study.${k}`), ...m.STUDY_WHEN.map((k) => `ui.study.when.${k}`), ...m.HUD_ACTIONS.map((k) => `hud.quick.${k}`)],
    'pedestales y paquetes': [...m.PIECE_IDS.flatMap((k) => [`honour.${k}`, `honour.${k}.need`]), ...m.PACK_ERRORS.map((k) => `ui.packs.error.${k}`)],
    'marcos y pegatinas': [...m.PHOTO_FRAME_IDS.flatMap((k) => [`photo.frame.${k}`, m.GRANTS.frames.includes(k) ? 'photo.need.grant' : `photo.need.${k}`]), ...m.PHOTO_STICKERS.map((k) => `photo.sticker.${k}`)],
  }
  for (const [name, keys] of Object.entries(families)) {
    const missing = m.LOCALES.flatMap((l) => keys.filter((k) => !m.tIn(l, k)).map((k) => `${l}:${k}`))
    check(`${name} con texto (${keys.length})`, keys.length > 0 && missing.length === 0, missing.slice(0, 6).join(', '))
  }
}

flush()
