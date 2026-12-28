import { DISTRICTS, GAME_HEIGHT, GROUND_Y, PARK, PARK_MAP } from '../game/config'
import type { IncubatorSystem } from '../game/IncubatorSystem'
import { HABITAT_IDS, LAB_WIDTH, type ParkSystem } from '../game/ParkSystem'
import { DISTRICT_IDS } from '../game/park/Habitat'
import type { PieceId } from '../game/park/Pedestals'
import { pieceIndex } from './park/PedestalArt'
import type { Plot, PlotKind } from '../game/park/ParkMap'
import { FESTIVAL_IDS, type FestivalId } from '../game/park/Sanctuary'
import { STYLE_IDS, type StyleId } from '../game/progression/Livery'
import { SKELETON_IDS } from '../game/sanctuary/Lab'
import { AMPHIBIOUS, SPECIES, SPECIES_IDS, type SpeciesId } from '../game/speciesCatalog'
import type { DayPhase } from '../game/world/DayNightSystem'
import { getLocale, LOCALES, t } from '../i18n'
import { drawMotion, drawSway, type Motion } from './Motion'
import { ShoalArt } from './park/ShoalArt'
import { PlotBuilder, type PlotLayers, type PlotSpec } from './park/PlotArt'
import { BEACON_X, BEACON_Y, LAB_EGG_X, LAB_SHELF_X, PANTRY_X } from './park/LabHouse'
import { ParkSignals } from './park/PantryArt'
import { crestRev } from './Crest'
import { plotSteps } from './park/plots'
import { useStyle } from './park/styleArt'
import { cladeNumber } from './park/ViewArt'
import { DOME_LAMP_H, DOME_LAMP_W } from './SanctuaryArt'
import type { SanctuaryRenderer } from './SanctuaryRenderer'
import { hash } from './sprites/dino/Raster'
import { dinoEggColor } from './sprites/HdDinosaurs'
import { fill, ooval, orect } from './sprites/hdDraw'
import { px } from './sprites/pixelArt'
import { warningSign } from './TrailArt'

/** (L3·17–23) Estado del Santuario profundo que pinta el Parque clásico (lo rellena Renderer por frame). */
export interface ParkExtras {
  museumMask: number
  festival: FestivalId | null
  dome: boolean
  harsh: boolean
  /** (L3·31) Decoraciones compradas (bit 0 estatua, 1 arco, 2 faroles). */
  decor: number
  /** (L4·71 y 72) Tecnologías investigadas y Barco de Suministros en el muelle. */
  tech: number
  docked: boolean
  /** (L5·49) Estilo de las barandas, las farolas, los bancos y la plaza. */
  style: StyleId
}

const NO_PIECES: readonly (PieceId | null)[] = []
const EGG_X = LAB_EGG_X
const EGG_Y = GROUND_Y - 30
/** Altura del escudo de la Cúpula sobre los recintos. */
const SHIELD_H = 86
/** Tramos que se guardan ya horneados y margen (px) que se adelanta a la cámara. */
const KEEP = 26
const AHEAD = 760
const BEHIND = 260
/** Lo que un tramo asoma por fuera de sus bordes. */
const SPILL = 28
/** Tiempo de horneado por fotograma (ms) cuando a la vista le falta un tramo. */
const BUDGET = 20
/** Aparición de un tramo recién horneado (s). */
const APPEAR = 0.35
/** En «Solo Suelo», franja inferior que se conserva de la tierra y de los pasos. */
const STRIP = 14
const PHASES: readonly DayPhase[] = ['dawn', 'day', 'dusk', 'night']
/** Suma un dato a la huella de un tramo. */
const mix = (n: number, v: number): number => (Math.imul(n, 31) + v + 1) | 0
const live = (k: PlotKind): boolean => k === 'land' || k === 'aviary' || k === 'lagoon'

/** Un tramo del parque con su dibujo: el que se ve (`now`) y el que se está horneando. */
interface Cell {
  readonly kind: PlotKind
  /** Quién vive ahí o, en los pasos, a quién llevan. */
  readonly key: SpeciesId | null
  /** (L5·37) Con quién lo comparte. */
  readonly mate: SpeciesId | null
  readonly w: number
  left: number
  prev: Plot | null
  next: Plot | null
  now: PlotLayers | null
  sig: number
  ready: PlotLayers | null
  readySig: number
  job: Generator<void, void> | null
  jobSig: number
  out: PlotBuilder | null
  age: number
  seen: number
}

