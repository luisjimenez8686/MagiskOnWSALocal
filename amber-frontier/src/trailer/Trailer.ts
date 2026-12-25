import { COMBAT, ETHOLOGY, GAME_HEIGHT } from '../game/config'
import type { GameWorld } from '../game/GameWorld'
import type { Settings } from '../game/Settings'
import { SPECIES, SPECIES_IDS, type SpeciesId } from '../game/speciesCatalog'
import type { WeatherKind } from '../game/world/biomes'
import { button, el, setText } from '../ui/dom'
import './trailer.css'

/**
 * (L3·50) Modo Captura para el tráiler y los GIF de la tienda. SOLO DESARROLLO: `main.ts` lo importa dentro de
 * `import.meta.env.DEV`, así que ni este archivo ni sus textos llegan a la compilación de producción.
 * La partida real no corre peligro: con `?trailer` no se carga ni se escribe ningún guardado.
 *
 * Teclas: 1–9 y 0 escenas · H HUD · P fotograma PNG · R grabar/parar WebM a 30 FPS · T este panel.
 */
export interface TrailerHost {
  world: GameWorld
  canvas: HTMLCanvasElement
  setSettings(patch: Partial<Settings>): void
  /** Sin avisos en la franja (los números de combate se quedan). */
  setNotices(v: boolean): void
}

/** Escala de la grabación y del PNG: píxeles enteros, sin suavizar. */
const OUT_SCALE = 2
const FPS = 30
const PARK_CAST: readonly SpeciesId[] = ['brachiosaurus', 'triceratops', 'trex', 'stegosaurus', 'pteranodon', 'mosasaurus', 'plesiosaurus', 'velociraptor']
const SKIES: Readonly<Record<string, readonly [string, string]>> = {
  dawn: ['#7f8fc0', '#ffd9a8'], day: ['#6fb7de', '#dff1e6'], dusk: ['#4b4a86', '#f7b26a'], night: ['#0b1128', '#2b3d70'],
}

interface Scene {
  key: string
  name: string
  run(): void
}

export class Trailer {
  private readonly panel = el('div', 'trailer-panel')
  private readonly status = el('div', 'trailer-status')
  private readonly mix = document.createElement('canvas')
  private comboTimer = 0
  private recorder: MediaRecorder | null = null
  private readonly scenes: readonly Scene[]

  constructor(private readonly host: TrailerHost) {
    const w = host.world
    w.skipOnboarding()
    w.funds = 5_000_000
    for (const id of PARK_CAST) {
      if (!SPECIES_IDS.includes(id)) continue
      w.album.state.entries[id].seen = true
      if (!w.park.enclosure(id)) w.park.addDino(id, false)
    }
    w.park.state.level = Math.max(w.park.state.level, 5)
    w.park.markRosterDirty()
    this.scenes = [
      { key: '1', name: 'Jefe Apex', run: () => this.boss() },
      { key: '2', name: 'Combo de Definitivas', run: () => this.combo() },
      { key: '3', name: 'Eclosión de huevo', run: () => this.hatch() },
      { key: '4', name: 'Salto del Mosasaurio', run: () => this.leap() },
      { key: '5', name: 'Safari nocturno', run: () => this.park('safari', 'night', 'clear') },
      { key: '6', name: 'Lluvia', run: () => this.field('fern_valley', 'day', 'rain') },
      { key: '7', name: 'Aurora', run: () => this.field('frost_plateau', 'night', 'aurora') },
      { key: '8', name: 'Laguna', run: () => this.field('coral_lagoon', 'day', 'clear') },
      { key: '9', name: 'Santuario de día', run: () => this.park('safari', 'day', 'clear') },
      { key: '0', name: 'Reiniciar escena', run: () => this.field('fern_valley', 'day', 'clear') },
    ]
    this.build()
    window.addEventListener('keydown', (e) => this.onKey(e))
    // Se empieza con la pantalla limpia: el panel solo aparece con T.
    this.panel.hidden = true
    host.setNotices(false)
    document.documentElement.classList.add('trailer-clean')
  }

  private build(): void {
    this.panel.dataset['interactive'] = ''
    this.panel.append(el('div', 'trailer-title', 'Captura (T oculta)'))
    for (const s of this.scenes) this.panel.append(button(`${s.key} · ${s.name}`, () => this.play(s)))
    this.panel.append(
      button('H · HUD', () => this.toggleHud()),
      button('P · Fotograma PNG', () => this.still()),
      button('R · Grabar WebM', () => this.record()),
      this.status,
    )
    document.body.append(this.panel)
  }

  private play(s: Scene): void {
    this.host.world.toasts.items.length = 0
    s.run()
    setText(this.status, s.name)
  }

  private onKey(e: KeyboardEvent): void {
    if (e.ctrlKey || e.altKey || e.metaKey || e.repeat || e.target instanceof HTMLInputElement) return
    const k = e.key.toLowerCase()
    const scene = this.scenes.find((s) => s.key === k)
    if (scene) this.play(scene)
    else if (k === 'h') this.toggleHud()
    else if (k === 'p') this.still()
    else if (k === 'r') this.record()
    else if (k === 't') this.panel.hidden = !this.panel.hidden
    else return
    e.preventDefault()
  }

