// (L3·49) Pruebas sin DOM: `npm run test:sim`. Empaqueta la lógica pura con Vite y la ejecuta en Node.
//   1. migración de guardados v1 → versión actual   2. rechazo de partidas ajenas (Taskbar Hero) o rotas
//   3. simulación acelerada de 12 h sin NaN ni desbordamientos   4. 0 emojis en la interfaz
//   5. 0 fugas de DOM en src/game/   6. Steamworks: 45 logros únicos y estadísticas válidas
//   7. lógica de la Fase 6 (búsqueda, vista previa, marcos, música)
//   8. textos con clave numérica o de catálogo: las que TypeScript no puede comprobar
import { mkdtempSync, readdirSync, readFileSync, rmSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { build } from 'vite'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const HOURS = Number(process.env.SIM_HOURS ?? 12)
let failed = 0
let passed = 0
const check = (name, cond, detail = '') => {
  if (cond) passed++
  else {
    failed++
    console.error(`  FALLA  ${name}${detail ? `: ${detail}` : ''}`)
  }
}
const section = (name) => console.log(`\n${name}`)
const files = (dir, ext = /\.(ts|css|html)$/) =>
  readdirSync(path.join(root, dir), { recursive: true, withFileTypes: true })
    .filter((d) => d.isFile() && ext.test(d.name))
    .map((d) => path.join(d.parentPath, d.name))

// ---------------------------------------------------------------- empaquetado
const ENTRY = '\0sim-entry'
const MODULES = [
  'src/game/GameWorld', 'src/game/SaveSystem', 'src/game/config', 'src/game/speciesCatalog', 'src/game/speciesQuery', 'src/game/SavePreview',
  'src/game/PhotoFrames', 'src/game/progression/AchievementSystem', 'src/platform/steamAchievements', 'src/platform/steamStats', 'src/game/audio/ProceduralLofi', 'shared/ipc',
  'src/i18n/index', 'src/game/progression/Wardrobe', 'src/game/progression/UniqueSystem', 'src/game/sanctuary/Lab', 'src/game/world/AtlasSystem', 'src/game/SpecialistSystem',
]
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
  build: { outDir: out, emptyOutDir: true, minify: false, target: 'node20', lib: { entry: 'sim-entry', formats: ['es'], fileName: () => 'sim.mjs' } },
})
const bundle = await import(pathToFileURL(path.join(out, 'sim.mjs')).href)
rmSync(out, { recursive: true, force: true })
const m = Object.assign({}, ...MODULES.map((_, i) => bundle[`m${i}`]))
const { GameWorld, parseSaveText, SAVE } = m