/**
 * Parque vivo, a lo largo: cada tramo del plano (recintos, senderos, plaza, invernadero, túnel, mirador) se
 * hornea por pasos cuando la cámara se acerca y se guarda. Por fotograma solo hay copias de imagen: el
 * follaje se mece, el agua cae y el público anima. Al cambiar de fase, el parque visible cambia todo a la vez.
 */
export class ParkRenderer {
  private cells: Cell[] = []
  private rev = -1
  private frame = 0
  private time = 0
  /** Estado del fotograma en curso. */
  private camX = 0
  private view = 0
  private still = false
  private ground = false
  private park: ParkSystem | null = null
  private phase: DayPhase = 'day'
  private ext: ParkExtras | null = null
  /** Señal de incidente horneada en dos tamaños (late alternando). */
  private readonly signs: readonly [HTMLCanvasElement, HTMLCanvasElement] = [warningSign(false), warningSign(true)]

  /** (L4·50) Faro de la incubadora y existencias de la Despensa. */
  private readonly signals = new ParkSignals()

  private readonly shoals = new ShoalArt()

  constructor(private readonly sanct: SanctuaryRenderer) {}

  /**
   * Prepara el fotograma: coloca los tramos y hornea lo que toque. `sync` lo deja todo listo en el acto (fotos).
   */
  begin(park: ParkSystem, phase: DayPhase, time: number, width: number, ext: ParkExtras, o: { still: boolean; ground: boolean; sync: boolean }): void {
    if (park.mapRev !== this.rev || this.park !== park) this.layout(park)
    this.park = park
    this.phase = phase
    this.ext = ext
    this.still = o.still
    this.ground = o.ground
    this.camX = park.camera.px
    this.view = width
    this.frame++
    const dt = Math.max(0, Math.min(0.1, time - this.time))
    this.time = time
    const t0 = performance.now()
    const budget = o.sync ? Infinity : this.missing() ? BUDGET : 0
    for (;;) {
      const c = this.pick(o.sync)
      if (!c) break
      this.step(c)
      if (performance.now() - t0 >= budget) break
    }
    this.swap(o.sync)
    for (const c of this.cells) if (this.shown(c)) {
      c.seen = this.frame
      if (c.now) c.age = o.sync ? 99 : c.age + dt
    }
  }

  // ---------------------------------------------------------------- caché

  private layout(park: ParkSystem): void {
    const plots = park.plots()
    this.rev = park.mapRev
    const old = this.cells
    this.cells = plots.map((p, i) => {
      const next = plots[i + 1] ?? null
      const key = p.id ?? (p.kind === 'trail' || p.kind === 'garden' || p.kind === 'isthmus' ? (next?.id ?? null) : null)
      const w = p.right - p.left
      const hit = old.find((c) => c.kind === p.kind && c.key === key && c.mate === p.mate && c.w === w)
      const c: Cell = hit ?? { kind: p.kind, key, mate: p.mate, w, left: 0, prev: null, next: null, now: null, sig: 0, ready: null, readySig: 0, job: null, jobSig: 0, out: null, age: 0, seen: 0 }
      c.left = p.left
      c.prev = plots[i - 1] ?? null
      c.next = next
      return c
    })
  }

  private shown(c: Cell, before = SPILL, after = SPILL): boolean {
    return c.left + c.w > this.camX - before && c.left < this.camX + this.view + after
  }

  private fence(p: Plot | null): number {
    return p?.kind === 'land' && p.id ? Math.max(this.park?.state.enclosures[p.id]?.fence ?? 1, p.mate ? this.park?.state.enclosures[p.mate]?.fence ?? 1 : 0) : 0
  }

