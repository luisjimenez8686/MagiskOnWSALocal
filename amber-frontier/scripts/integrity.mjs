// (L5·100) Las cien mejoras de la Lista 5, de punta a punta: lo que `verify:release` comprueba sobre el juego ya empaquetado, sin
// fiarse de las pruebas de cada una. Devuelve una lista de { name, ok, detail }.
import { mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { pathToFileURL } from 'node:url'
import { worldPrint } from './world-print.mjs'

const MODULES = [
  'src/game/GameWorld', 'src/game/config', 'src/game/SaveSystem', 'src/game/ParkVisitCodec', 'src/game/packs/PackSchema', 'src/game/packs/samplePack',
  'src/game/park/Lineage', 'src/game/progression/Livery', 'src/game/sanctuary/Genome', 'src/game/ParkSystem', 'src/game/speciesCatalog', 'src/game/world/biomes',
  'src/game/world/Island', 'src/game/world/Mine', 'src/game/world/Sky', 'src/game/world/Depths', 'src/game/world/Heights', 'electron/saveSlots', 'shared/ipc',
]
/** La huella del mundo 2024, la misma que fija `test:sim`: si cambia, los mundos ya empezados cambiarían. */
const WORLD = [2024, 1494760506]
const NOW = Date.UTC(2026, 5, 10, 9)

/** Mejoras (1–100) que tienen su sección en lo que ha dicho `test:sim`. */
export function covered(sim) {
  const found = new Set()
  for (const line of sim.split('\n')) {
    const at = /^Lista 5 · (.*)$/.exec(line.trim())?.[1]
    if (at === undefined) continue
    // «24 y 25. …» o «71. … y 75. …»: el primer número y los que vayan detrás de una «y» o seguidos de punto.
    for (const n of at.matchAll(/(?:^|\sy\s)(\d{1,3})(?=\.|\sy\s)/g)) found.add(Number(n[1]))
  }
  return found
}

export async function integrity(root, sim) {
  const notes = []
  const note = (name, ok, detail = '') => notes.push({ name, ok, detail })
  /** Un fallo inesperado cuenta como control fallido, no tumba los demás. */
  const step = (name, fn) => { try { const [ok, detail] = fn(); note(name, ok, detail) } catch (e) { note(name, false, String(e?.stack ?? e).split('\n').slice(0, 2).join(' ')) } }
  const { build } = await import('vite')
  const tmp = mkdtempSync(path.join(os.tmpdir(), 'af-100-'))
  try {
    await build({
      root, configFile: false, logLevel: 'error', define: { __AF_DEMO__: 'false', __AF_STORE__: '"steam"', __AF_DEBUG__: 'false', __AF_TRAILER__: 'false' },
      plugins: [{ name: 'all-entry', resolveId: (id) => (id.endsWith('all-entry') ? '\0all' : null), load: (id) => (id === '\0all' ? MODULES.map((f) => `export * from ${JSON.stringify(path.join(root, `${f}.ts`))}`).join('\n') : null) }],
      build: { outDir: path.join(tmp, 'lib'), emptyOutDir: true, minify: false, target: 'node20', rollupOptions: { external: /^node:/ }, lib: { entry: 'all-entry', formats: ['es'], fileName: () => 'all.mjs' } },
    })
    const m = await import(pathToFileURL(path.join(tmp, 'lib', 'all.mjs')).href)
    const rng = (seed) => () => { seed = (Math.imul(seed, 1_103_515_245) + 12_345) >>> 0; return seed / 4_294_967_296 }
    const world = (seed = 7) => new m.GameWorld({ rng: rng(seed), hourNow: () => 12 })
    const pick = (list, r) => list[Math.floor(r() * list.length)]

    step('las 100 mejoras tienen su prueba', () => {
      const have = covered(sim)
      const missing = Array.from({ length: 100 }, (_, i) => i + 1).filter((n) => !have.has(n))
      return [missing.length === 0, missing.length === 0 ? '100 de 100' : `faltan ${missing.join(', ')}`]
    })

    step('tres partidas: la de siempre pasa a la primera, sin tocar el archivo de antes', () => {
      const dir = path.join(tmp, 'partidas')
      const old = readFileSync(path.join(root, 'scripts', 'fixtures', 'partida-v8.json'), 'utf8')
      const next = JSON.stringify(world(22).toSaveData(NOW))
      const s0 = path.join(dir, 'save.json')
      mkdirSync(dir)
      writeFileSync(s0, old)
      const slots = new m.SaveSlots(dir)
      const text = slots.load(1).data
      const kept = text === old && readFileSync(s0, 'utf8') === old && slots.load(2).data === null && slots.load(3).data === null
      const g = m.parseSaveText(text)
      const w = world(1)
      w.load(g, NOW)
      const alive = Object.keys(w.toSaveData(NOW).park.enclosures).length > 0
      slots.write(2, next, false, NOW)
      const apart = slots.load(1).data === old && slots.load(2).data === next && slots.load(3).data === null
      return [kept && alive && apart, `versión ${JSON.parse(old).version ?? '?'} abierta en la ${m.SAVE.version}`]
    })

    step('PARQUE-XXXX: ida y vuelta exacta, y nada que no salga de ahí', () => {
      const r = rng(41)
      let wrong = 0, leaks = 0, tried = 0
      for (let i = 0; i < 300; i++) {
        const names = ['', 'Lola', 'Ñandú 7', '한국', 'O’Neil']
        const ids = [...m.SPECIES_IDS].sort(() => r() - 0.5).slice(0, 1 + Math.floor(r() * m.VISIT.pens))
        const card = {
          crest: { shield: pick(m.SHIELD_IDS, r), icon: pick(m.CREST_ICONS, r), field: 3, mark: 0 }, level: 1 + Math.floor(r() * 8), museum: Math.floor(r() * 64),
          pens: ids.map((species) => ({ species, nickname: pick(names, r), morph: pick(m.MORPH_IDS, r), region: pick([null, ...m.REGION_IDS], r), habitat: pick(m.HABITAT_IDS, r), fence: 1 + Math.floor(r() * m.PARK.maxFence) })),
        }
        const code = m.encodePark(card)
        if (JSON.stringify(m.readPark(code)) !== JSON.stringify(card)) wrong++
        for (let k = 0; k < 12; k++) {
          const at = 7 + Math.floor(r() * (code.length - 7))
          const ch = pick([...'23456789ABCDEFGHJKLMNPQRSTUVWXYZ'], r)
          if (ch === code[at]) continue
          tried++
          if (m.readPark(code.slice(0, at) + ch + code.slice(at + 1))) leaks++
        }
      }
      return [wrong === 0 && leaks === 0, `300 parques, ${tried} códigos alterados y ${leaks} aceptados`]
    })

    step('packs/: solo entra lo que cumple el esquema', () => {
      const ok = (o) => m.parsePack(typeof o === 'string' ? o : JSON.stringify(o)).ok
      const sample = () => structuredClone(m.SAMPLE_PACK)
      const broken = []
      const walk = (o, at) => { for (const k of Object.keys(o)) { broken.push([...at, k]); if (o[k] !== null && typeof o[k] === 'object') walk(o[k], [...at, k]) } }
      walk(sample(), [])
      // Cada campo del paquete de muestra, uno por uno, cambiado por algo que no puede ser. Y un campo de más.
      const passed = broken.filter((at) => {
        const o = sample()
        let q = o
        for (const k of at.slice(0, -1)) q = q[k]
        q[at.at(-1)] = { extraño: 1 }
        return ok(o)
      })
      const extra = ok({ ...sample(), script: 'alert(1)' })
      return [ok(sample()) && passed.length === 0 && !extra && !ok('') && !ok('[]') && !ok('{"a":'), passed.length > 0 ? passed.map((p) => p.join('.')).join(', ') : `${broken.length} campos estropeados, ninguno aceptado`]
    })

    step('16 pisos en cada isla, del −10 al +5, y los mundos de siempre intactos', () => {
      const floors = 1 + m.MINE.galleries + m.SKY.levels
      const thin = m.V1_BIOMES.filter((b) => {
        const isle = new m.Island(b, WORLD[0])
        const mine = new m.MineField(b, m.newMineIsle(isle.seed))
        const sky = new m.SkyField(b, m.newSkyIsle(isle.seed))
        return isle.herds.length === 0 || mine.bones.length === 0 || Array.from({ length: m.SKY.levels }, (_, q) => sky.row(q).peaks.length).some((n) => n < 2)
      })
      const print = worldPrint(m, WORLD[0])
      return [floors === 16 && thin.length === 0 && print === WORLD[1], print === WORLD[1] ? `${m.V1_BIOMES.length} islas, huella ${print}` : `la huella ha cambiado: ${print}`]
    })

    step('cría dirigida: el huevo sale de los padres elegidos', () => {
      let born = 0, own = 0, albino = 0
      const L = (morph) => ({ morph, region: null })
      for (let k = 0; k < 40; k++) {
        const w = world(100 + k)
        w.skipOnboarding()
        for (const morph of ['normal', 'normal', 'albino']) w.park.addDino('triceratops', false, morph)
        const pen = w.park.enclosure('triceratops')
        pen.welfare = 90
        w.incubator.state.dna.triceratops = 9999
        const n = pen.count
        if (!w.breedPair('triceratops', L('normal'), L('albino')) || w.breedPair('triceratops', L('normal'), L('albino'))) continue
        for (const q of w.incubator.state.queue) q.progress = 1e9
        for (let i = 0; i < 30; i++) w.update(0.1, NOW + i * 100)
        if (pen.count === n + 1) born++
        const kin = pen.kin.map((x) => m.unpackKin(x)).at(-1)
        if (kin && kin.parents.map((p) => p.morph).join() === 'normal,albino' && ['normal', 'albino'].includes(kin.morph)) own++
        if (kin?.morph === 'albino') albino++
      }
      return [born === 40 && own === 40 && albino > 0 && albino < 40, `${born} nacimientos, ${albino} con el aspecto del padre raro`]
    })

    step('cero DOM en src/game/', () => {
      const dom = /\b(document|window|navigator|localStorage|sessionStorage|HTML\w*Element|CanvasRenderingContext2D|AudioContext|requestAnimationFrame|XMLHttpRequest)\b\s*(\.|\(|\[|;|,|\)|>)|from '(\.\.\/)+(render|ui|audio|input|platform|engine|trailer)\/|from 'electron'/
      const files = readdirSync(path.join(root, 'src', 'game'), { recursive: true, withFileTypes: true }).filter((d) => d.isFile() && d.name.endsWith('.ts')).map((d) => path.join(d.parentPath, d.name))
      const hits = files.filter((f) => dom.test(readFileSync(f, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:])\/\/.*$/gm, '$1')))
      return [files.length > 0 && hits.length === 0, hits.map((f) => path.relative(root, f)).join(', ') || `${files.length} archivos`]
    })
  } finally {
    rmSync(tmp, { recursive: true, force: true })
  }
  return notes
}
