// (L5·100) Cuánta memoria pide dibujar un fotograma, escena por escena. Lo usa `verify:release`; suelto: `node scripts/frame-heap.mjs`.
// El dibujo de verdad, con un lienzo que no pinta: solo queda lo que el código pide. El juego no crea objetos al dibujar; lo que se
// mide son los números con decimales que el motor de JavaScript guarda al pasarlos de una función a otra. El tope está para que
// nadie meta en ese camino una lista, un texto o una función nueva por fotograma.
import { spawnSync } from 'node:child_process'
import { mkdtempSync, rmSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
/** Bytes por fotograma que se admiten en cada escena. Hoy van de 1 200 en la mina a 7 000 en la isla. */
export const FRAME_LIMIT = 12_288
const SCENES = ['isla', 'mina', 'mando', 'cielo', 'parque', 'safari', 'mar', 'campamento']

/** Mide las ocho escenas en procesos aparte (hace falta recoger la memoria a mano). Devuelve [{ scene, bytes }]. */
export async function measureFrames() {
  const { build } = await import('vite')
  const out = mkdtempSync(path.join(os.tmpdir(), 'af-heap-'))
  const mods = ['src/game/GameWorld', 'src/render/Renderer']
  await build({
    root, configFile: false, logLevel: 'error', define: { __AF_DEMO__: 'false', __AF_STORE__: '"steam"', __AF_DEBUG__: 'false', __AF_TRAILER__: 'false' },
    plugins: [{ name: 'heap-entry', resolveId: (id) => (id.endsWith('heap-entry') ? '\0heap' : null), load: (id) => (id === '\0heap' ? mods.map((f) => `export * from ${JSON.stringify(path.join(root, `${f}.ts`))}`).join('\n') : null) }],
    build: { outDir: out, emptyOutDir: true, minify: false, target: 'node20', lib: { entry: 'heap-entry', formats: ['es'], fileName: () => 'heap.mjs' } },
  })
  try {
    const run = spawnSync(process.execPath, ['--expose-gc', '--max-semi-space-size=64', fileURLToPath(import.meta.url), 'medir', path.join(out, 'heap.mjs')], { encoding: 'utf8', maxBuffer: 1 << 24 })
    if (run.status !== 0) throw new Error(run.stderr.trim().split('\n').slice(0, 6).join('\n'))
    return JSON.parse(run.stdout.trim().split('\n').at(-1))
  } finally {
    rmSync(out, { recursive: true, force: true })
  }
}

// ---------------------------------------------------------------- dentro del proceso que mide
class Pixels {
  constructor(a, w, h) {
    this.data = typeof a === 'number' ? new Uint8ClampedArray(a * w * 4) : a
    this.width = typeof a === 'number' ? a : w
    this.height = typeof a === 'number' ? w : h
  }
}
const GRADIENT = { addColorStop() {} }
const PATTERN = { setTransform() {} }
const METRICS = { width: 40 }
/** Lienzo y contexto a la vez: guarda lo que se le pone píxel a píxel y no pinta nada más. */
class Sheet {
  width = 300; height = 150; img = null; style = {}
  fillStyle = ''; strokeStyle = ''; globalAlpha = 1; globalCompositeOperation = ''; font = ''; lineWidth = 1; lineCap = ''; lineJoin = ''; lineDashOffset = 0
  imageSmoothingEnabled = false; textAlign = ''; textBaseline = ''; filter = ''; shadowColor = ''; shadowBlur = 0
  get canvas() { return this }
  getContext() { return this }
  getImageData(x, y, w, h) {
    const o = new Pixels(w, h)
    if (this.img && x === 0 && y === 0 && this.img.width === w) o.data.set(this.img.data.subarray(0, o.data.length))
    return o
  }
  createImageData(w, h) { return new Pixels(w, h) }
  putImageData(img) { this.img = img }
  createLinearGradient() { return GRADIENT }
  createRadialGradient() { return GRADIENT }
  createPattern() { return PATTERN }
  measureText() { return METRICS }
}
for (const f of ['save', 'restore', 'translate', 'scale', 'rotate', 'transform', 'setTransform', 'beginPath', 'closePath', 'moveTo', 'lineTo', 'arc', 'arcTo', 'ellipse', 'rect', 'roundRect', 'quadraticCurveTo', 'bezierCurveTo', 'clip', 'fill', 'stroke', 'fillRect', 'strokeRect', 'clearRect', 'drawImage', 'fillText', 'strokeText', 'setLineDash']) Sheet.prototype[f] = function () {}

async function measure(bundle) {
  globalThis.document = { createElement: () => new Sheet(), fonts: { ready: Promise.resolve() } }
  globalThis.ImageData = Pixels
  const { GameWorld, Renderer } = await import(pathToFileURL(bundle).href)
  const FRAME = 1 / 30
  const found = []
  for (const scene of SCENES) {
    let seed = 7
    const w = new GameWorld({ rng: () => { seed = (Math.imul(seed, 1_103_515_245) + 12_345) >>> 0; return seed / 4_294_967_296 }, hourNow: () => 12 })
    const screen = new Sheet()
    screen.width = 2048
    screen.height = 280
    const r = new Renderer()
    let now = Date.UTC(2026, 5, 10, 9)
    const play = (secs, until = () => false) => {
      for (let i = 0; i < secs * 30 && !until(); i++) {
        now += 1000 * FRAME
        if (i % 10 === 0) w.activityPulse(1)
        w.update(FRAME, now)
        r.draw(screen, w)
      }
    }
    w.skipOnboarding()
    w.resize(1024)
    w.settings = { ...w.settings, parkTour: scene === 'safari', parkView: scene === 'safari' ? 'safari' : 'classic' }
    for (const id of ['triceratops', 'trex', 'pteranodon', 'plesiosaurus', 'gallimimus']) w.park.addDino(id, false)
    w.setMode(scene === 'parque' || scene === 'safari' ? 'park' : 'expedition')
    play(4)
    let there = true
    if (scene === 'mina') { w.orderMine(); play(240, () => w.mineVisit.phase === 'work'); there = w.mineVisit.below }
    // Llevando a alguien con las teclas, ante un animal: su flecha, su tecla y los rótulos que se apartan.
    if (scene === 'mando') { w.expedition.orderStalk('triceratops'); play(240, () => w.commandPlace === 'safari'); there = w.takeCommand(); w.commandKey('right', true); play(3); there &&= w.command.on }
    if (scene === 'cielo') { w.orderSky(); play(240, () => w.skyVisit.phase === 'work'); there = w.skyVisit.above }
    if (scene === 'mar') { w.sails = true; w.voyage.start('fern_valley', 'amber_canyon'); play(4); there = w.voyage.on }
    if (scene === 'campamento') { w.presence.armed = true; w.presence.report(0, true); w.presence.step = (d) => d; Object.defineProperty(w.presence, 'away', { get: () => true }); play(40, () => w.campShown); there = w.campShown }
    if (scene === 'safari') there = w.tourShown
    // Hasta que está todo horneado y el motor ha optimizado lo que se repite. Después, el mundo quieto y solo el reloj andando.
    const draw = (n) => { for (let i = 0; i < n; i++) { w.time += FRAME; r.draw(screen, w) } }
    play(8)
    draw(1500)
    const samples = []
    for (let k = 0; k < 15; k++) {
      draw(20)
      globalThis.gc()
      const from = process.memoryUsage().heapUsed
      draw(100)
      samples.push((process.memoryUsage().heapUsed - from) / 100)
    }
    samples.sort((a, b) => a - b)
    found.push({ scene, there, bytes: Math.round(samples[samples.length >> 1]) })
  }
  return found
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  if (process.argv[2] === 'medir') console.log(JSON.stringify(await measure(process.argv[3])))
  else {
    const found = await measureFrames()
    const bad = found.filter((f) => !f.there || !(f.bytes < FRAME_LIMIT))
    for (const f of found) console.log(`${bad.includes(f) ? '  FALLA ' : '  ok    '} ${f.scene.padEnd(11)} ${f.there ? `${f.bytes} bytes por fotograma` : 'no se ha llegado a la escena'}`)
    const most = found.reduce((a, b) => (b.bytes > a.bytes ? b : a))
    console.log(`${found.length} escenas, como mucho ${(most.bytes / 1024).toFixed(1).replace('.', ',')} KB (${most.scene})`)
    process.exit(bad.length === 0 ? 0 : 1)
  }
}