  /** Huella de todo lo que cambia el dibujo de un tramo (nunca 0). */
  private want(c: Cell): number {
    const s = this.park?.state
    const x = this.ext
    if (!s || !x) return 1
    let n = PHASES.indexOf(this.phase) + 1 + STYLE_IDS.indexOf(x.style) * 8 + crestRev * 32
    const e = c.key ? s.enclosures[c.key] : undefined
    if (c.key && (c.kind === 'land' || c.kind === 'aviary' || c.kind === 'lagoon')) {
      const d = this.park?.districtOf(c.key) ?? null
      n = mix(n, (d ? DISTRICT_IDS.indexOf(d) + 1 : 0) + (e?.aerial ? 64 : 0) + (e?.flora ?? 0) * 128)
      n = mix(n, d && this.park?.isDistrictHead(c.key) ? LOCALES.indexOf(getLocale()) + 1 : 0)
      // (L5·37) Lo que tenga cualquiera de las dos que comparten recinto se ve.
      const o = c.mate ? s.enclosures[c.mate] : undefined
      if (o) n = mix(n, LOCALES.indexOf(getLocale()) + 8 + (o.enrich ? 16 : 0) + (o.aerial ? 32 : 0) + o.flora * 64)
    }
    switch (c.kind) {
      case 'land':
        n = mix(n, e?.fence ?? 1)
        n = mix(n, HABITAT_IDS.indexOf(e?.habitat ?? 'forest'))
        n = mix(n, (e?.enrich ? 1 : 0) + (x.dome ? 2 : 0) + (x.decor & 4))
        n = mix(n, x.festival ? FESTIVAL_IDS.indexOf(x.festival) + 1 : 0)
        break
      case 'aviary':
        n = mix(n, e?.enrich ? 1 : 0)
        break
      case 'lagoon':
        n = mix(n, (e?.fence ?? 1) >= 5 ? 3 : (e?.fence ?? 1) >= 3 ? 2 : 1)
        break
      case 'trail':
        n = mix(n, this.fence(c.prev))
        n = mix(n, this.fence(c.next))
        break
      case 'entrance':
        n = mix(n, s.level)
        n = mix(n, x.museumMask)
        n = mix(n, this.park?.minerals ?? 0)
        n = mix(n, x.museumMask !== 0 ? cladeNumber(this.park?.exhibit ?? null) : 0)
        n = mix(n, (x.decor & 2) + this.fence(c.next) * 4)
        break
      case 'plaza':
        n = mix(n, s.cafe * 8 + s.shop + (s.viewpoint ? 64 : 0))
        n = mix(n, this.park?.showcase ? SPECIES_IDS.indexOf(this.park.showcase) + 1 : 0)
        if (this.park?.honoured) for (const id of this.park.honour) n = mix(n, pieceIndex(id))
        n = mix(n, (x.decor & 1) + this.fence(c.prev) * 4 + (c.next?.kind === 'tunnel' ? 2 : 0))
        break
      case 'nursery':
      case 'genomics':
      case 'heritage':
        n = mix(n, this.fence(c.prev))
        break
      case 'rnd':
        n = mix(n, x.tech)
        n = mix(n, this.fence(c.prev))
        break
      case 'wharf':
        n = mix(n, x.docked ? 1 : 0)
        break
      case 'end':
        n = mix(n, s.level)
        n = mix(n, this.fence(c.prev))
        break
      default:
    }
    return n === 0 ? 1 : n
  }

  private missing(): boolean {
    for (const c of this.cells) if (!c.now && this.shown(c)) return true
    return false
  }

  /** Siguiente tramo por hornear: lo que falta a la vista, lo que cambió a la vista y lo que viene de camino. */
  private pick(sync: boolean): Cell | null {
    let stale: Cell | null = null
    let ahead: Cell | null = null
    for (const c of this.cells) {
      if (!this.shown(c, BEHIND, AHEAD)) {
        // (L4·95) Lo que se quedó a medias al pasar de largo se suelta: cada borrador pesa varias veces su dibujo.
        c.job = c.out = null
        continue
      }
      const want = this.want(c)
      if (c.sig === want && c.now) {
        c.job = c.out = null
        c.ready = null
        continue
      }
      if (c.ready && c.readySig === want) continue
      if (this.shown(c)) {
        if (!c.now) return c
        // Se termina el que ya esté a medias antes de empezar otro.
        if (!stale || (c.job && !stale.job)) stale = c
      } else if (!sync && (!ahead || (c.job && !ahead.job))) ahead = c
    }
    return stale ?? ahead
  }

