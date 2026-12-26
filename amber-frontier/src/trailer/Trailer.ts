import { COMBAT, DUO, ETHOLOGY, GAME_HEIGHT, PARK } from '../game/config'
import type { GameWorld } from '../game/GameWorld'
import type { Settings } from '../game/Settings'
import { SPECIES, SPECIES_IDS, type SpeciesId } from '../game/speciesCatalog'
import { BIOMES, PLAYABLE_BIOMES, type PlayableBiomeId, type WeatherKind } from '../game/world/biomes'
import { button, el, setText } from '../ui/dom'
import type { TabId } from '../ui/tabIds'
import './trailer.css'

/**
 * (L3·50) Modo Captura para el tráiler y los GIF de la tienda. SOLO DESARROLLO: `main.ts` lo importa dentro de
 * `import.meta.env.DEV`, así que ni este archivo ni sus textos llegan a la compilación de producción.
 * La partida real no corre peligro: con `?trailer` no se carga ni se escribe ningún guardado.
 *
 * Teclas: 1–9, 0 y letras, escenas (la lista está en el panel) · H HUD · P fotograma PNG · R grabar/parar WebM a 30 FPS · T este panel.
 */
export interface TrailerHost {
  world: GameWorld
  canvas: HTMLCanvasElement
  setSettings(patch: Partial<Settings>): void
  /** Sin avisos en la franja (los números de combate se quedan). */
  setNotices(v: boolean): void
  showTablet(tab: TabId, anchor?: string): void
  closeTablet(): void
}