  private toggleHud(): void {
    const off = document.documentElement.classList.toggle('trailer-clean')
    this.host.setNotices(!off)
  }

  // ---------------------------------------------------------------- escenas

  private weather(kind: WeatherKind): void {
    const w = this.host.world
    this.host.setSettings({ weatherEnabled: true })
    w.weather.enabled = true
    w.weather.kind = kind
    // El azar no cambia el cielo en mitad de una toma.
    w.weather.hold()
  }

  private field(biome: 'fern_valley' | 'frost_plateau' | 'coral_lagoon', phase: 'day' | 'night', weather: WeatherKind): void {
    const w = this.host.world
    w.setMode('expedition')
    // Sin pasar por el desbloqueo: aquí todas las islas están disponibles.
    w.expedition.state.biome = biome
    w.expedition.restart()
    w.dayNight.setOverride(phase)
    this.weather(weather)
  }

  private park(view: 'safari' | 'classic', phase: 'day' | 'night', weather: WeatherKind): void {
    const w = this.host.world
    this.host.setSettings({ parkView: view })
    w.setMode('park')
    w.dayNight.setOverride(phase)
    this.weather(weather)
  }

  private boss(): void {
    this.field('fern_valley', 'day', 'clear')
    this.host.world.expedition.restart(COMBAT.waves)
  }

  private combo(): void {
    const w = this.host.world
    w.setMode('expedition')
    const exp = w.expedition
    if (exp.hasEvent) exp.event.hp = exp.event.maxHp = Math.max(exp.event.maxHp, 4000)
    exp.comboPartner = exp.leader === 'tracker' ? 'paleontologist' : 'tracker'
    exp.comboAlways = true
    exp.state.autoUltimate = true
    // La lanza el propio combate (con su rótulo y efectos) en cuanto haya un rival a tiro.
    const before = exp.squad.ultCount
    window.clearInterval(this.comboTimer)
    this.comboTimer = window.setInterval(() => {
      if (exp.squad.ultCount !== before || w.mode !== 'expedition') window.clearInterval(this.comboTimer)
      else exp.squad.energy = COMBAT.energyMax
    }, 50)
  }

  private hatch(): void {
    const w = this.host.world
    this.park('classic', 'day', 'clear')
    w.incubator.state.queue.length = 0
    w.incubator.addAmberEgg('triceratops')
    const egg = w.incubator.current
    // Medio latido para que se vea el huevo antes de romperse.
    if (!egg) return
    window.setTimeout(() => {
      egg.progress = 1e9
      w.activityPulse()
    }, 700)
  }

  private leap(): void {
    const w = this.host.world
    this.park('classic', 'day', 'clear')
    w.park.setFocus('mosasaurus')
    window.setTimeout(() => {
      const m = w.park.walkers.find((x) => SPECIES[x.species].id === 'mosasaurus')
      if (!m) return
      m.act = 'leap'
      m.pose = 'roar'
      m.timer = ETHOLOGY.leapSeconds
    }, 300)
  }

  // ---------------------------------------------------------------- captura

  /** Se llama tras cada fotograma: copia la franja sobre un cielo opaco (el del juego es transparente). */
  afterDraw(): void {
    if (this.recorder) this.compose()
  }

  private compose(): void {
    const src = this.host.canvas
    const c = this.mix
    const W = (src.width / src.height) * GAME_HEIGHT * OUT_SCALE
    const H = GAME_HEIGHT * OUT_SCALE
    if (c.width !== W || c.height !== H) {
      c.width = W
      c.height = H
    }
    const ctx = c.getContext('2d')
    if (!ctx) return
    const [a, b] = SKIES[this.host.world.dayNight.phase] ?? ['#6fb7de', '#dff1e6']
    const g = ctx.createLinearGradient(0, 0, 0, H)
    g.addColorStop(0, a)
    g.addColorStop(1, b)
    ctx.fillStyle = g
    ctx.fillRect(0, 0, W, H)
    ctx.imageSmoothingEnabled = false
    ctx.drawImage(src, 0, 0, W, H)
  }

  private download(url: string, name: string): void {
    const a = document.createElement('a')
    a.href = url
    a.download = name
    a.click()
  }

  private still(): void {
    this.compose()
    this.download(this.mix.toDataURL('image/png'), `amber-frontier-${Date.now()}.png`)
    setText(this.status, 'PNG guardado')
  }

  private record(): void {
    if (this.recorder) {
      this.recorder.stop()
      return
    }
    this.compose()
    const type = ['video/webm;codecs=vp9', 'video/webm'].find((m) => MediaRecorder.isTypeSupported(m))
    const rec = new MediaRecorder(this.mix.captureStream(FPS), { ...(type ? { mimeType: type } : {}), videoBitsPerSecond: 16_000_000 })
    const parts: Blob[] = []
    rec.ondataavailable = (e) => { if (e.data.size > 0) parts.push(e.data) }
    rec.onstop = () => {
      this.recorder = null
      const url = URL.createObjectURL(new Blob(parts, { type: 'video/webm' }))
      this.download(url, `amber-frontier-${Date.now()}.webm`)
      window.setTimeout(() => URL.revokeObjectURL(url), 10_000)
      setText(this.status, 'WebM guardado')
    }
    this.recorder = rec
    rec.start()
    setText(this.status, 'Grabando: R para parar')
  }
}