  private step(c: Cell): void {
    const want = this.want(c)
    // Todo lo que se hornea en este paso lleva el estilo elegido.
    useStyle(this.ext?.style ?? 'timber')
    if (!c.job || c.jobSig !== want || !c.out) {
      c.out = new PlotBuilder()
      c.jobSig = want
      c.job = plotSteps(this.spec(c), c.out, PARK_MAP.end.base + ((this.park?.state.level ?? 1) >= 4 ? PARK_MAP.end.tower : 0) + ((this.park?.state.level ?? 1) >= 5 ? PARK_MAP.end.heliport : 0))
    }
    if (!c.job.next().done) return
    c.ready = c.out.done()
    c.readySig = c.jobSig
    c.job = c.out = null
  }

  /** Estrena lo terminado: a la vista, todo a la vez cuando no queda nada a medias. */
  private swap(sync: boolean): void {
    let waiting = false
    for (const c of this.cells) if (c.now && this.shown(c) && c.sig !== this.want(c) && c.readySig !== this.want(c)) waiting = true
    let kept = 0
    for (const c of this.cells) {
      if (c.ready && (sync || !c.now || !waiting || !this.shown(c))) {
        if (!c.now) c.age = 0
        c.now = c.ready
        c.sig = c.readySig
        c.ready = null
        c.seen = this.frame
      }
      if (c.now) kept++
    }
    while (kept > KEEP) {
      let oldest: Cell | null = null
      for (const c of this.cells) if (c.now && !this.shown(c, BEHIND, AHEAD) && (!oldest || c.seen < oldest.seen)) oldest = c
      if (!oldest) return
      oldest.now = null
      oldest.sig = 0
      kept--
    }
  }

  private spec(c: Cell): PlotSpec {
    const s = this.park?.state
    const x = this.ext
    const e = c.key ? s?.enclosures[c.key] : undefined
    const m = c.mate ? s?.enclosures[c.mate] : undefined
    const base = c.key ? SPECIES_IDS.indexOf(c.key) : c.kind.length
    const lit = this.phase === 'night' || this.phase === 'dusk'
    const district = c.key && c.kind !== 'trail' && c.kind !== 'garden' && c.kind !== 'isthmus' ? (this.park?.districtOf(c.key) ?? null) : null
    return {
      kind: c.kind, id: c.key, diet: c.key ? SPECIES[c.key].diet : null, w: c.w, phase: this.phase, lit, level: s?.level ?? 1,
      seed: live(c.kind) ? base + 3 : base * 2 + 1,
      habitat: e?.habitat ?? 'forest', fence: e?.fence ?? 1, amphibious: c.key !== null && AMPHIBIOUS.has(c.key), enrich: (e?.enrich ?? false) || (m?.enrich ?? false),
      fenceL: this.fence(c.prev), fenceR: this.fence(c.next), prev: c.prev?.kind ?? null, next: c.next?.kind ?? null,
      cafe: s?.cafe ?? 0, shop: s?.shop ?? 0, museum: SKELETON_IDS.filter((_, i) => ((x?.museumMask ?? 0) & (1 << i)) !== 0),
      minerals: this.park?.minerals ?? 0, aerial: (e?.aerial ?? false) || (m?.aerial ?? false), flora: Math.max(e?.flora ?? 0, m?.flora ?? 0), honour: this.park?.honoured ? this.park.honour : NO_PIECES,
      festival: x?.festival ?? null, decor: x?.decor ?? 0, dome: x?.dome ?? false,
      tech: x?.tech ?? 0, docked: x?.docked ?? false,
      district, districtName: district && c.key && this.park?.isDistrictHead(c.key) ? t(`district.${district}`) : null,
      mate: c.mate, meadowName: c.mate ? t('park.meadow') : null,
      viewpoint: s?.viewpoint ?? false, exhibit: this.park?.exhibit ?? null, showcase: this.park?.showcase ?? null,
    }
  }

  // ---------------------------------------------------------------- dibujo (en px del parque)