/** Escala de la grabación y del PNG: píxeles enteros, sin suavizar. */
const OUT_SCALE = 2
const FPS = 30
const PARK_CAST: readonly SpeciesId[] = ['brachiosaurus', 'triceratops', 'trex', 'stegosaurus', 'pteranodon', 'mosasaurus', 'plesiosaurus', 'velociraptor', 'ankylosaurus', 'spinosaurus', 'quetzalcoatlus']
/** Quien luce el morfo Ámbar Cristalino: vive solo en su recinto, así que en plano no hay ningún otro. */
const CRYSTAL: SpeciesId = 'parasaurolophus'
const CRADLE: readonly SpeciesId[] = ['triceratops', 'stegosaurus', 'ankylosaurus']
/** Tope de simulación (s) para que el equipo llegue andando a la mina, al helipuerto o a la maravilla. */
const WALK_MAX = 240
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
  private biome = 0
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
    w.park.state.level = PARK.maxParkLevel
    // Las catorce islas abiertas: aquí no se desbloquea nada jugando.
    const s = w.expedition.state
    s.riftOpen = s.permianOpen = true
    s.opened = [...PLAYABLE_BIOMES]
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
      { key: 'b', name: 'Siguiente isla (12)', run: () => this.nextBiome(1) },
      { key: 'v', name: 'Isla anterior', run: () => this.nextBiome(-1) },
      { key: 'n', name: 'Su noche y su clima', run: () => this.nightHere() },
      { key: 'i', name: 'Bio-Ingeniera con torreta', run: () => this.turret() },
      { key: 'd', name: 'Dos Jefes a la vez', run: () => this.twins() },
      { key: 'c', name: 'Ámbar Cristalino', run: () => this.crystal() },
      { key: 'g', name: 'Guardería', run: () => this.nursery() },
      { key: 'k', name: 'Cladograma completo', run: () => this.cladogram() },
      { key: 'm', name: 'Mina', run: () => this.walk((w) => w.orderMine(), (w) => w.mineVisit.on) },
      { key: 's', name: 'Cielo', run: () => this.walk((w) => w.orderSky(), (w) => w.skyVisit.on) },
      { key: 'w', name: 'Maravilla de la isla', run: () => this.walk((w) => w.orderWonder(), (w) => !w.expedition.trip.on) },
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
    window.clearInterval(this.comboTimer)
    this.host.closeTablet()
    document.documentElement.classList.remove('trailer-tablet')
    setText(this.status, s.name)
    s.run()
    this.host.world.toasts.items.length = 0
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

  private field(biome: PlayableBiomeId, phase: 'day' | 'night', weather: WeatherKind): void {
    const w = this.host.world
    w.leaveRaid()
    w.mineVisit.leave()
    w.skyVisit.leave()
    w.setMode('expedition')
    this.biome = Math.max(0, PLAYABLE_BIOMES.indexOf(biome))
    if (w.expedition.biome !== biome) w.setBiome(biome)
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

  private get here(): PlayableBiomeId {
    return PLAYABLE_BIOMES[this.biome] ?? 'fern_valley'
  }

  private nextBiome(step: 1 | -1): void {
    this.biome = (this.biome + step + PLAYABLE_BIOMES.length) % PLAYABLE_BIOMES.length
    this.field(this.here, 'day', 'clear')
    setText(this.status, BIOMES[this.here].name)
  }

  /** La misma isla, de noche y con el clima que la distingue (el último de su lista que no sea cielo limpio). */
  private nightHere(): void {
    const own = BIOMES[this.here].weathers.filter((k) => k !== 'clear')
    this.field(this.here, 'night', own[own.length - 1] ?? 'clear')
  }

  /** Lidera la Bio-Ingeniera ante el Jefe de la isla; la torreta se planta cuando ya lo tiene delante. */
  private turret(): void {
    const w = this.host.world
    w.setLeader('engineer')
    this.field(this.here, 'day', 'clear')
    w.expedition.restart(COMBAT.waves)
    this.when(() => w.expedition.event.active, () => w.expedition.squad.deployTurret(1))
  }

  /** Dúo de Caza: aparece en los niveles que marca `DUO`. */
  private twins(): void {
    const w = this.host.world
    this.field(this.here, 'day', 'clear')
    const s = w.expedition.state
    s.best[this.here] = Math.max(s.best[this.here] ?? 1, DUO.fromLevel)
    s.level[this.here] = DUO.fromLevel
    w.expedition.restart(COMBAT.waves)
  }

  private crystal(): void {
    const w = this.host.world
    if (!w.park.enclosure(CRYSTAL)) {
      w.album.state.entries[CRYSTAL].seen = true
      w.park.addDino(CRYSTAL, true, 'amber_crystal')
      w.park.markRosterDirty()
    }
    this.park('classic', 'day', 'clear')
    w.park.lookAt(CRYSTAL)
  }

  private nursery(): void {
    const w = this.host.world
    if (!w.park.state.nursery) {
      w.park.state.nursery = true
      for (const id of CRADLE) w.park.addDino(id, false, 'normal', true)
      w.park.markRosterDirty()
    }
    this.park('classic', 'day', 'clear')
    const plot = w.park.plots().find((p) => p.kind === 'nursery')
    if (plot) w.park.watch((plot.left + plot.right) / 2)
  }

  /** El árbol con las 108 especies: solo se ve la Tableta, sin el resto del HUD. */
  private cladogram(): void {
    const w = this.host.world
    for (const id of SPECIES_IDS) {
      w.album.state.entries[id].seen = true
      if (!w.park.enclosure(id)) w.park.addDino(id, false)
    }
    w.park.markRosterDirty()
    // Un latido para que el árbol cuente las especies nuevas.
    w.update(0.1, Date.now())
    document.documentElement.classList.add('trailer-tablet')
    this.host.showTablet('album', 'clade')
    const open = document.querySelector<HTMLElement>('[data-anchor="clade"] [aria-expanded="false"]')
    open?.click()
  }

  /** Manda al equipo a un sitio de la isla y adelanta el paseo hasta que llega. */
  private walk(order: (w: GameWorld) => boolean, there: (w: GameWorld) => boolean): void {
    const w = this.host.world
    this.field(this.here, 'day', 'clear')
    let t = 0
    for (; t < WALK_MAX && !order(w); t += 0.1) w.update(0.1, Date.now())
    for (; t < WALK_MAX && !there(w); t += 0.1) w.update(0.1, Date.now())
    w.events.drain()
  }

  /** Espera a que se dé una situación de la escena para lanzar algo (una sola vez). */
  private when(ready: () => boolean, run: () => void): void {
    window.clearInterval(this.comboTimer)
    this.comboTimer = window.setInterval(() => {
      if (!ready()) return
      window.clearInterval(this.comboTimer)
      run()
    }, 50)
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
