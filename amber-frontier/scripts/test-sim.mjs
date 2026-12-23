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
  'src/game/combat/Affinity', 'src/game/combat/Status', 'src/game/combat/WaveEvents', 'src/game/combat/TacticalLog', 'src/game/combat/Combat',
  'src/i18n/index', 'src/game/progression/Wardrobe', 'src/game/progression/Livery', 'src/game/progression/UniqueSystem', 'src/game/sanctuary/Lab', 'src/game/world/AtlasSystem', 'src/game/SpecialistSystem',
  'src/game/crew/FieldCrew', 'src/game/ParkSystem', 'src/game/park/ParkMap', 'src/game/ExpeditionSystem', 'src/game/progression/Synergy', 'src/game/combat/FieldSupplies',
  'src/game/demo', 'src/game/world/biomes', 'src/game/world/TerrainSystem', 'src/game/world/WeatherSystem', 'src/game/world/Traverse',
  'src/game/park/SafariSystem',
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
  // (L4·46–48) Pinturas, emblema y pegatinas.
  check('pinturas: solo la clásica al empezar, las seis al final', m.PAINT_IDS.filter((k) => m.paintUnlocked(k, none)).join() === 'classic' && m.PAINT_IDS.every((k) => m.paintUnlocked(k, all)))
  check('cosméticos: 6 pinturas y 12 marcos, un bit por cada uno', m.cosmeticMask(all) === 2 ** (m.PAINT_IDS.length + m.PHOTO_FRAME_IDS.length) - 1 && m.PAINT_IDS.length === 6 && m.PHOTO_FRAME_IDS.length === 12)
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