  /** Láminas de un plano: 0 detrás del público, 1 entre el público y los animales, 2 delante de todo. */
  layer(ctx: CanvasRenderingContext2D, z: 0 | 1 | 2): void {
    if (this.ground && z === 0) return
    // Los tramos de paso van después: tapan la junta con sus vecinos.
    this.pass(ctx, z, true)
    this.pass(ctx, z, false)
  }

  private pass(ctx: CanvasRenderingContext2D, z: 0 | 1 | 2, alive: boolean): void {
    for (const c of this.cells) {
      if (live(c.kind) !== alive || !c.now || !this.shown(c)) continue
      const { layers, life, crowd } = c.now
      const a = Math.min(1, c.age / APPEAR)
      const strip = this.ground && c.kind !== 'lagoon' && c.kind !== 'aviary'
      if (strip) {
        ctx.save()
        ctx.beginPath()
        ctx.rect(c.left, GAME_HEIGHT - STRIP, c.w, STRIP)
        ctx.clip()
      }
      for (const l of layers) {
        if (l.z !== z) continue
        ctx.globalAlpha = a
        if (this.still) ctx.drawImage(l.img, c.left + l.x, 0)
        else drawSway(ctx, l, c.left, this.time)
      }
      ctx.globalAlpha = 1
      if (z === 0 && crowd && a >= 1) this.crowd(ctx, c, crowd)
      if (a >= 1) for (const m of life) if (m.z === z) this.motion(ctx, m, c.left)
      if (z === 1 && this.park && this.park.showLeft > 0 && this.park.showPlot?.id === c.key && c.kind === 'lagoon') for (const m of c.now.show) this.motion(ctx, m, c.left)
      // (L5·38) Bancos de peces que se abren al paso de los nadadores.
      if (z !== 0 && c.kind === 'lagoon' && c.key && this.park && !this.still) {
        ctx.globalAlpha = a
        this.shoals.draw(ctx, c.key, c.left, c.w, z, this.phase, this.time, this.park.walkers)
      }
      ctx.globalAlpha = 1
      if (strip) ctx.restore()
    }
  }

  private motion(ctx: CanvasRenderingContext2D, m: Motion, left: number): void {
    // En bajo consumo solo quedan las luces, sin parpadeo.
    if (!this.still) drawMotion(ctx, m, left, this.time)
    else if (m.k === 'glow') drawMotion(ctx, m, left, 0)
  }

  /** Público de las gradas: la ola que nace donde cayó el salto y, en la función, bailando por filas. */
  private crowd(ctx: CanvasRenderingContext2D, c: Cell, art: readonly [HTMLCanvasElement, HTMLCanvasElement]): void {
    const p = this.park
    if (!p) return
    const show = p.showLeft > 0 && p.showPlot?.id === c.key
    const near = p.cheer > 0 && p.cheerX >= c.left && p.cheerX <= c.left + c.w
    if (this.still || (!show && !near)) {
      ctx.drawImage(art[0], c.left, 0)
      return
    }
    const t = DISTRICTS.cheer - p.cheer
    let from = 0
    let was = false
    for (let x = 0; from < c.w; x += 12) {
      const d = Math.abs(c.left + x - p.cheerX) / 200
      const up = x < c.w && ((near && t > d && t < d + 1.3) || (show && Math.sin(this.time * 6 - x * 0.045) > 0.35))
      if (x === 0) was = up
      if (up === was && x < c.w) continue
      const w = Math.min(c.w, x) - from
      if (w > 0) ctx.drawImage(art[was ? 1 : 0], from, 0, w, GAME_HEIGHT, c.left + from, 0, w, GAME_HEIGHT)
      from = x
      was = up
    }
  }

  /** (L3·18) Con mal tiempo, la Cúpula se enciende sobre cada recinto terrestre: escudo cálido y farol. */
  drawDome(ctx: CanvasRenderingContext2D): void {
    if (!this.ext?.dome || !this.ext.harsh || this.ground) return
    for (const c of this.cells) {
      if (c.kind !== 'land' || !this.shown(c)) continue
      this.sanct.lampGlow(ctx, c.left + 8 + DOME_LAMP_W / 2, GROUND_Y + 6 - DOME_LAMP_H, this.time)
      ctx.globalAlpha = 0.6 + 0.15 * Math.sin(this.time * 1.4)
      ctx.drawImage(this.sanct.shield(c.w, SHIELD_H), c.left, GROUND_Y + 2 - SHIELD_H)
      ctx.globalAlpha = 1
    }
  }