/** Generador determinista (mulberry32): un fallo se puede repetir. */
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
section(`1. Migración v1 → v${SAVE.version}`)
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
for (let v = 1; v <= SAVE.version; v++) {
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

// ---------------------------------------------------------------- 2. rechazo
section('2. Partidas ajenas o dañadas')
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

// ---------------------------------------------------------------- 3. simulación
section(`3. Simulación de ${HOURS} h`)
{
  const w = newWorld(2026)
  w.skipOnboarding()
  w.settings = { ...w.settings, parkView: 'safari' }
  let now = NOW
  const t0 = performance.now()
  let bad = []
  let maxEvents = 0
  let maxToasts = 0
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
    if (i % 6_000 === 0) { w.upgradePark(); for (const id of m.SPECIES_IDS) { w.incubator.prepare(id); w.upgradeFence(id) } }
    if (i % 18_000 === 0) w.startPomodoro(now)
    if (i % 36_000 === 0) {
      for (const b of Object.keys(w.expedition.state.level)) if (w.setBiome(b)) break
      const text = saveText(w, now)
      bad = broken(JSON.parse(text))
      if (/:null/.test(text)) for (const p of broken(w.toSaveData(now))) bad.push(p)
      const again = parseSaveText(text)
      check(`hora ${i / 36_000}: el guardado se vuelve a leer`, again !== null && Math.abs(again.funds - w.funds) < 1)
    }
  }
  const s = w.toSaveData(now)
  check('sin NaN, infinitos ni desbordamientos', bad.length === 0 && broken(s).length === 0, bad.slice(0, 8).join(', '))
  check('hubo progreso', w.totalFunds > 0 && s.endgame.archive.kills > 0, `fondos ${w.totalFunds}, bajas ${s.endgame.archive.kills}`)
  check('las colas no crecen sin fin', maxEvents < 500 && maxToasts < 20 && w.floats.items.length < 100, `eventos ${maxEvents}, avisos ${maxToasts}`)
  check('las estadísticas son finitas', broken(w.stats).length === 0)
  console.log(`  ${steps} pasos en ${((performance.now() - t0) / 1000).toFixed(1)} s · fondos ${Math.round(w.totalFunds)} · bajas ${s.endgame.archive.kills} · parque Nv. ${s.park.level} · guardado ${(JSON.stringify(s).length / 1024).toFixed(0)} KB`)
  // Ausencia de 12 h y ventana oculta.
  const g = parseSaveText(saveText(w, now))
  const w2 = newWorld(3)
  w2.load(g, now + HOURS * 3_600_000)
  check('ausencia larga sin números rotos', broken(w2.toSaveData(now + HOURS * 3_600_000)).length === 0)
  w2.hiddenTick(60, now + HOURS * 3_600_000 + 60_000)
  check('pulso oculto sin números rotos', broken(w2.toSaveData(now + HOURS * 3_600_000 + 60_000)).length === 0)
}