// ---------------------------------------------------------------- combate táctico avanzado (Lista 4, Fase 1)
section('Combate táctico: afinidades, estados, eventos, dúo, fiebre, domo y registro')
{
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
    const mid = gaps.filter((g) => g >= 3 && g <= 5).length / gaps.length
    check('un evento cada 3-5 oleadas', mid === 1, `${(mid * 100).toFixed(0)} % de ${gaps.length}`)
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
    run(x, 6, () => x.event.charge >= 0)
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
    run(x, 5, () => x.event.active)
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
section('Sexto especialista, reliquias, mascota, dron, vehículo, maestría e insumos')
{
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
section('Islas exteriores: 5 biomas, 5 destinos, climas, terrenos, noches y Travesía')
{
  const { OUTER_BIOMES, BIOME_IDS, BIOMES, SPECIES, SPECIES_IDS, DESTINATION, DESTINATION_KINDS, TERRAIN, TRAVERSE, NIGHT_FX, WEATHER_FX } = m
  const near = (a, b, tol = 1e-6) => Math.abs(a - b) <= tol * Math.max(1, Math.abs(b))
  /** Mundo con todas las islas abiertas, ya en `biome`. */
  const at = (biome, seed = 9) => {
    const w = newWorld(seed)
    w.skipOnboarding()
    w.setMode('expedition')
    w.expedition.state.completed.fern_valley = 60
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
    check('12 biomas; se abren con 20, 25, 28, 32 y 38 expediciones', BIOME_IDS.length === 12 && [19, 20, 25, 28, 32, 38].map((n) => open(n).length).join() === '0,1,2,3,4,5')
    check('la Cuenca del Pérmico se abre tras una Nueva Reserva', open(0, { permianOpen: true }).join() === 'permian_basin')
    const poor = OUTER_BIOMES.filter((b) => {
      const pool = SPECIES_IDS.filter((id) => m.appearsIn(SPECIES[id], b))
      return pool.length < 6 || new Set(pool.map((id) => SPECIES[id].diet)).size < 2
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
    check('8 destinos; el Muelle solo existe en la Laguna', DESTINATION_KINDS.length === 8 && BIOME_IDS.every((b) => m.destinationAllowed('dock', b) === (b === 'coral_lagoon')))
    const land = ['nest', 'pit', 'tower', 'geode', 'station']
    check('ningún destino de tierra bajo el agua', land.every((k) => !m.destinationAllowed(k, 'coral_lagoon')))
    {
      // Al salir de la Laguna, ni el destino a la vista ni el que se desvanece pueden seguir siendo de agua.
      const w = at('fern_valley', 41)
      const x = w.expedition
      const wrong = []
      for (const b of BIOME_IDS) {
        if (b === 'coral_lagoon' || b === 'geothermal_rift') continue
        w.setBiome('coral_lagoon')
        x.state.destination = 'dock'
        x.destPrevKind = 'dock'
        x.destOutT = 1
        w.setBiome(b)
        if (x.biome !== b || x.destOutT > 0 || !m.destinationAllowed(x.state.destination, b)) wrong.push(b)
        for (let i = 0; i < 200; i++) if (!m.destinationAllowed(x.rollDestination(), b)) wrong.push(b)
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
section('Catálogo de 108 especies: planos, biomas, Apex, fichas, semiacuáticos, esqueletos y hallazgos')
{
  const { SPECIES, SPECIES_IDS, PLAN_OF, PALEO, AMPHIBIOUS, APEX_BOSSES, BIOME_IDS, ALSO_IN, AMPHIBIAN, SKELETON_IDS, SKELETON_BONUS, UNIQUE_DEFS, NEW_FIND_IDS, ParkSystem } = m
  const native = (b) => SPECIES_IDS.filter((id) => SPECIES[id].biome === b)
  const news = SPECIES_IDS.slice(72)
  // 31–34
  check('108 especies sin repetir y las 72 primeras en su sitio', SPECIES_IDS.length === 108 && new Set(SPECIES_IDS).size === 108 && SPECIES_IDS[0] === 'triceratops' && SPECIES_IDS[71] === 'argentinosaurus' && SPECIES_IDS[72] === 'shuvuuia')
  const plans = (p) => SPECIES_IDS.filter((id) => PLAN_OF[id] === p).length
  check('los 4 planos nuevos tienen fauna', ['crocodilian', 'glider', 'synapsid', 'fish'].every((p) => plans(p) >= 2))
  check('nativas: 12 de Dunas, 12 de Dosel y 12 del Pérmico y las aguas', native('ochre_dunes').length === 12 && native('primordial_canopy').length === 12 && news.length - 24 === 12 && native('permian_basin').length >= 10, `${native('permian_basin').length}`)
  const swims = (id) => SPECIES[id].diet === 'swimmer'
  const wet = BIOME_IDS.flatMap((b) => SPECIES_IDS.filter((id) => m.livesIn(SPECIES[id], b) && swims(id) !== (b === 'coral_lagoon')).map((id) => `${id}@${b}`))
  check('los nadadores solo viven en la Laguna y nadie de tierra en ella', wet.length === 0, wet.slice(0, 5).join())
  check('ningún bioma repite especie como nativa y visitante', Object.entries(ALSO_IN).every(([b, l]) => new Set(l).size === l.length && l.every((id) => SPECIES[id].biome !== b)))
  // 35
  check('cada bioma tiene al menos 3 Jefes: marinos en la Laguna y de tierra en el resto', BIOME_IDS.every((b) => APEX_BOSSES[b].length >= 3 && APEX_BOSSES[b].every((id) => swims(id) === (b === 'coral_lagoon'))))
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
section('Parque a lo largo: Reserva, Gran Aviario y Oceanario, un recinto por especie y cámara viajera')
{
  const { SPECIES, SPECIES_IDS } = m
  const PASS = new Set(['entrance', 'trail', 'plaza', 'glasshouse', 'garden', 'tunnel', 'isthmus', 'end'])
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
  check('de un parque a otro se pasa por la plaza, el invernadero y el túnel', kinds.indexOf('plaza') > kinds.lastIndexOf('land') && kinds.indexOf('glasshouse') === kinds.indexOf('aviary') - 1 && kinds.indexOf('tunnel') === kinds.indexOf('lagoon') - 1 && kinds[0] === 'entrance' && kinds[kinds.length - 1] === 'end')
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
section('Escenas entre dinosaurios: topes, cobijo bajo la lluvia, comedero y vuelo en círculo')
{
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

  for (const id of ['triceratops', 'pachycephalosaurus']) {
    const w = stage(id, 3)
    let pairs = 0
    let uneven = 0
    let hits = 0
    let last = -1
    play(w, 400, (ws) => {
      const duel = ws.filter((k) => k.act === 'butt' && k.pose === 'roar')
      if (duel.length === 0) return
      if (duel.length !== 2 || duel[0].dir === duel[1].dir || Math.abs(duel[0].timer - duel[1].timer) > 0.01) uneven++
      pairs++
      const h = ParkSystem.buttAt(duel[0]).hit
      if (h >= 0 && last < 0) hits++
      last = h
    })
    check(`${id}: topes siempre de dos en dos, cara a cara y a la vez`, pairs > 100 && uneven === 0 && hits >= ETHOLOGY.butts, `${pairs} pasos, ${uneven} descuadres, ${hits} choques`)
  }
  {
    const rain = stage('maiasaura', 2, { baby: true, weather: 'rain' })
    const dry = stage('maiasaura', 2, { baby: true })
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
    'pulsos y familias': [...m.PULSE_KINDS.map((k) => `pulse.${k}`), ...m.DINO_FAMILIES.map((f) => `family.${f}`)],
    'modos de disparo': m.SPECIALIST_IDS.flatMap((s) => m.STANCES.flatMap((x) => [`stance.${s}.${x}.name`, `stance.${s}.${x}.hint`])),
    'estados alterados': m.STATUS_IDS.map((k) => `status.${k}`),
    'eventos de oleada': [...m.WAVE_EVENT_KINDS, 'fever'].flatMap((k) => [`wave.${k}.name`, `wave.${k}.text`]),
    'reliquias': [...m.RELIC_IDS.flatMap((k) => [`relic.${k}.name`, `relic.${k}.fx`]), ...new Set(m.RELIC_IDS.map((k) => `relic.goal.${m.RELICS[k].stat}`))],
    'biomas y climas': [...m.BIOME_IDS.map((k) => [`biome.${k}.name`, `biome.${k}.blurb`]).flat(), ...m.WEATHER_KINDS.flatMap((k) => [`weather.${k}.name`, `weather.${k}.fx`]), ...m.OUTER_BIOMES.flatMap((k) => [`night.${k}.name`, `night.${k}.fx`])],
    'destinos': m.DESTINATION_KINDS.map((k) => `dest.${k}`),
    'mascotas y dron': [...m.PET_IDS.map((k) => `pet.${k}.fx`), ...m.DRONE_MODES.flatMap((k) => [`drone.${k}.name`, `drone.${k}.hint`])],
    'vehículo y rangos': [...upTo(m.VEHICLES.upgrades.length, (n) => `vehicle.level.${n}`), ...upTo(m.SPECIALIST.masteryLevels.length, (n) => `rank.${n}`)],
    'sinergias y sus diálogos': [...m.SYNERGIES.flatMap((s) => [`synergy.${s.id}.name`, `synergy.${s.id}.fx`]), ...['mesh', 'laser'].flatMap((k) => upTo(m.SYNERGY.duoLines, (n) => `banter.${k}.${n}`))],
    'insumos': ['darts', 'lure', 'extraction', 'battery', 'repair'].flatMap((k) => [`ui.supplies.${k}`, `ui.supplies.${k}.hint`]),
    'esqueletos': m.SKELETON_IDS.map((k) => `skeleton.bonus.${m.SKELETON_BONUS[k]}`),
    'pinturas y emblema': [...m.PAINT_IDS.flatMap((k) => [`paint.${k}`, `paint.${k}.text`, `paint.need.${k}`]), ...m.SHIELD_IDS.map((k) => `crest.shield.${k}`), ...m.CREST_ICONS.map((k) => `crest.icon.${k}`), ...m.CREST_COLORS.map((_, i) => `crest.color.${i}`)],
    'marcos y pegatinas': [...m.PHOTO_FRAME_IDS.flatMap((k) => [`photo.frame.${k}`, `photo.need.${k}`]), ...m.PHOTO_STICKERS.map((k) => `photo.sticker.${k}`)],
  }
  for (const [name, keys] of Object.entries(families)) {
    const missing = m.LOCALES.flatMap((l) => keys.filter((k) => !m.tIn(l, k)).map((k) => `${l}:${k}`))
    check(`${name} con texto (${keys.length})`, keys.length > 0 && missing.length === 0, missing.slice(0, 6).join(', '))
  }
}

console.log(`\n${passed} comprobaciones correctas, ${failed} fallidas`)
process.exit(failed === 0 ? 0 : 1)