  /** Salpicaduras de los saltos: corona de agua que se abre y gotas que caen en arco. */
  drawSplashes(ctx: CanvasRenderingContext2D): void {
    const p = this.park
    if (!p) return
    const S = DISTRICTS.surface
    for (const s of p.splashes) {
      if (s.t >= DISTRICTS.splashSeconds) continue
      const k = s.t / DISTRICTS.splashSeconds
      const n = Math.round(10 + s.size * 22)
      for (let i = 0; i < n; i++) {
        const side = (i / (n - 1)) * 2 - 1
        const vx = side * (26 + 34 * s.size) * (0.6 + hash(i, 3) * 0.7)
        const vy = (58 + 62 * s.size) * (1 - Math.abs(side) * 0.45) * (0.6 + hash(i, 5) * 0.5)
        const y = S - vy * s.t + 118 * s.t * s.t
        if (y > S + 1) continue
        const q = hash(i, 7) > 0.45 ? 2 : 1
        ctx.globalAlpha = Math.min(1, 1.5 - k * 1.3)
        ctx.fillStyle = i % 3 === 0 ? '#bfeefc' : '#f6feff'
        ctx.fillRect(Math.round(s.x + vx * s.t), Math.round(y), q, q + (k < 0.4 ? 1 : 0))
      }
      // Cortina del impacto y anillo de espuma que se aleja.
      ctx.fillStyle = '#f6feff'
      const r = Math.round((8 + 26 * s.size) * (0.35 + k))
      ctx.globalAlpha = 0.75 * (1 - k)
      if (k < 0.45) {
        const h = Math.round((9 + 15 * s.size) * Math.sin((k / 0.45) * Math.PI))
        for (let i = -3; i <= 3; i++) ctx.fillRect(Math.round(s.x + i * (2 + s.size * 2)), S - Math.round(h * (1 - Math.abs(i) * 0.2)), 2, Math.max(0, Math.round(h * (1 - Math.abs(i) * 0.2))))
      }
      ctx.fillRect(Math.round(s.x) - r, S - 1, r * 2, 1)
      ctx.fillRect(Math.round(s.x) - Math.round(r * 0.7), S, Math.round(r * 1.4), 1)
    }
    ctx.globalAlpha = 1
  }

  /** Huevo latiendo y barra de incubación, en el mostrador del Laboratorio. */
  drawIncubator(ctx: CanvasRenderingContext2D, inc: IncubatorSystem, resonance = false): void {
    if (this.camX > LAB_WIDTH || this.ground) return
    const egg = inc.current
    const t = this.still ? 0 : this.time
    this.signals.drawBeacon(ctx, BEACON_X, BEACON_Y, egg !== null, inc.currentRatio, inc.focusing && !this.still, this.phase, t)
    if (resonance) this.signals.drawResonance(ctx, EGG_X, EGG_Y, BEACON_X, BEACON_Y, this.phase, t)
    if (this.park) this.signals.drawPantry(ctx, this.park.state.supplies, this.park.supplyCap, PANTRY_X, this.phase, t)
    // Cristal de la incubadora (siempre) y huevo latiendo dentro.
    if (egg) {
      const rate = inc.focusing ? 6 : 1.5
      const pulse = Math.sin(this.time * rate) * (inc.focusing ? 1 : 0.5)
      const rx = 6 + (pulse > 0.5 ? 1 : 0)
      const ry = 8 + (pulse > 0 ? 1 : 0)
      if (inc.focusing) {
        ctx.fillStyle = 'rgba(251, 191, 36, 0.28)'
        ctx.fillRect(EGG_X - 12, EGG_Y - 14, 24, 24)
      }
      ooval(ctx, EGG_X, EGG_Y, rx, ry, egg.crystal ? '#f7b733' : egg.rare ? '#c084fc' : dinoEggColor(egg.species))
      if (egg.crystal) crystalShell(ctx, EGG_X, EGG_Y, t)
      px(ctx, EGG_X - 2, EGG_Y - 4, '#ffffff')
      if (egg.amber) px(ctx, EGG_X + 2, EGG_Y + 2, '#f59e0b')
      const ratio = Math.min(1, egg.progress / inc.eggTime(egg.species))
      orect(ctx, EGG_X - 20, GROUND_Y - 12, 40, 3, '#1a2421')
      fill(ctx, EGG_X - 20, GROUND_Y - 12, Math.round(40 * ratio), 3, inc.focusing ? '#f59e0b' : '#b45309')
      // Huevos en espera en la balda.
      const waiting = Math.min(5, inc.state.queue.length - 1)
      for (let i = 0; i < waiting; i++) ooval(ctx, LAB_SHELF_X + i * 9, GROUND_Y - 47, 3, 4, '#efe3c8')
    }
    // Cúpula de cristal encima.
    ctx.fillStyle = 'rgba(186, 230, 253, 0.25)'
    ctx.fillRect(EGG_X - 11, EGG_Y - 13, 22, 22)
    ctx.fillStyle = 'rgba(255, 255, 255, 0.5)'
    ctx.fillRect(EGG_X - 9, EGG_Y - 11, 1, 10)
  }