// ---------------------------------------------------------------- 4. emojis
section('4. Interfaz sin emojis')
{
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
section('5. Lógica sin DOM')
{
  const dom = /\b(document|window|navigator|localStorage|sessionStorage|HTML\w*Element|CanvasRenderingContext2D|AudioContext|requestAnimationFrame|XMLHttpRequest)\b\s*(\.|\(|\[|;|,|\)|>)/
  const outside = /from '(\.\.\/)+(render|ui|audio|input|platform|engine|trailer)\//
  const hits = []
  for (const f of files('src/game', /\.ts$/)) {
    const code = readFileSync(f, 'utf8').replace(/\/\*[\s\S]*?\*\//g, (c) => c.replace(/[^\n]/g, ' ')).replace(/(^|[^:])\/\/.*$/gm, '$1')
    code.split('\n').forEach((line, i) => { if (dom.test(line) || outside.test(line)) hits.push(`${path.relative(root, f)}:${i + 1}`) })
  }
  check('0 fugas de DOM en src/game', hits.length === 0, hits.slice(0, 8).join(', '))
}

// ---------------------------------------------------------------- 6. Steam
section('6. Steamworks')
{
  const names = m.ACHIEVEMENT_IDS.map((id) => m.steamApiName(id))
  check('45 logros', m.ACHIEVEMENT_IDS.length === 45, String(m.ACHIEVEMENT_IDS.length))
  check('nombres de API únicos y válidos', new Set(names).size === 45 && names.every((n) => typeof n === 'string' && m.STEAM_API_NAME_RE.test(n)), names.filter((n, i) => names.indexOf(n) !== i).join(', '))
  const w = newWorld()
  const v = m.steamStatValues(w.stats)
  check('estadísticas enteras de 32 bits', Object.keys(v).length === m.STEAM_STAT_NAMES.length && Object.entries(v).every(([k, n]) => m.STEAM_API_NAME_RE.test(k) && Number.isInteger(n) && n >= 0))
  const huge = m.steamStatValues({ ...w.stats, fundsEarned: 1e300, kills: NaN })
  check('estadísticas saturan sin romperse', huge.STAT_FUNDS_EARNED === 2_147_483_647 && huge.STAT_DEFEATS === 0)
}

// ---------------------------------------------------------------- 7. Fase 6
section('7. Búsqueda, vista previa, marcos y música')
{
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
  const none = { maxCrit: 0, deepest: 0, focusSeconds: 0, bestStreak: 0, skeletons: 0, kills: 0, ancestralKills: 0, photos: 0 }
  const all = Object.fromEntries(Object.keys(none).map((k) => [k, 1e6]))
  check('marcos: uno al empezar, todos al final', m.PHOTO_FRAME_IDS.filter((f) => m.frameUnlocked(f, none)).join() === 'amber' && m.PHOTO_FRAME_IDS.every((f) => m.frameUnlocked(f, all)))
  for (const scene of m.MUSIC_SCENES) {
    const rng = rngOf(1)
    let good = true
    for (let bar = 0; bar < 200; bar++) {
      const plan = m.composeBar(rng, bar, scene)
      good &&= plan.notes.length > 0 && plan.notes.every((n) => n.midi >= 38 && n.midi <= m.LOFI.topMidi && n.beat >= 0 && n.beat < 4 && [0, 2, 3, 5, 7, 9, 10].includes((n.midi - 38) % 12))
    }
    check(`música ${scene}: siempre en Re Dórico y dentro del registro`, good)
  }
  const prog = m.MUSIC_SCENES.map((s) => JSON.stringify(m.SCENE_SCORES[s].progressions))
  check('cuatro progresiones distintas', new Set(prog).size === 4)
}

// ---------------------------------------------------------------- escala
section('Escala de vehículos e instrumentos')
for (const [name, p] of Object.entries(m.FIELD_PROPS)) {
  const off = Math.max(Math.abs(p.w / m.PX_PER_METRE / p.lengthM - 1), Math.abs(p.h / m.PX_PER_METRE / p.heightM - 1))
  check(`${name} a escala de una persona`, off <= 0.1, `${(off * 100).toFixed(0)} % de desvío`)
}

// ---------------------------------------------------------------- 8. textos dinámicos
section('8. Textos con clave numérica o de catálogo (5 idiomas)')
{
  const upTo = (n, f) => Array.from({ length: n }, (_, i) => f(i + 1))
  const families = {
    'niveles del parque': upTo(m.PARK.maxParkLevel, (n) => `parkLevel.${n}`),
    'capítulos de la Crónica': upTo(m.CHAPTERS, (n) => [`chronicle.ch${n}.title`, `chronicle.ch${n}.text`, ...(n > 1 ? [`chronicle.req.${n}`] : [])]).flat(),
    'notas de la Crónica': upTo(m.NOTES, (n) => `chronicle.note${n}`),
    'paletas': upTo(m.TOTAL_PALETTES, (n) => `palette.${n - 1}`),
    'piezas de equipo': m.GEAR_SLOTS.flatMap((s) => upTo(m.SPECIALIST.maxGearTier, (n) => `piece.${s}.${n}`)),
    'diálogos': m.SPECIALIST_IDS.flatMap((s) => upTo(6, (n) => `banter.${s}.${n}`)),
    'objetos únicos': m.UNIQUE_DEFS.flatMap((d) => [`unique.${d.id}.name`, `unique.${d.id}.text`]),
    'muestras': m.SAMPLE_KINDS.map((k) => `sample.${k}`),
    'esqueletos': m.SKELETON_IDS.map((k) => `skeleton.bonus.${m.SKELETON_BONUS[k]}`),
  }
  for (const [name, keys] of Object.entries(families)) {
    const missing = m.LOCALES.flatMap((l) => keys.filter((k) => !m.tIn(l, k)).map((k) => `${l}:${k}`))
    check(`${name} con texto (${keys.length})`, keys.length > 0 && missing.length === 0, missing.slice(0, 6).join(', '))
  }
}

console.log(`\n${passed} comprobaciones correctas, ${failed} fallidas`)
process.exit(failed === 0 ? 0 : 1)