  /** Alerta de incidente (encima de todo): triángulo que late y anillo del Veterinario. */
  drawIncident(ctx: CanvasRenderingContext2D, x: number, time: number, elapsed: number): void {
    const cy = GROUND_Y - 74
    const sign = this.signs[Math.sin(time * 8) > 0 ? 1 : 0]
    ctx.drawImage(sign, x - (sign.width >> 1), cy - 15)
    const ratio = Math.min(1, elapsed / (this.park?.autoSeconds ?? PARK.incidentAutoSeconds))
    orect(ctx, x - 16, cy + 14, 32, 3, '#1a2421')
    fill(ctx, x - 16, cy + 14, Math.round(32 * ratio), 3, '#5eead4')
  }

  /** Fundido del viaje largo de la cámara (en px de la pantalla). */
  drawFade(ctx: CanvasRenderingContext2D, park: ParkSystem): void {
    if (park.camera.fade <= 0) return
    ctx.globalAlpha = Math.min(1, park.camera.fade * 1.4)
    ctx.fillStyle = FADE[this.phase]
    ctx.fillRect(0, 24, this.view, GAME_HEIGHT - 24)
    ctx.globalAlpha = 1
  }
}

const FADE: Readonly<Record<DayPhase, string>> = { dawn: '#f3c9b4', day: '#bfe3f2', dusk: '#5a3a5e', night: '#0e1a38' }

/** (L4·51) Huevo del Ámbar Cristalino: cáscara traslúcida con vetas de luz y un destello que la recorre. */
function crystalShell(ctx: CanvasRenderingContext2D, x: number, y: number, time: number): void {
  ctx.fillStyle = '#ffe39a'
  ctx.fillRect(x - 3, y - 4, 4, 5)
  ctx.fillRect(x - 1, y + 2, 5, 3)
  ctx.fillStyle = '#fffbe6'
  // Vetas en zigzag, de arriba abajo.
  ctx.fillRect(x + 1, y - 7, 1, 3)
  ctx.fillRect(x + 2, y - 4, 1, 2)
  ctx.fillRect(x, y - 2, 2, 1)
  ctx.fillRect(x - 1, y - 1, 1, 3)
  ctx.fillRect(x - 3, y + 2, 2, 1)
  ctx.fillRect(x + 2, y, 2, 1)
  ctx.fillRect(x + 4, y + 1, 1, 3)
  const f = (time * 0.35) % 1
  if (f < 0.5) {
    const k = Math.sin((f / 0.5) * Math.PI)
    const sx = Math.round(x - 5 + f * 20)
    const sy = Math.round(y - 6 + f * 16)
    const r = k > 0.6 ? 2 : 1
    ctx.globalAlpha = k
    ctx.fillStyle = '#ffffff'
    ctx.fillRect(sx - r, sy, r * 2 + 1, 1)
    ctx.fillRect(sx, sy - r, 1, r * 2 + 1)
    ctx.globalAlpha = 1
  }
}
