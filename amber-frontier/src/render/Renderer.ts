import { t, type TranslationKey } from '../i18n'
import { COMBAT, DESTINATION, type DISTRICTS, FEEL, GROWTH, FLOATING_TEXT, GAME_HEIGHT, GROUND_Y, PETS, TURRET, WINGBEAT } from '../game/config'
import type { PetId } from '../game/crew/FieldCrew'
import type { GameEvent, Toast } from '../game/events/FxEvents'
import { DEST_NAME, FLYER_ALTITUDE, SWIM_ALTITUDE, type GameWorld } from '../game/GameWorld'
import { DestinationArt } from './destinations'
import { telegraphs, type TrailEvent } from '../game/ExpeditionSystem'
import { duoPartner, type WaveEventKind } from '../game/combat/WaveEvents'
import type { EnemyAffix } from '../game/combat/Combat'
import { ParkSystem, type BubbleId, type GrowthStage } from '../game/ParkSystem'
import { SPECIALIST_COLOR, SPECIALIST_IDS, type SpecialistId } from '../game/SpecialistSystem'
import { SPECIES, vocalFamily, type SpeciesId } from '../game/speciesCatalog'
import { BackgroundRenderer } from './backgrounds/BackgroundRenderer'
import { FieldArt } from './FieldArt'
import { FieldVehicles, JEEP_REAR_WHEEL } from './FieldVehicles'
import { GroundTraces } from './GroundTraces'
import { toonPass } from './backgrounds/toonPass'
import { ParkRenderer, type ParkExtras } from './ParkRenderer'
import { SanctuaryRenderer } from './SanctuaryRenderer'
import { renderPostcard } from './Postcard'
import { dinoSheets } from './sprites/HdDinosaurs'
import { variantSheet } from './sprites/DinoVariants'
import { fill, ooval, orect, ostroke, oval } from './sprites/hdDraw'
import { createCanvas, ctx2d, px, whiteSilhouette } from './sprites/pixelArt'
import { iconCanvas } from './IconArt'
import { clipPool, wadeRipples } from './PoolArt'
import { drawPuddle } from './PuddleArt'
import { ProjectilePool } from './ProjectilePool'
import { SafariRenderer } from './SafariRenderer'
import { OUTLINE, type BakedSheet } from './sprites/sheet'
import { calfLeft, feverLeft, TacticalArt } from './TacticalArt'
import { SpecialistPaperDollCache } from './sprites/SpecialistPaperDollCache'
import { bakeBiomeGear, GEAR_SIZE, gearOf, type GearBiome } from './sprites/BiomeGearArt'
import { NightLifeRenderer } from './NightLifeRenderer'
import { TerrainRenderer } from './TerrainRenderer'
import { BiomeLifeRenderer } from './BiomeLifeRenderer'
import { WeatherRenderer } from './WeatherRenderer'

/** Píxel del sprite refinado (64x64) donde apoyan los pies. */
const SPEC_FOOT = 61

/** (L3·42) Fotograma congelado y su sujeto (centro en px de la franja). */
export interface CleanFrame {
  canvas: HTMLCanvasElement
  species: SpeciesId
  x: number
  y: number
}
/** (F5·43) Claves de diálogo precalculadas (sin componer cadenas por frame). */
/** (L4·13) Diálogos a dúo de la Bio-Ingeniera con el Guardabosques y la Paleontóloga. */
const DUO_KEYS: Readonly<Record<'mesh' | 'laser', readonly TranslationKey[]>> = {
  mesh: ['banter.mesh.1', 'banter.mesh.2', 'banter.mesh.3'],
  laser: ['banter.laser.1', 'banter.laser.2', 'banter.laser.3'],
}
const BANTER_KEYS: Readonly<Record<SpecialistId, readonly TranslationKey[]>> = (() => {
  const out = {} as Record<SpecialistId, TranslationKey[]>
  for (const id of SPECIALIST_IDS) {
    out[id] = []
    for (let n = 1; n <= 6; n++) out[id].push(`banter.${id}.${n}` as TranslationKey)
  }
  return out
})()
const FONT = 'bold 10px "Courier New", monospace'
const SMALL_FONT = '9px "Courier New", monospace'
const TOAST_W = 232
/** (L4) Duración del cartel de oleada y del destello del Domo (s), y margen del Domo a cada lado (px). */
const WAVE_BANNER = 2.8
const DOME_FLASH = 0.45
const DOME_PAD = 40
/** Renglones de texto de un aviso y su alto (px). */
const TOAST_LINES = 3
const TOAST_LINE_H = 9
/** Centro de la cabeza del especialista, en píxeles desde el borde superior de su celda (64x64). */
const HELMET_HEAD_Y = 20
/** Haz suave de linterna de cada miembro (L2·8). */
const BEAM = 'rgba(254,249,195,0.07)'
const SEASON_LOOK: Readonly<Record<GameWorld['season'], { veil: string; a: string; b: string }>> = {
  spring: { veil: 'rgba(244,114,182,0.035)', a: '#fbcfe8', b: '#f9a8d4' },
  summer: { veil: 'rgba(250,204,21,0.03)', a: '#ecfccb', b: '#d9f99d' },
  autumn: { veil: 'rgba(234,88,12,0.06)', a: '#f59e0b', b: '#c2410c' },
  winter: { veil: 'rgba(226,232,240,0.07)', a: '#ffffff', b: '#e2e8f0' },
}
const ABYSS_SHADE = 'rgba(2,6,23,0.38)'
const ABYSS_CYAN_HALO = 'rgba(34,211,238,0.30)'
const ABYSS_PINK_HALO = 'rgba(232,121,249,0.28)'
const BUBBLE = 'rgba(224, 242, 254, 0.85)'
/** Altura máxima de un dinosaurio en la franja (Estilo M). */
const MAX_DINO_H = 98
/** (L3·ajuste) Etiqueta del afijo sobre un Élite que espera en la cola. */
const AFFIX_LABEL: Readonly<Record<EnemyAffix, TranslationKey | null>> = {
  none: null,
  armored: 'combat.affix.armored',
  frenzy: 'combat.affix.frenzy',
  regen: 'combat.affix.regen',
  current: 'combat.affix.current',
  pack_call: 'combat.affix.pack_call',
  chameleon: 'combat.affix.chameleon',
  heavy: 'combat.affix.heavy',
  spores: 'combat.affix.spores',
}
const AFFIX_FONT = 'bold 8px "Courier New", monospace'
const DEST_FONT = 'bold 9px "Courier New", monospace'

/**
 * Dibuja el estado del juego. SOLO lee el mundo (nunca lo muta) y no asigna memoria por frame:
 * hojas horneadas al arrancar o vía caché, posiciones calculadas y textos ya creados por la lógica.
 * La sacudida se aplica con ctx.translate() sobre el mundo (los avisos no tiemblan).
 */
/** (L2·39) Color del aura de Concentración de Campo. */
const FLOW_AURA = '#f59e0b'

/** Fotograma de vuelo: unos aletazos y un planeo con las alas horizontales, más largo cuanto mayor es el animal. */
function wingFrame(phase: number, size: keyof typeof DISTRICTS.shown): number {
  const { fps, beats, glide } = WINGBEAT[size]
  const flap = (beats * WINGBEAT.frames) / fps
  const t = phase % (flap + glide)
  return t < flap ? WINGBEAT.level + Math.floor(t * fps) : WINGBEAT.level
}

export class Renderer {
  private readonly bg = new BackgroundRenderer()
  private readonly weather = new WeatherRenderer()
  private readonly night = new NightLifeRenderer()
  /** (L4·29) Vida ambiental y fenómenos nocturnos de las islas exteriores. */
  private readonly life = new BiomeLifeRenderer()
  private readonly terrain = new TerrainRenderer()
  /** (L3·17–21) Santuario profundo: Museo, tren, puestos, Cúpula. */
  private readonly sanct = new SanctuaryRenderer()
  private readonly park = new ParkRenderer(this.sanct)
  private readonly parkHow = { still: false, ground: false, sync: false }
  private readonly parkExt: ParkExtras = { museumMask: 0, festival: null, dome: false, harsh: false, decor: 0 }
  private readonly dolls = new SpecialistPaperDollCache()
  private readonly field = new FieldArt()
  private readonly vehicles = new FieldVehicles()
  private readonly destArt = new DestinationArt()
  /** Borde derecho del HUD en px de la franja (lo mide main.ts). */
  hudRight = 0
  /** La barra de recorrido del Parque ocupa la esquina: los avisos bajan una fila. */
  navOpen = false
  /** Renglones ya cortados de cada aviso. */
  private readonly toastCache = new WeakMap<Toast, readonly string[]>()
  private eyeLabel = ''
  private eyeWidth = 0
  /** Ancho medido de cada rótulo del destino (se mide una vez por texto: sin asignar por frame). */
  private readonly destLabelW = new Map<string, number>()
  private readonly shots = new ProjectilePool()
  private readonly safari = new SafariRenderer()
  /** (19) Burbujas de estado 12x12 horneadas una vez. */
  private readonly bubbles: Readonly<Record<Exclude<BubbleId, 'none'>, HTMLCanvasElement>> = bakeBubbles()
  /** (L2·16) Insignia dorada del Favorito (horneada una vez). */
  private readonly favBadge: HTMLCanvasElement = favBadge()
  /** (L2·21) Destello suave 16x16 de la ventana curiosa (Calma Perfecta). */
  private readonly curiousGlint: HTMLCanvasElement = curiousGlint()
  /** Siluetas blancas para el destello de impacto (horneadas la primera vez que se necesitan). */
  private readonly flashes = new Map<HTMLCanvasElement, HTMLCanvasElement>()
  /** Centro vertical del enemigo actual (para apuntar los proyectiles). */
  private enemyY = GROUND_Y - 30
  private readonly icons: { track: HTMLCanvasElement; nest: HTMLCanvasElement; fossil: HTMLCanvasElement; amber: HTMLCanvasElement; bubbles: HTMLCanvasElement; ammonite: HTMLCanvasElement }
  /** Casco de buceo de los especialistas en la Laguna de Coral (horneado una vez). */
  private readonly helmet: HTMLCanvasElement
  /** (L2·1–3) Linterna + mascarilla, parka o visor térmico según el bioma (horneados una vez). */
  private readonly gear: Readonly<Record<GearBiome, HTMLCanvasElement>> = bakeBiomeGear()
  /** Temporizador visual de celebración del equipo (estado de presentación, no de juego). */
  private cheer = 0
  private bossBanner = 0
  /** Título y nombre del cartel del Jefe (o del Dúo), compuestos una vez al aparecer. */
  private bossTitle = ''
  private bossName = ''
  /** (L4·4/7) Cartel del evento de oleada o de la Fiebre de Ámbar. */
  private waveBanner = 0
  private waveKind: WaveEventKind | 'fever' = 'guard'
  private waveW = 0
  /** (L4·8) Destello azul del Domo de Emergencia. */
  private domeFlash = 0
  private readonly tactical = new TacticalArt()
  private bossSeen = false
  private lastTime = 0
  /** Depuración: dibuja las cajas de clic. */
  debugHitboxes = false
  /** (F6·49) Game feel: flash del obturador, ping de sonar y cáscaras al eclosionar (temporizadores). */
  private shutter = 0
  private sonar = 0
  private crack = 0
  private crackRare = false

  /** (L3·45) Huellas y ondas: pools fijos. */
  private readonly traces = new GroundTraces()
  private footW: GameWorld | null = null
  private readonly footX = (i: number): number => this.footW?.specialistX(i) ?? 0
  /** (L3·42/50) Fotograma limpio: sin avisos, cifras flotantes, barras ni sacudida. */
  private clean = false
  /** (L3·50) Avisos en la franja (el Modo Captura los apaga). */
  notices = true

  constructor() {
    this.icons = { track: trackIcon(), nest: nestIcon(), fossil: fossilIcon(false), amber: fossilIcon(true), bubbles: bubbleTrailIcon(), ammonite: ammoniteIcon() }
    this.helmet = divingHelmet()
  }

  /** Eventos de presentación (los vacía main.ts cada frame). */
  onEvent(e: GameEvent): void {
    if (e.type === 'rescue' || e.type === 'complete' || e.type === 'hatch') this.cheer = 1.6
    if (e.type === 'waveEvent' || e.type === 'fever') {
      this.waveBanner = WAVE_BANNER
      this.waveKind = e.type === 'fever' ? 'fever' : e.kind
      this.waveW = 0
    } else if (e.type === 'dome') this.domeFlash = DOME_FLASH
    if (e.type === 'photo') this.shutter = FEEL.shutterSeconds
    else if (e.type === 'sonar') this.sonar = FEEL.sonarSeconds
    else if (e.type === 'hatch') {
      this.crack = 1
      this.crackRare = e.rare
    }
  }

  draw(ctx: CanvasRenderingContext2D, w: GameWorld): void {
    const width = ctx.canvas.width
    const dt = Math.max(0, Math.min(0.1, w.time - this.lastTime))
    this.lastTime = w.time
    if (this.cheer > 0) this.cheer -= dt
    if (this.bossBanner > 0) this.bossBanner = Math.max(0, this.bossBanner - dt)
    if (this.waveBanner > 0) this.waveBanner = Math.max(0, this.waveBanner - dt)
    if (this.domeFlash > 0) this.domeFlash = Math.max(0, this.domeFlash - dt)
    if (this.shutter > 0) this.shutter = Math.max(0, this.shutter - dt)
    if (this.sonar > 0) this.sonar = Math.max(0, this.sonar - dt)
    if (this.crack > 0) this.crack = Math.max(0, this.crack - dt * 1.4)
    const s = w.settings
    // (F6·45) Modo Foco: solo suelo y personajes (sin cielo, clima, ambiente ni diálogos).
    const focus = s.viewMode === 'focus'
    const scenery0 = focus ? 'ground' : s.sceneryMode
    const weatherOn = s.weatherEnabled && !focus
    ctx.setTransform(1, 0, 0, 1, 0, 0)
    ctx.clearRect(0, 0, width, GAME_HEIGHT)
    if (s.screenShake && !this.clean) ctx.translate(w.shake.offsetX, w.shake.offsetY + this.footstep(w))
    const phase = w.dayNight.phase
    const scenery = s.sceneryOpacity
    if (w.mode === 'expedition') {
      this.bg.draw(ctx, w.expedition.biome, phase, w.expedition.distance, width, scenery0, scenery, 1, w.time, w.lowPower)
      if (!focus) this.night.drawBack(ctx, w.expedition.biome, phase, w.time, w.expedition.distance, width)
      if (!focus && scenery0 === 'full') this.life.drawBack(ctx, w.expedition.biome, phase, w.time, w.expedition.distance, width)
      if (w.abyss) drawAbyss(ctx, w.time, width)
      this.terrain.draw(ctx, w.terrain.spots, w.expedition.biome, w.time, phase)
      this.drawTraces(ctx, w, width)
      this.drawDestination(ctx, w)
      if (weatherOn) this.weather.draw(ctx, w.weather.kind, w.time, width, scenery, phase)
      this.drawExpedition(ctx, w)
      if (w.expedition.biome === 'mirror_salt' && !focus && !w.lowPower) this.life.drawMirror(ctx, width, scenery)
      this.bg.drawNear(ctx, w.expedition.biome, phase, w.expedition.distance, width, scenery0, scenery, w.time, w.lowPower)
      this.drawDestinationLabel(ctx, w)
      // Barras, afinidades y carteles por delante de la hierba cercana, para que se lean siempre.
      if (w.expedition.hasEvent && w.expedition.event.kind === 'encounter') {
        this.drawFootBars(ctx, w)
        this.drawCombatHud(ctx, w)
      }
      if (!focus) this.night.drawFront(ctx, w.expedition.biome, phase, w.time, width, w.specialistX(0), GROUND_Y - SPEC_FOOT + HELMET_HEAD_Y - 4)
      if (this.sonar > 0) this.drawSonar(ctx, w.specialistX(0) + 26, GROUND_Y - 70)
    } else if (s.parkView === 'safari') {
      this.safari.draw(ctx, w, this.dolls, phase, this.bubbles.heart, this.helmet, this.sanct)
      if (weatherOn) this.weather.draw(ctx, w.weather.kind, w.time, width, scenery)
      const inc = w.park.incident
      if (inc) this.park.drawIncident(ctx, inc.x, w.time, inc.time)
    } else {
      const cam = w.park.camera.px
      this.bg.draw(ctx, 'park', phase, cam, width, scenery0, scenery, w.park.state.level, w.time, w.lowPower)
      this.sanct.drawTrain(ctx, w, phase)
      const ext = this.parkExt
      ext.museumMask = w.museumMask
      ext.festival = w.festival
      ext.dome = w.park.state.dome
      ext.harsh = w.harshWeather
      ext.decor = w.endgame.shop.decor
      const how = this.parkHow
      how.still = w.lowPower
      how.ground = scenery0 !== 'full'
      how.sync = this.clean
      this.park.begin(w.park, phase, w.time, width, ext, how)
      // El parque es más ancho que la pantalla: todo lo suyo se dibuja en sus propios px.
      ctx.translate(-cam, 0)
      this.park.layer(ctx, 0)
      if (!how.ground) {
        if (w.park.speciesCount > 0) this.field.drawStrollers(ctx, w.park, w.lowPower ? 0 : w.time)
        this.field.drawVisitors(ctx, w.park)
      }
      this.park.layer(ctx, 1)
      this.park.drawDome(ctx)
      this.park.drawIncubator(ctx, w.incubator)
      if (weatherOn) {
        ctx.translate(cam, 0)
        this.weather.draw(ctx, w.weather.kind, w.time, width, scenery)
        ctx.translate(-cam, 0)
      }
      this.drawPark(ctx, w)
      this.park.drawSplashes(ctx)
      this.park.layer(ctx, 2)
      this.drawParkMarks(ctx, w)
      ctx.translate(cam, 0)
      this.park.drawFade(ctx, w.park)
    }
    if (w.mode === 'park' && s.seasonalPark && !focus) drawSeason(ctx, w.season, w.time, width)
    if (this.crack > 0 && w.mode === 'park') this.drawEggCrack(ctx, w.parkX(76), GROUND_Y - 24)
    // Bajo el agua de la laguna del Safari no vuelan mariposas.
    const sunk = w.mode === 'park' && s.parkView === 'safari' && w.safari.env === 'aquatic' && w.safari.phase !== 'drive'
    if (!focus && !w.lowPower && !sunk) this.drawAmbient(ctx, w)
    this.drawParticles(ctx, w)
    if (!this.clean) this.drawFloats(ctx, w)
    ctx.setTransform(1, 0, 0, 1, 0, 0)
    if (this.clean) return
    // Flash del obturador: toda la franja, sin sacudida.
    if (this.shutter > 0) {
      ctx.globalAlpha = FEEL.shutterAlpha * (this.shutter / FEEL.shutterSeconds)
      ctx.fillStyle = '#fffbeb'
      ctx.fillRect(0, 0, width, GAME_HEIGHT)
      ctx.globalAlpha = 1
    }
    // (L2·39) Concentración de Campo: aura ámbar de 2 px en los bordes de la franja, con un pulso lento.
    if (w.flowActive) {
      ctx.globalAlpha = 0.55 + 0.2 * Math.sin(w.time * 1.6)
      ctx.fillStyle = FLOW_AURA
      ctx.fillRect(0, 0, width, 2)
      ctx.fillRect(0, GAME_HEIGHT - 2, width, 2)
      ctx.globalAlpha = 0.18 + 0.1 * Math.sin(w.time * 1.6)
      ctx.fillRect(0, 2, width, 1)
      ctx.fillRect(0, GAME_HEIGHT - 3, width, 1)
      ctx.globalAlpha = 1
    }
    if (this.notices) this.drawToasts(ctx, w, width)
    if (w.eyeBreak.active) this.drawEyeBreak(ctx, w, width)
  }

  /** (L3·34) Aviso discreto de la pausa visual: ojo, una frase y una barra fina que se llena sola. */
  private drawEyeBreak(ctx: CanvasRenderingContext2D, w: GameWorld, width: number): void {
    const label = t('eye.notice')
    ctx.font = SMALL_FONT
    if (label !== this.eyeLabel) {
      this.eyeLabel = label
      this.eyeWidth = Math.ceil(ctx.measureText(label).width)
    }
    const pw = this.eyeWidth + 28
    const x = Math.round((width - pw) / 2)
    const y = 28
    ctx.globalAlpha = 0.82
    ctx.fillStyle = OUTLINE
    ctx.fillRect(x - 1, y - 1, pw + 2, 20)
    ctx.fillStyle = '#1a2421'
    ctx.fillRect(x, y, pw, 18)
    ctx.globalAlpha = 1
    ctx.drawImage(iconCanvas('eye'), x + 3, y)
    ctx.fillStyle = '#e7e5e4'
    ctx.fillText(label, x + 23, y + 11)
    ctx.fillStyle = '#7dd3fc'
    ctx.fillRect(x, y + 16, Math.round(pw * w.eyeBreak.progress), 2)
  }

  /** (L3·45) Rastro en la Meseta (nieve), la Laguna y las Dunas (arena); los charcos ondulan en cualquier bioma. */
  private drawTraces(ctx: CanvasRenderingContext2D, w: GameWorld, width: number): void {
    if (w.lowPower) return
    const exp = w.expedition
    const biome = exp.biome
    const ground = biome === 'frost_plateau' ? 'snow' : (biome === 'coral_lagoon' && !w.abyss) || biome === 'ochre_dunes' ? 'sand' : 'none'
    const n = w.formation().length
    this.footW = w
    const wheel = biome !== 'coral_lagoon' ? w.vehicleX - JEEP_REAR_WHEEL : NaN
    this.traces.step(exp.distance, w.time, ground, n, this.footX, wheel, w.terrain.spots)
    this.traces.draw(ctx, exp.distance, w.time, width, w.terrain.spots)
  }

  /**
   * (L3·42) Fotografía: un fotograma limpio del Santuario, en un lienzo aparte, y dónde está el sujeto.
   * El sujeto es la especie enfocada en el plano; si no está en la isla actual del Safari se usa el Parque, que
   * tiene un recinto para cada una. Sin enfoque, el dinosaurio más cercano al centro de la vista actual.
   */
  photo(w: GameWorld): CleanFrame | null {
    const width = Math.max(320, w.expedition.width)
    let best: { species: SpeciesId; x: number; y: number } | null = null
    let d0 = Infinity
    const focus = w.park.focus
    const offer = (species: SpeciesId, x: number): void => {
      const d = Math.abs(x - width / 2)
      if ((focus !== null && species !== focus) || d >= d0 || x < 0 || x > width) return
      d0 = d
      const diet = SPECIES[species].diet
      best = { species, x, y: diet === 'flyer' ? GROUND_Y - 58 : diet === 'swimmer' ? GROUND_Y - 40 : GROUND_Y - 34 }
    }
    let view = w.settings.parkView
    const at = w.park.camera.x
    let cam = w.park.camera.px
    if (view === 'safari') for (const d of w.safari.dinos) if (d.station < 0) offer(d.species, d.x - w.safari.camX)
    if (best === null) {
      view = 'classic'
      for (const wk of w.park.walkers) offer(wk.species, wk.x - cam)
      if (best === null) {
        // Su recinto queda fuera de la vista: se encuadra allí (la cámara del parque vuelve a su sitio al terminar).
        let near = Infinity
        let to = cam
        for (const wk of w.park.walkers) {
          const d = Math.abs(wk.x - cam - width / 2)
          if ((focus !== null && wk.species !== focus) || d >= near) continue
          near = d
          to = Math.round(Math.max(0, Math.min(w.park.worldWidth - width, w.park.zoneCenter(wk.species) - width / 2)))
        }
        cam = to
        for (const wk of w.park.walkers) offer(wk.species, wk.x - cam)
      }
    }
    // (TypeScript no ve la asignación hecha dentro de `offer`.)
    const hit = best as { species: SpeciesId; x: number; y: number } | null
    if (!hit) return null
    const canvas = createCanvas(width, GAME_HEIGHT)
    const settings = w.settings
    w.settings = { ...settings, parkView: view, viewMode: 'diorama', sceneryMode: 'full', sceneryOpacity: 1 }
    this.clean = this.safari.clean = true
    w.park.camera.x = cam
    try {
      this.draw(ctx2d(canvas), w)
    } finally {
      this.clean = this.safari.clean = false
      w.park.camera.x = at
      w.settings = settings
    }
    return { canvas, species: hit.species, x: hit.x, y: hit.y }
  }

  /** (F6·47) Postal del Santuario para exportar (no se llama por frame). */
  postcard(w: GameWorld): HTMLCanvasElement {
    return renderPostcard(w, this.bg, this.dolls)
  }

  // ---------------------------------------------------------------- (F6·49) game feel

  /** Pisada de saurópodo en el Parque: golpe vertical corto cada FEEL.footstepEvery s. */
  private footstep(w: GameWorld): number {
    if (w.mode !== 'park' || !this.hasSauropod(w)) return 0
    const p = (w.time % FEEL.footstepEvery) / FEEL.footstepEvery
    return p < 0.12 ? Math.round(FEEL.footstepShake * (1 - p / 0.12)) : 0
  }

  private hasSauropod(w: GameWorld): boolean {
    if (w.settings.parkView === 'safari') {
      for (const d of w.safari.dinos) if (d.station < 0 && vocalFamily(d.species) === 'sauropod') return true
      return false
    }
    for (const wk of w.park.walkers) if (w.park.inView(wk.x, wk.x) && wk.stage !== 'hatchling' && wk.pose === 'walk' && vocalFamily(wk.species) === 'sauropod') return true
    return false
  }

  /** Anillos de sonar que se expanden desde el dron (dos ondas desfasadas). */
  private drawSonar(ctx: CanvasRenderingContext2D, x: number, y: number): void {
    const k = 1 - this.sonar / FEEL.sonarSeconds
    ctx.lineWidth = 1
    for (let i = 0; i < 2; i++) {
      const p = k - i * 0.25
      if (p <= 0 || p >= 1) continue
      ctx.globalAlpha = (1 - p) * 0.8
      ctx.strokeStyle = '#67e8f9'
      ctx.beginPath()
      ctx.arc(x, y, 4 + p * FEEL.sonarRadius, 0, Math.PI * 2)
      ctx.stroke()
    }
    ctx.globalAlpha = 1
  }

  /** Cáscaras del huevo que saltan en abanico (trayectoria analítica, sin estado por pieza). */
  private drawEggCrack(ctx: CanvasRenderingContext2D, x: number, y: number): void {
    const tt = 1 - this.crack
    ctx.globalAlpha = Math.min(1, this.crack * 2)
    for (let i = 0; i < 8; i++) {
      const a = Math.PI * (0.15 + 0.7 * (i / 7))
      const v = 34 + (i % 3) * 10
      const sx = Math.round(x + Math.cos(a) * v * tt)
      const sy = Math.round(y - Math.sin(a) * v * tt + 60 * tt * tt)
      fill(ctx, sx, sy, i % 2 === 0 ? 3 : 2, 2, this.crackRare ? '#e9d5ff' : '#fef3c7')
      fill(ctx, sx, sy + 2, 2, 1, this.crackRare ? '#a855f7' : '#d6b37a')
    }
    ctx.globalAlpha = 1
  }

  // ---------------------------------------------------------------- expedición

  private drawExpedition(ctx: CanvasRenderingContext2D, w: GameWorld): void {
    const exp = w.expedition
    const e = exp.event
    this.field.drawClues(ctx, exp.clues, w.time)
    // (L3·ajuste) Oleada en espera a la derecha, detrás del dinosaurio que combate.
    if (exp.hasEvent && e.kind === 'encounter') for (let k = exp.waitingCount; k >= 1; k--) this.drawWaiting(ctx, w, k)
    if (exp.twinStanding) this.drawTwin(ctx, w, e)
    if (exp.hasEvent) this.drawEvent(ctx, w, e)
    if (exp.calf.state !== 'none') this.drawCalf(ctx, w)
    const order = w.formation()
    const we = w.worldEvents.event
    if (we.active && we.kind === 'convoy') this.field.drawWorldEvent(ctx, we, w.time, (w.specialistX(0) + w.specialistX(order.length - 1)) / 2, 0, exp.walking)
    const underwater = exp.biome === 'coral_lagoon'
    const gb = gearOf(exp.biome)
    const gear = gb ? this.gear[gb] : null
    const nightBeams = w.dayNight.phase === 'night' && !underwater
    const fighting = exp.hasEvent && e.kind === 'encounter' && e.active && e.subdue < 0
    // (F5·42) Todoterreno detrás del grupo; (L2·26) minisubmarino en la Laguna. Acompañan desde el principio.
    if (underwater) this.vehicles.drawSub(ctx, w.vehicleX, w.time, exp.walking, w.crew.vehicle)
    else {
      if (nightBeams) this.vehicles.drawJeepLights(ctx, w.vehicleX, w.crew.vehicle)
      this.vehicles.drawJeep(ctx, w.vehicleX, w.time, exp.walking, w.crew.vehicle)
    }
    // (L4·12) Torreta Bio-Sónica delante del líder: solo en combate; se despliega y se pliega.
    const sq = exp.squad
    if (sq.turret > 0 && fighting) {
      const rise = Math.min(1, (TURRET.seconds - sq.turret) / TURRET.deploySeconds, sq.turret / TURRET.deploySeconds)
      this.vehicles.drawTurret(ctx, w.specialistX(0) + TURRET.ahead, rise, rise >= 1 && sq.turretT > TURRET.every - 0.16)
    }
    for (let i = order.length - 1; i >= 0; i--) {
      const id = order[i]
      if (!id) continue
      // Retroceso al disparar y sacudida al recibir un golpe del dinosaurio.
      const fired = fighting ? this.recoilOf(w, id) : 0
      const hurt = fighting ? exp.squad.hurt : 0
      const x = w.specialistX(i) - Math.round(fired * 3) - Math.round(hurt * 14) + (hurt > 0 ? (Math.floor(w.time * 40) % 2) : 0)
      const anim = exp.walking ? 'walk' : this.cheer > 0 ? 'cheer' : fired > 0 ? 'work' : exp.hasEvent && e.active && works(id, e) ? 'work' : 'idle'
      const fps = anim === 'walk' ? 8 : anim === 'work' ? 6 : anim === 'cheer' ? 4 : 3
      const sheet = this.dolls.sheetFor(id, w.team.member(id), w.wardrobe[id])
      this.drawSheet(ctx, sheet, anim, Math.floor(w.time * fps + i), x, GROUND_Y - SPEC_FOOT, false)
      if (hurt > 0) {
        ctx.globalAlpha = Math.min(0.4, hurt * 2)
        this.drawSheet(ctx, sheet, anim, Math.floor(w.time * fps + i), x, GROUND_Y - SPEC_FOOT, false, this.flashOf(sheet.canvas))
        ctx.globalAlpha = 1
      }
      if (fired > 0.5) {
        fill(ctx, x + 12, GROUND_Y - 34, 3, 3, '#fde047')
        fill(ctx, x + 15, GROUND_Y - 33, 2, 1, '#fef3c7')
      }
      if (gear) ctx.drawImage(gear, x - GEAR_SIZE / 2, GROUND_Y - SPEC_FOOT + HELMET_HEAD_Y - GEAR_SIZE / 2)
      // (L2·8) De noche cada miembro lleva su haz de linterna (el del líder lo dibuja la vida nocturna).
      if (nightBeams && i > 0) {
        const hy = GROUND_Y - SPEC_FOOT + HELMET_HEAD_Y - 4
        ctx.fillStyle = BEAM
        for (let k = 0; k < 4; k++) ctx.fillRect(x + 8 + k * 7, hy - k, 7, 5 + k * 3)
      }
      if (underwater) {
        const hy = GROUND_Y - SPEC_FOOT + HELMET_HEAD_Y
        ctx.drawImage(this.helmet, Math.round(x - this.helmet.width / 2), Math.round(hy - this.helmet.height / 2))
        // Burbujas que suben del casco (posición calculada con el tiempo, sin estado).
        for (let b = 0; b < 3; b++) {
          const t = (w.time * 0.9 + b * 0.37 + i * 0.21) % 1
          const by = Math.round(hy - 18 - t * 26)
          const bx = Math.round(x + 6 + Math.sin(w.time * 3 + b * 2 + i) * 2)
          ctx.fillStyle = BUBBLE
          ctx.fillRect(bx, by, b === 0 ? 2 : 1, b === 0 ? 2 : 1)
        }
      }
      // Energía de la habilidad bajo los pies (parpadea llena).
      const m = w.team.member(id)
      const full = m.energy >= 100
      fill(ctx, x - 9, GROUND_Y + 4, 18, 3, OUTLINE)
      if (!full || Math.floor(w.time * 4) % 2 === 0) fill(ctx, x - 8, GROUND_Y + 5, Math.round(16 * m.energy / 100), 1, SPECIALIST_COLOR[id])
      if (i === 0) leaderMark(ctx, x, GROUND_Y - SPEC_FOOT - 4 + (Math.floor(w.time * 2) % 2))
    }
    // (L4·15) La cría va en primer plano, para que nadie la tape.
    if (w.crew.pet !== null) this.drawPet(ctx, w, w.crew.pet, underwater)
    if (we.active && we.kind !== 'convoy') this.field.drawWorldEvent(ctx, we, w.time, 0, exp.hasEvent ? e.x : w.specialistX(0) + 40, exp.walking)
    // (F5·42) Dron de reconocimiento sobre el equipo, por debajo de la barra y sin tapar al dinosaurio.
    if (w.hasDrone && !underwater) this.vehicles.drawDrone(ctx, w.droneX, w.time, w.droneSweep, w.crew.drone)
    // (F5·43) Burbuja de diálogo del que habla.
    const bt = w.banter
    if (bt.left > 0 && w.settings.banter && w.settings.viewMode !== 'focus') {
      const slot = order.indexOf(bt.who)
      const key = (bt.duo === null ? BANTER_KEYS[bt.who] : DUO_KEYS[bt.duo])[bt.line - 1]
      if (slot >= 0 && key) this.vehicles.drawBubble(ctx, t(key), w.specialistX(slot), GROUND_Y - SPEC_FOOT - 8, SPECIALIST_COLOR[bt.who])
    }
    // (L4·8) Domo de Emergencia y (L4·4) micro-meteoritos sobre el escuadrón.
    if (exp.squad.dome > 0) this.tactical.drawDome(ctx, w.specialistX(order.length - 1) - DOME_PAD, w.specialistX(0) + DOME_PAD, exp.squad.dome * 2, w.time)
    if (exp.waveEvent === 'meteors' && exp.hasEvent) this.tactical.drawMeteors(ctx, w.specialistX(order.length - 1), w.specialistX(0), w.time)
    if (this.domeFlash > 0) {
      ctx.globalAlpha = (this.domeFlash / DOME_FLASH) * 0.32
      fill(ctx, 0, 0, w.width, GAME_HEIGHT, '#38bdf8')
      ctx.globalAlpha = 1
    }
    if (exp.hasEvent && e.kind === 'encounter') this.shots.draw(ctx, w, this.enemyY)
    this.field.drawRadar(ctx, exp.state, w.time, ctx.canvas.width)
    if (this.debugHitboxes) {
      ctx.strokeStyle = '#ef4444'
      ctx.strokeRect(w.specialistX(0) - 15, GROUND_Y - 56, 30, 56)
    }
  }

  /** (L4·15) Cría acompañante entre la fila y el vehículo: corre, vuela o nada; las terrestres bucean en una burbuja de aire. */
  private drawPet(ctx: CanvasRenderingContext2D, w: GameWorld, id: PetId, underwater: boolean): void {
    const sheet = dinoSheets(id).normal
    const k = PETS[id].scale
    const fw = sheet.frameWidth
    const fh = sheet.frameHeight
    const h = Math.round(fh * k)
    const walking = w.expedition.walking
    const diet = SPECIES[id].diet
    const anim = walking ? 'walk' : this.cheer > 0 ? 'roar' : 'idle'
    const row = sheet.rows[anim] ?? sheet.rows['idle'] ?? 0
    const fps = walking ? 11 : 5
    const sx = (Math.floor(w.time * fps + 1) % (sheet.frames[anim] ?? 1)) * fw
    const x = Math.round(w.petX + (walking ? Math.sin(w.time * 2.1) * 2 : 0))
    let bottom = GROUND_Y + 2
    if (diet === 'flyer') bottom = Math.round(GROUND_Y - 34 + Math.sin(w.time * 3) * 3)
    else if (underwater) bottom = Math.round(GROUND_Y - 14 + Math.sin(w.time * 1.8) * 3)
    FieldArt.drawScaled(ctx, sheet.canvas, sx, row * fh, fw, fh, x, bottom, k, true)
    if (underwater && diet !== 'swimmer') this.tactical.drawBubble(ctx, x, bottom - h / 2, fw * k + 6, h + 8, w.time)
  }

  /** (L3·ajuste) Destino de la expedición al borde derecho (el explorado se desvanece y entra el siguiente). */
  private drawDestination(ctx: CanvasRenderingContext2D, w: GameWorld): void {
    const exp = w.expedition
    const leaving = exp.destOutT > 0
    const kind = leaving ? exp.destPrevKind : exp.state.destination
    const x = Math.round(leaving ? exp.destPrevX : exp.destX)
    const a = leaving ? exp.destOutT / DESTINATION.fadeSeconds : exp.destFadeIn
    // 40 px de margen: las copas de sus árboles asoman antes que la fachada.
    if (a <= 0 || x >= w.width + 40) return
    this.destArt.draw(ctx, kind, exp.biome, leaving, w.dayNight.phase, x, GROUND_Y - DESTINATION.height + 3, a, w.time, w.lowPower)
  }

  /** Rótulo del destino sobre la franja de tierra (después de la hierba cercana, para que se lea). */
  private drawDestinationLabel(ctx: CanvasRenderingContext2D, w: GameWorld): void {
    const exp = w.expedition
    const leaving = exp.destOutT > 0
    const kind = leaving ? exp.destPrevKind : exp.state.destination
    const x = Math.round(leaving ? exp.destPrevX : exp.destX)
    const a = leaving ? exp.destOutT / DESTINATION.fadeSeconds : exp.destFadeIn
    if (a <= 0.5 || x >= w.width) return
    ctx.globalAlpha = a
    {
      const name = t(DEST_NAME[kind])
      ctx.font = DEST_FONT
      ctx.textAlign = 'center'
      let lw = this.destLabelW.get(name)
      if (lw === undefined) {
        lw = ctx.measureText(name).width
        this.destLabelW.set(name, lw)
      }
      // Centrado en la parte del destino que ya asoma.
      const cx = Math.min((x + Math.min(w.width, x + DESTINATION.span[kind])) / 2, w.width - lw / 2 - 6)
      // (L4·6) En ventanas estrechas, la barra del segundo Jefe ocupa ese sitio: el rótulo cede el paso.
      if (!exp.twinStanding || exp.twinX() + 40 < cx - lw / 2) {
        ctx.lineWidth = 3
        ctx.strokeStyle = OUTLINE
        ctx.strokeText(name, cx, GROUND_Y + 13)
        ctx.fillStyle = '#fde68a'
        ctx.fillText(name, cx, GROUND_Y + 13)
      }
      ctx.textAlign = 'left'
    }
    ctx.globalAlpha = 1
  }

  /** (L3·ajuste) Un dinosaurio de la oleada esperando turno: quieto mientras se combate, camina en las transiciones. */
  private drawWaiting(ctx: CanvasRenderingContext2D, w: GameWorld, k: number): void {
    const exp = w.expedition
    const i = exp.state.eventsDone + k
    const id = exp.queue[i]
    if (id === undefined) return
    const x = Math.round(exp.waitingX(k))
    if (x > w.width + 90) return
    const elite = exp.queueElite[i] ?? false
    const sheet = dinoSheets(id).normal
    const anim = exp.event.active ? 'idle' : 'walk'
    const fw = sheet.frameWidth
    const fh = sheet.frameHeight
    const s = Math.min(elite ? COMBAT.eliteScale : 1, MAX_DINO_H / fh)
    const h = Math.round(fh * s)
    const diet = SPECIES[id].diet
    let bottom: number
    if (diet === 'flyer') bottom = Math.round(GROUND_Y - FLYER_ALTITUDE + Math.sin(w.time * 2.2 + k) * 3 + h / 2)
    else if (diet === 'swimmer') bottom = Math.round(GROUND_Y - SWIM_ALTITUDE + Math.sin(w.time * 1.6 + k) * 3 + h / 2)
    else bottom = GROUND_Y + 2
    const row = sheet.rows[anim] ?? 0
    const count = sheet.frames[anim] ?? 1
    const sx = (Math.floor(w.time * 6 + k * 2) % count) * fw
    if (exp.isAncestral) this.ancestralAura(ctx, x, bottom, h, Math.round(fw * s), w.time + k)
    if (elite) {
      ctx.globalAlpha = 0.3 + 0.12 * Math.sin(w.time * 5 + k)
      oval(ctx, x, bottom - 2, Math.round(fw * s * 0.42), 4, '#f59e0b')
      ctx.globalAlpha = 1
    }
    FieldArt.drawScaled(ctx, sheet.canvas, sx, row * fh, fw, fh, x, bottom, s, false)
    // (L4·4) Turno de escudo del compañero en la Manada Protectora.
    if (exp.waveEvent === 'guard' && !exp.guardFront && exp.event.active) this.tactical.drawBubble(ctx, x, bottom - h / 2, fw * s + 12, h + 12, w.time)
    // (L4·9) Retícula del objetivo prioritario.
    const locked = exp.isLocked(k)
    if (locked) this.tactical.drawReticle(ctx, x, bottom - h / 2, fw * s, h, w.time)
    const key = elite ? AFFIX_LABEL[exp.queueAffix[i] ?? 'none'] : null
    if (key !== null) {
      // Aviso táctico: el afijo del Élite se ve antes de que llegue.
      const ty = Math.max(30, bottom - h - 4)
      ctx.font = AFFIX_FONT
      ctx.textAlign = 'center'
      ctx.lineWidth = 3
      ctx.strokeStyle = OUTLINE
      ctx.strokeText(t(key), x, ty)
      ctx.fillStyle = '#fbbf24'
      ctx.fillText(t(key), x, ty)
      ctx.textAlign = 'left'
    }
  }

  /**
   * (L3·27) Aura Ancestral: resplandor de magma a los pies y brasas ámbar que suben por la silueta
   * (posición calculada con el tiempo, sin estado ni memoria).
   */
  private ancestralAura(ctx: CanvasRenderingContext2D, cx: number, bottom: number, h: number, wd: number, time: number): void {
    ctx.globalAlpha = 0.3 + 0.08 * Math.sin(time * 3)
    oval(ctx, cx, bottom - 2, Math.round(wd * 0.46), 5, '#ea580c')
    ctx.globalAlpha = 0.42
    oval(ctx, cx, bottom - 2, Math.round(wd * 0.3), 3, '#fbbf24')
    for (let i = 0; i < 7; i++) {
      const f = (time * (0.32 + (i % 3) * 0.07) + i * 0.143) % 1
      const px0 = cx + Math.round(Math.sin(i * 2.4) * wd * 0.44 + Math.sin(time * 2 + i) * 2)
      ctx.globalAlpha = 0.95 * (1 - f)
      const s = i % 3 === 0 ? 3 : 2
      fill(ctx, px0, Math.round(bottom - 4 - f * h), s, s, i % 2 ? '#fbbf24' : '#fb7185')
    }
    ctx.globalAlpha = 1
  }

  /** (L4·6) Segundo Jefe del Dúo de Caza: al lado del primero, con su propia barra gemela. */
  private drawTwin(ctx: CanvasRenderingContext2D, w: GameWorld, e: TrailEvent): void {
    const exp = w.expedition
    const id = exp.queue[1]
    if (id === undefined) return
    const sheet = dinoSheets(id).normal
    const fw = sheet.frameWidth
    const fh = sheet.frameHeight
    const k = Math.min(COMBAT.bossScale, MAX_DINO_H / fh)
    const h = Math.round(fh * k)
    const diet = SPECIES[id].diet
    const altitude = diet === 'flyer' ? FLYER_ALTITUDE : SWIM_ALTITUDE
    const bottom = diet === 'flyer' || diet === 'swimmer' ? Math.round(GROUND_Y - altitude + Math.sin(w.time * 1.8 + 1.4) * 3 + h / 2) : GROUND_Y + 2
    const since = COMBAT.enemyAttackEvery - exp.twinT
    const striking = e.active && since >= 0 && since < 0.3
    const x = Math.round(exp.twinX()) - (striking ? Math.round(Math.sin((since / 0.3) * Math.PI) * 16) : 0)
    if (x > w.width + 90) return
    const anim = !e.active ? 'walk' : since < 0.6 ? 'roar' : 'idle'
    const row = sheet.rows[anim] ?? sheet.rows['idle'] ?? 0
    const sx = (Math.floor(w.time * 6 + 2) % (sheet.frames[anim] ?? 1)) * fw
    if (exp.isAncestral) this.ancestralAura(ctx, x, bottom, h, Math.round(fw * k), w.time + 1)
    ctx.globalAlpha = 0.35 + 0.15 * Math.sin(w.time * 5 + 1.5)
    oval(ctx, x, bottom - 2, Math.round(fw * k * 0.42), 4, '#dc2626')
    ctx.globalAlpha = 1
    FieldArt.drawScaled(ctx, sheet.canvas, sx, row * fh, fw, fh, x, bottom, k, false)
  }

  /** (L4·5) Cría perdida: tiembla tras su adulto, corre hacia el equipo a salvo o se marcha. */
  private drawCalf(ctx: CanvasRenderingContext2D, w: GameWorld): void {
    const exp = w.expedition
    const c = exp.calf
    const sheet = dinoSheets(c.species).normal
    const k = GROWTH.hatchlingScale
    const fw = sheet.frameWidth
    const fh = sheet.frameHeight
    const h = Math.round(fh * k)
    const waiting = c.state === 'waiting'
    const anim = waiting && exp.event.active ? 'idle' : 'walk'
    const row = sheet.rows[anim] ?? 0
    const sx = (Math.floor(w.time * (waiting ? 7 : 12)) % (sheet.frames[anim] ?? 1)) * fw
    const diet = SPECIES[c.species].diet
    const floats = diet === 'flyer' || diet === 'swimmer'
    const bottom = floats ? Math.round(w.calfCenterY(c.species) + h / 2 + Math.sin(w.time * 3) * 2) : GROUND_Y + 2
    const x = Math.round(c.x + (waiting && exp.event.active ? Math.round(Math.sin(w.time * 34) * 0.8) : 0))
    ctx.globalAlpha = waiting ? 1 : Math.min(1, c.leave * 2)
    FieldArt.drawScaled(ctx, sheet.canvas, sx, row * fh, fw, fh, x, bottom, k, c.state === 'gone')
    ctx.globalAlpha = 1
    if (!waiting || !exp.event.active) return
    // Llamada de atención: se puede hacer clic (el plazo se ve en su barra).
    ctx.drawImage(this.curiousGlint, x - 8, Math.max(26, bottom - h - 17 - (Math.floor(w.time * 4) % 2)))
  }

  private drawEvent(ctx: CanvasRenderingContext2D, w: GameWorld, e: TrailEvent): void {
    if (e.kind === 'encounter') {
      const sheets = dinoSheets(e.species)
      const sheet = e.flared || e.rareVariant ? sheets.rare : sheets.normal
      const anim = e.subdue >= 0 ? 'idle' : e.active && !e.fever ? e.pose : 'walk'
      const fw = sheet.frameWidth
      const fh = sheet.frameHeight
      // Élites y Jefes Apex más grandes, sin pasar de 98 px de alto.
      const k = Math.min(e.boss ? COMBAT.bossScale : e.elite ? COMBAT.eliteScale : 1, MAX_DINO_H / fh)
      const h = Math.round(fh * k)
      const diet = SPECIES[e.species].diet
      let bottom: number
      if (diet === 'flyer') bottom = Math.round(GROUND_Y - FLYER_ALTITUDE + Math.sin(w.time * 2.2) * 3 + h / 2)
      else if (diet === 'swimmer') bottom = Math.round(GROUND_Y - SWIM_ALTITUDE + Math.sin(w.time * 1.6) * 3 + h / 2)
      else bottom = GROUND_Y + 2
      // (L4·4) Emboscada Aérea: cae en picado desde lo alto.
      bottom -= Math.round(w.expedition.diveHeight)
      const top = bottom - h
      this.enemyY = top + h / 2
      const row = sheet.rows[anim] ?? 0
      const count = sheet.frames[anim] ?? 1
      const sx = (Math.floor(w.time * (e.fever ? 12 : anim === 'roar' ? 5 : 6)) % count) * fw
      if (e.ancestral && e.subdue < 0) this.ancestralAura(ctx, Math.round(e.x), bottom, h, Math.round(fw * k), w.time)
      // Aura dorada (Élite) o carmesí (Jefe Apex) bajo el dinosaurio.
      if ((e.elite || e.boss) && e.subdue < 0) {
        ctx.globalAlpha = 0.35 + 0.15 * Math.sin(w.time * 5)
        oval(ctx, Math.round(e.x), bottom - 2, Math.round(fw * k * 0.42), 4, e.boss ? '#dc2626' : '#f59e0b')
        // (L3·1) Jefe Desatado: aura carmesí intensa que late alrededor del cuerpo.
        if (e.unleashed) {
          ctx.globalAlpha = 0.16 + 0.1 * Math.sin(w.time * 9)
          oval(ctx, Math.round(e.x), Math.round(top + h / 2), Math.round(fw * k * 0.55), Math.round(h * 0.55), '#ef4444')
        }
        ctx.globalAlpha = 1
      }
      const sub = e.subdue >= 0 ? e.subdue / 0.4 : 1
      // Embestida: tras cada ataque el dinosaurio se lanza hacia el equipo y vuelve (0,3 s).
      const since = COMBAT.enemyAttackEvery - e.attackT
      const lunge = e.active && !e.fever && e.subdue < 0 && e.status.stun <= 0 && e.status.deep <= 0 && since >= 0 && since < 0.3 ? -Math.round(Math.sin((since / 0.3) * Math.PI) * (e.boss ? 18 : 12)) : 0
      // Al ser sometido se inclina y cae hacia atrás.
      const ex = e.x + lunge + (e.subdue >= 0 ? Math.round((1 - sub) * 10) : 0)
      if (sub < 1) ctx.globalAlpha = Math.max(0, sub)
      // (L3·4) Piel Camaleónica sin revelar: medio transparente.
      else if (e.affix === 'chameleon' && w.expedition.squad.camouflaged) ctx.globalAlpha = 0.5 + 0.1 * Math.sin(w.time * 3)
      // (L4·7) El portador de ámbar huye: mira hacia la derecha.
      FieldArt.drawScaled(ctx, sheet.canvas, sx, row * fh, fw, fh, ex, bottom, k, e.fever)
      if (e.hitFlash > 0 && e.subdue < 0) {
        ctx.globalAlpha = 0.7
        FieldArt.drawScaled(ctx, this.flashOf(sheet.canvas), sx, row * fh, fw, fh, ex, bottom, k, e.fever)
      }
      if (lunge !== 0 && since < 0.15) {
        // Zarpazo: tres arañazos delante de la boca.
        const zx = Math.round(ex - (fw * k) / 2 - 4)
        const zy = Math.round(top + h * 0.35)
        for (let s2 = 0; s2 < 3; s2++) fill(ctx, zx - s2 * 3, zy + s2 * 4, 6, 1, '#fecaca')
      }
      ctx.globalAlpha = 1
      if (e.fever && e.subdue < 0) this.tactical.drawCrystals(ctx, sheet.canvas, fw, fh, sheet.rows['walk'] ?? 0, Math.round(ex), top, k, w.time)
      if (e.maxShield > 0 && e.shield > 0 && w.expedition.waveEvent === 'guard') this.tactical.drawBubble(ctx, ex, top + h / 2, fw * k + 12, h + 12, w.time)
      if (!e.active) return
      const cx = Math.round(e.x)
      if (e.subdue >= 0) {
        // Sometimiento: estrellas girando y destello ámbar (0,4 s).
        const a = w.time * 9
        for (let i = 0; i < 4; i++) {
          const sx2 = Math.round(cx + Math.cos(a + i * 1.57) * 14)
          const sy2 = Math.round(top + 6 + Math.sin(a + i * 1.57) * 4)
          fill(ctx, sx2 - 1, sy2, 3, 1, '#fde047')
          fill(ctx, sx2, sy2 - 1, 1, 3, '#fde047')
        }
        ctx.globalAlpha = Math.max(0, sub) * 0.5
        oval(ctx, cx, Math.round(top + h / 2), Math.round(18 * (1.4 - sub)), Math.round(14 * (1.4 - sub)), '#fbbf24')
        ctx.globalAlpha = 1
        return
      }
      if (e.status.stun > 0) {
        const a = w.time * 7
        for (let i = 0; i < 3; i++) px(ctx, Math.round(cx + Math.cos(a + i * 2.1) * 8), Math.round(top + 2 + Math.sin(a + i * 2.1) * 2), '#fde047')
      }
      if (e.curious > 0) {
        // Ventana curiosa: un clic ahora da Calma Perfecta.
        ctx.globalAlpha = 0.55 + 0.45 * Math.sin(e.curious * 14)
        ctx.drawImage(this.curiousGlint, cx - 8, Math.max(26, top - 18))
        ctx.globalAlpha = 1
      }
      if (e.fever) return
      // (L4·3) Estados alterados sobre la cabeza (a un lado si está el destello de la ventana curiosa y
      // sin pisar las casillas de oleada cuando el dinosaurio es muy alto).
      const sy0 = Math.max(27, top - 13)
      this.tactical.drawStatus(ctx, e.status, cx + (e.curious > 0 ? 30 : 0), sy0, sy0 < 40 ? w.specialistX(0) + 94 : 0, w.time)
      // Aviso del golpe cargado del Jefe: «¡!» delante de la cabeza durante 0,85 s.
      if (telegraphs(e) && e.charge >= 0) {
        const icon = iconCanvas('charge')
        const bob = Math.floor(w.time * 8) % 2
        ctx.drawImage(icon, Math.round(cx - (fw * k) / 2 - 10), Math.max(28, top + 4) - bob)
      }
      return
    }
    const lagoon = w.expedition.biome === 'coral_lagoon'
    const icon = e.kind === 'track'
      ? (lagoon ? this.icons.bubbles : this.icons.track)
      : e.kind === 'nest' ? this.icons.nest : e.amber ? this.icons.amber : lagoon ? this.icons.ammonite : this.icons.fossil
    const top = GROUND_Y - icon.height + 3
    ctx.drawImage(icon, Math.round(e.x - icon.width / 2), top)
    if (e.amber && Math.floor(w.time * 3) % 2 === 0) px(ctx, Math.round(e.x + 2), top + 4, '#fef3c7')
    if (e.active) bar(ctx, e.x - 18, top - 8, 36, e.progress, '#fbbf24')
  }

  /** Barras compactas bajo las patas (la franja superior la ocupa el HUD): vida, escudo, afinidades y plazos. */
  private drawFootBars(ctx: CanvasRenderingContext2D, w: GameWorld): void {
    const exp = w.expedition
    const e = exp.event
    // (L4·9) Vida con la que llegará cada dinosaurio en espera (si va herido o marcado).
    for (let k = exp.waitingCount; k >= 1; k--) {
      const locked = exp.isLocked(k)
      const hp = exp.waitingHp(k)
      const x = Math.round(exp.waitingX(k))
      if ((locked || hp < 1) && x < w.width) bar(ctx, x - 16, GROUND_Y + 5, 32, hp, locked ? '#fbbf24' : '#4ade80')
    }
    if (!e.active || e.subdue >= 0) return
    // (L4·6) Barra gemela del segundo Jefe.
    const mate = exp.twinStanding ? exp.queue[1] : undefined
    if (mate !== undefined) {
      const x = Math.round(exp.twinX())
      bar(ctx, x - 32, GROUND_Y + 2, 64, exp.waitingHp(1), '#ef4444')
      this.tactical.drawAffinity(ctx, mate, x, 64)
    }
    // (L4·5) Tiempo que le queda a la cría.
    if (exp.calf.state === 'waiting') bar(ctx, Math.round(exp.calf.x) - 12, GROUND_Y + 5, 24, calfLeft(exp), calfLeft(exp) < 0.3 ? '#ef4444' : '#fbbf24')
    const cx = Math.round(e.x)
    const bw = e.boss ? 64 : 44
    bar(ctx, cx - bw / 2, GROUND_Y + 2, bw, e.hp / e.maxHp, e.boss ? '#ef4444' : e.elite || e.fever ? '#f59e0b' : '#4ade80')
    if (e.fever) {
      bar(ctx, cx - bw / 2, GROUND_Y + 7, bw, feverLeft(exp), '#e2e8f0')
      return
    }
    // (L4·1) Afinidades a los lados; el escudo, si lo hay, en la línea superior de la barra de vida.
    if (e.maxShield > 0 && e.shield > 0) fill(ctx, cx - bw / 2, GROUND_Y + 1, Math.round(bw * Math.min(1, e.shield / e.maxShield)), 2, '#38bdf8')
    this.tactical.drawAffinity(ctx, e.species, cx, bw)
  }

  /** Silueta blanca de una hoja (caché por lienzo: se hornea una sola vez por especie). */
  private flashOf(src: HTMLCanvasElement): HTMLCanvasElement {
    let f = this.flashes.get(src)
    if (!f) {
      f = whiteSilhouette(src, src.width, src.height)
      this.flashes.set(src, f)
    }
    return f
  }

  /** Barra de vida del equipo bajo sus pies, oleadas del nivel y cartel del Jefe Apex. */
  private drawCombatHud(ctx: CanvasRenderingContext2D, w: GameWorld): void {
    const exp = w.expedition
    const sq = exp.squad
    const n = w.formation().length
    const x0 = Math.round(w.specialistX(n - 1) - 14)
    const x1 = Math.round(w.specialistX(0) + 14)
    const ratio = sq.hp / Math.max(1, sq.stats.maxHp)
    bar(ctx, x0, GROUND_Y + 10, x1 - x0, ratio, ratio < 0.3 ? '#ef4444' : ratio < 0.6 ? '#f59e0b' : '#22c55e')
    if (sq.shield > 0) bar(ctx, x0, GROUND_Y + 14, x1 - x0, sq.shield / sq.shieldMax, '#38bdf8')
    // (L3·4) Nube de Esporas: motas verdes que flotan sobre el escuadrón.
    if (sq.slowed) {
      for (let i = 0; i < 8; i++) {
        const ph = (w.time * 0.6 + i * 0.125) % 1
        const sx = Math.round(x0 + ((i * 37) % Math.max(1, x1 - x0)) + Math.sin(w.time * 2 + i) * 4)
        ctx.globalAlpha = 0.8 * (1 - ph)
        fill(ctx, sx, Math.round(GROUND_Y - 20 - ph * 34), 2, 2, i % 2 === 0 ? '#a3e635' : '#bef264')
      }
      ctx.globalAlpha = 1
    }
    // (L3·6) Icono de Adrenalina sobre el líder.
    if (sq.adrenaline > 0) {
      const bob = Math.floor(w.time * 6) % 2
      ctx.drawImage(iconCanvas('adrenaline'), Math.round(x1 - 8), 26 - bob)
    }
    // Oleadas: 5 casillas y la del Jefe (más ancha, roja).
    const st = exp.state.stage
    let px0 = x1 + 8
    const py = 32
    for (let i = 1; i <= COMBAT.waves; i++) {
      const boss = i === COMBAT.waves
      const pw = boss ? 10 : 6
      const done = i < st
      const cur = i === st
      fill(ctx, px0 - 1, py - 1, pw + 2, 7, OUTLINE)
      const col = done ? '#f59e0b' : cur ? (Math.floor(w.time * 3) % 2 === 0 ? '#fef3c7' : '#fbbf24') : boss ? '#7f1d1d' : '#334155'
      fill(ctx, px0, py, pw, 5, col)
      if (boss) {
        fill(ctx, px0 + 3, py + 1, 1, 1, OUTLINE)
        fill(ctx, px0 + 6, py + 1, 1, 1, OUTLINE)
      }
      px0 += pw + 3
    }
    // (L4·4) Evento de la oleada en curso, junto a las casillas.
    if (exp.waveEvent !== null) {
      fill(ctx, px0 + 1, py - 5, 14, 14, '#d97706')
      fill(ctx, px0 + 2, py - 4, 12, 12, OUTLINE)
      ctx.drawImage(this.tactical.eventIcon(exp.waveEvent), px0 + 3, py - 3)
    }
    // Cartel de entrada del Jefe Apex (2,2 s, se desliza y se desvanece).
    const e = exp.event
    const bossOn = exp.hasEvent && e.kind === 'encounter' && e.boss && e.active
    if (bossOn && !this.bossSeen) {
      this.bossSeen = true
      this.bossBanner = 2.2
      // Los textos se componen una sola vez, al entrar el Jefe.
      const lead = SPECIES[e.species].name
      const mate = exp.duo ? duoPartner(exp.biome, exp.level) : null
      this.bossTitle = t(mate === null ? 'combat.bossBanner' : 'combat.duoBanner')
      this.bossName = mate === null ? lead : mate === e.species ? t('combat.duoAlpha', { name: lead }) : t('combat.duoNames', { a: lead, b: SPECIES[mate].name })
    }
    if (exp.state.stage < COMBAT.waves) this.bossSeen = false
    if (this.bossBanner > 0) {
      const width = ctx.canvas.width
      const a = Math.min(1, this.bossBanner / 0.4, (2.2 - this.bossBanner) / 0.25)
      const slide = Math.round((1 - Math.min(1, (2.2 - this.bossBanner) / 0.25)) * 60)
      const bw = 260
      const bx = Math.round(width / 2 - bw / 2) + slide
      ctx.globalAlpha = Math.max(0, a)
      fill(ctx, bx - 2, 40, bw + 4, 30, '#dc2626')
      fill(ctx, bx, 42, bw, 26, 'rgba(26,12,12,0.92)')
      ctx.font = FONT
      ctx.fillStyle = '#fecaca'
      ctx.fillText(this.bossTitle, bx + 10, 53)
      ctx.fillStyle = '#fde68a'
      ctx.fillText(this.bossName, bx + 10, 65)
      ctx.globalAlpha = 1
    } else if (this.waveBanner > 0) this.drawWaveBanner(ctx)
  }

  /** (L4·4/7) Cartel ámbar del evento de oleada: icono, nombre y qué hacer. */
  private drawWaveBanner(ctx: CanvasRenderingContext2D): void {
    const passed = WAVE_BANNER - this.waveBanner
    const kind = this.waveKind
    const name = t(`wave.${kind}.name`)
    const text = t(`wave.${kind}.text`)
    if (this.waveW === 0) {
      ctx.font = SMALL_FONT
      const line = ctx.measureText(text).width
      ctx.font = FONT
      this.waveW = Math.ceil(Math.max(200, line + 42, ctx.measureText(name).width + 42))
    }
    const bw = this.waveW
    const enter = Math.min(1, passed / 0.25)
    const bx = Math.round(ctx.canvas.width / 2 - bw / 2) + Math.round((1 - enter) * 60)
    ctx.globalAlpha = Math.max(0, Math.min(1, this.waveBanner / 0.4, enter))
    fill(ctx, bx - 2, 40, bw + 4, 30, '#d97706')
    fill(ctx, bx, 42, bw, 26, 'rgba(28,20,8,0.92)')
    if (kind === 'fever') ctx.drawImage(this.icons.amber, bx + 5, 42, 24, Math.round((24 * this.icons.amber.height) / this.icons.amber.width))
    else ctx.drawImage(this.tactical.eventIcon(kind), bx + 6, 45, 20, 20)
    ctx.font = FONT
    ctx.fillStyle = '#fde68a'
    ctx.fillText(name, bx + 33, 53)
    ctx.font = SMALL_FONT
    ctx.fillStyle = '#e7e5e4'
    ctx.fillText(text, bx + 33, 64)
    ctx.globalAlpha = 1
  }

  /** 0-1: cuánto hace que este especialista disparó (para el retroceso). Sin asignar. */
  private recoilOf(w: GameWorld, id: SpecialistId): number {
    const shots = w.expedition.squad.shots
    const idx = SPECIALIST_IDS.indexOf(id)
    let best = 0
    for (let k = 0; k < shots.length; k++) {
      const sh = shots[k]
      if (!sh || !sh.active || sh.from !== idx || sh.t > 0.35) continue
      best = Math.max(best, 1 - sh.t / 0.35)
    }
    return best
  }

  // ---------------------------------------------------------------- parque

  /** Animales de los recintos a la vista, en px del parque. */
  private drawPark(ctx: CanvasRenderingContext2D, w: GameWorld): void {
    for (const wk of w.park.walkers) {
      if (!w.park.isLive(wk)) continue
      // (16)(17) Morfo y dimorfismo: variante recoloreada (caché LRU, horneada una vez).
      const sheet = variantSheet(wk.species, wk.rare, wk.morph, wk.female, wk.patternSeed, true)
      const diet = SPECIES[wk.species].diet
      const flyer = diet === 'flyer'
      const swimmer = diet === 'swimmer'
      const act = wk.act
      const perched = flyer && wk.settle >= 1
      // (14) Etología: cada acto elige animación y postura.
      let anim: string = flyer || swimmer ? (wk.pose === 'roar' ? 'roar' : wk.pose === 'eat' && swimmer ? 'eat' : 'walk') : wk.pose
      if (perched) anim = 'perch'
      else if (act === 'sleep' && !flyer) anim = 'idle'
      else if (act === 'drink') anim = 'drink'
      else if (act === 'display' || act === 'stretch') anim = 'roar'
      // (15) Etapa de crecimiento: cría, juvenil, adulto o Alfa.
      const k = growth(wk.stage, sheet.frameHeight)
      const h = Math.round(sheet.frameHeight * k)
      let bottom: number
      if (flyer) {
        const fly = ParkSystem.flyY(wk, h) + Math.sin(wk.phase * 2) * 3 + h / 2
        // Al posarse baja planeando hasta apoyar las patas en la rama.
        const e = wk.settle * wk.settle * (3 - 2 * wk.settle)
        bottom = Math.round(wk.perchY >= 0 ? fly + (wk.perchY - fly) * e : fly)
      } else if (swimmer) bottom = Math.round(ParkSystem.swimY(wk, h) + (act === 'leap' ? 0 : Math.sin(wk.phase * 1.5) * 2) + h / 2)
      else bottom = GROUND_Y + 4
      const sink = Math.round(ParkSystem.sink(wk))
      bottom += sink
      if (sink > 0) clipPool(ctx, wk.shoreX, wk.right - 5)
      if (act === 'play' && wk.pose === 'roar') bottom -= Math.round(Math.abs(Math.sin(w.time * 9 + wk.phase)) * 4)
      const asleep = act === 'sleep' && !flyer
      // (L3·34) Bebiendo: charca a sus pies, bajo el hocico.
      if (act === 'drink') drawPuddle(ctx, Math.round(wk.x + wk.dir * sheet.frameWidth * k * 0.34), GROUND_Y + 4, w.time)
      const tick = asleep ? 0 : flyer && anim === 'walk' && wk.stage !== 'hatchling' ? wingFrame(wk.phase, SPECIES[wk.species].size) : Math.floor(wk.phase * (anim === 'walk' ? (wk.stage === 'hatchling' ? 9 : 6) : anim === 'perch' ? 1.4 : 4))
      const row = sheet.rows[anim] ?? 0
      const count = sheet.frames[anim] ?? 1
      const sx = (tick % count) * sheet.frameWidth
      const shakeX = act === 'shake' ? Math.round(Math.sin(w.time * 40) * 1.5) : 0
      const cx = wk.x + shakeX
      const leap = act === 'leap' ? ParkSystem.leapProgress(wk) : 0
      if (leap > 0) {
        // Salto: el cuerpo sigue el arco, morro arriba al salir y abajo al entrar.
        ctx.save()
        ctx.translate(Math.round(cx), Math.round(bottom - h / 2))
        ctx.rotate(-wk.dir * Math.cos(leap * Math.PI) * 0.62)
        FieldArt.drawScaled(ctx, sheet.canvas, sx, row * sheet.frameHeight, sheet.frameWidth, sheet.frameHeight, 0, Math.round(h / 2), k, wk.dir === 1)
        ctx.restore()
      } else if (asleep) {
        // Dormido: acurrucado (más bajo) y respirando.
        const breathe = 0.82 + Math.sin(w.time * 2 + wk.phase) * 0.02
        FieldArt.drawScaledXY(ctx, sheet.canvas, sx, row * sheet.frameHeight, sheet.frameWidth, sheet.frameHeight, cx, bottom, k, k * breathe, wk.dir === 1)
      } else {
        FieldArt.drawScaled(ctx, sheet.canvas, sx, row * sheet.frameHeight, sheet.frameWidth, sheet.frameHeight, cx, bottom, k, wk.dir === 1)
      }
      if (sink > 0) {
        ctx.restore()
        wadeRipples(ctx, wk.x, sheet.frameWidth * k * 0.36, w.time + wk.phase, act === 'dive')
      }
      const top = bottom - h
      if (act === 'shake') {
        // Se sacude el agua de lluvia: gotas a los lados.
        for (let d = 0; d < 3; d++) {
          const ph = (w.time * 3 + d * 0.33) % 1
          px(ctx, Math.round(cx - 14 - ph * 8), Math.round(top + 10 + d * 6 + ph * 4), '#93c5fd')
          px(ctx, Math.round(cx + 14 + ph * 8), Math.round(top + 12 + d * 6 + ph * 4), '#93c5fd')
        }
      } else if (act === 'display') {
        // Exhibición: gorguera del Dilophosaurus / maza del Ankylosaurus marcadas con un destello.
        const pulse = Math.floor(w.time * 6) % 2 === 0
        const hx = Math.round(cx + (wk.dir === 1 ? 1 : -1) * sheet.frameWidth * k * (wk.species === 'ankylosaurus' ? 0.4 : -0.3))
        if (pulse) {
          fill(ctx, hx - 4, top + 6, 1, 3, '#fde047')
          fill(ctx, hx + 4, top + 6, 1, 3, '#fde047')
          fill(ctx, hx - 1, top + 2, 3, 1, '#fde047')
        }
      }
    }
  }

  /** Por encima de todo el parque: Alfa, Favorito, burbujas de estado y la señal del incidente. */
  private drawParkMarks(ctx: CanvasRenderingContext2D, w: GameWorld): void {
    for (const wk of w.park.walkers) {
      if (!w.park.isLive(wk) || (wk.stage !== 'alpha' && !wk.fav && wk.bubble === 'none')) continue
      const sheet = variantSheet(wk.species, wk.rare, wk.morph, wk.female, wk.patternSeed, true)
      const h = Math.round(sheet.frameHeight * growth(wk.stage, sheet.frameHeight))
      const diet = SPECIES[wk.species].diet
      const mid = diet === 'flyer' ? (wk.settle >= 1 ? wk.perchY - h / 2 : ParkSystem.flyY(wk, h)) : diet === 'swimmer' ? ParkSystem.swimY(wk, h) : GROUND_Y + 4 + ParkSystem.sink(wk) - h / 2
      const top = Math.round(mid - h / 2)
      if (wk.stage === 'alpha') fill(ctx, Math.round(wk.x - 2), top - 3, 5, 2, '#f59e0b')
      if (wk.fav) ctx.drawImage(this.favBadge, Math.round(wk.x + 6), Math.max(24, top - 8))
      // (19) Burbuja de estado 12x12 sobre la cabeza (aparece y se desvanece).
      if (wk.bubble === 'none') continue
      ctx.globalAlpha = Math.min(1, wk.bubbleT * 3)
      ctx.drawImage(this.bubbles[wk.bubble], Math.round(wk.x - 6), Math.max(26, top - 14 - (Math.floor(w.time * 2) % 2)))
      ctx.globalAlpha = 1
    }
    const inc = w.park.incident
    if (inc) this.park.drawIncident(ctx, inc.x, w.time, inc.time)
  }

  // ---------------------------------------------------------------- comunes

  private drawSheet(ctx: CanvasRenderingContext2D, sheet: BakedSheet, anim: string, tick: number, cx: number, top: number, flip: boolean, img: HTMLCanvasElement = sheet.canvas): void {
    const row = sheet.rows[anim] ?? 0
    const count = sheet.frames[anim] ?? 1
    const fw = sheet.frameWidth
    const fh = sheet.frameHeight
    const sx = (tick % count) * fw
    const x = Math.round(cx - fw / 2)
    if (!flip) {
      ctx.drawImage(img, sx, row * fh, fw, fh, x, top, fw, fh)
      return
    }
    ctx.save()
    ctx.translate(x + fw, top)
    ctx.scale(-1, 1)
    ctx.drawImage(img, sx, row * fh, fw, fh, 0, 0, fw, fh)
    ctx.restore()
  }

  private drawAmbient(ctx: CanvasRenderingContext2D, w: GameWorld): void {
    const kind = w.ambient.kind
    for (const m of w.ambient.motes) {
      const x = m.x | 0
      const y = m.y | 0
      if (kind === 'butterflies') {
        const open = Math.sin(m.phase) > 0
        ctx.fillStyle = '#fbbf24'
        ctx.fillRect(x - (open ? 2 : 1), y, open ? 2 : 1, 2)
        ctx.fillRect(x + 1, y, open ? 2 : 1, 2)
        ctx.fillStyle = OUTLINE
        ctx.fillRect(x, y, 1, 2)
      } else {
        ctx.fillStyle = kind === 'dust' ? 'rgba(251, 191, 36, 0.7)' : kind === 'snow' ? 'rgba(248, 250, 252, 0.9)' : kind === 'embers' ? 'rgba(251, 146, 60, 0.85)' : kind === 'petals' ? ((m.phase | 0) % 3 === 0 ? 'rgba(255, 241, 245, 0.95)' : 'rgba(244, 163, 198, 0.95)') : kind === 'glints' ? 'rgba(255, 255, 255, 0.95)' : 'rgba(217, 249, 157, 0.75)'
        if (kind === 'glints') {
          // Destello de sal: nace, abre una cruz y se apaga.
          const g = Math.sin(m.phase)
          if (g < 0.2) continue
          ctx.fillRect(x, y, 1, 1)
          if (g > 0.8) {
            ctx.fillRect(x - 2, y, 5, 1)
            ctx.fillRect(x, y - 2, 1, 5)
          }
          continue
        }
        if (kind === 'petals') {
          // El pétalo gira al caer: ancho, canto y ancho.
          const flat = Math.sin(m.phase * 2) > 0
          ctx.fillRect(x, y, flat ? 3 : 1, flat ? 1 : 2)
          continue
        }
        const big = kind === 'snow' && (m.phase | 0) % 2 === 0
        ctx.fillRect(x, y, big ? 2 : 1, big ? 2 : 1)
      }
    }
  }

  private drawParticles(ctx: CanvasRenderingContext2D, w: GameWorld): void {
    for (const p of w.particles.particles) {
      ctx.globalAlpha = Math.max(0, 1 - p.age / p.life)
      ctx.fillStyle = p.color
      ctx.fillRect(p.x | 0, p.y | 0, p.size, p.size)
    }
    ctx.globalAlpha = 1
  }

  private drawFloats(ctx: CanvasRenderingContext2D, w: GameWorld): void {
    ctx.textAlign = 'center'
    for (const f of w.floats.items) {
      ctx.font = f.big ? FONT : SMALL_FONT
      ctx.globalAlpha = Math.max(0, 1 - f.age / FLOATING_TEXT.life)
      ctx.fillStyle = OUTLINE
      ctx.fillText(f.text, (f.x | 0) + 1, (f.y | 0) + 1)
      ctx.fillStyle = f.color
      ctx.fillText(f.text, f.x | 0, f.y | 0)
    }
    ctx.globalAlpha = 1
    ctx.textAlign = 'left'
  }

  /** Renglones de un aviso, calculados una sola vez (los idiomas largos necesitan dos o tres). */
  private toastLines(ctx: CanvasRenderingContext2D, toast: Toast): readonly string[] {
    const known = this.toastCache.get(toast)
    if (known) return known
    const lines: string[] = []
    let line = ''
    // Solo se corta en espacios normales: los duros («12 %», « : ») mantienen unido lo que va junto.
    for (const word of toast.text.split(' ')) {
      const next = line === '' ? word : `${line} ${word}`
      if (line !== '' && lines.length < TOAST_LINES - 1 && ctx.measureText(next).width > TOAST_W - 14) {
        lines.push(line)
        line = word
      } else line = next
    }
    if (line !== '') lines.push(line)
    this.toastCache.set(toast, lines)
    return lines
  }

  private drawToasts(ctx: CanvasRenderingContext2D, w: GameWorld, width: number): void {
    // Bajo el HUD si llega hasta aquí (monitores estrechos): los avisos nunca quedan tapados.
    const crowded = this.hudRight > width - TOAST_W - 12
    let y = this.navOpen ? (crowded ? 52 : 28) : crowded ? 28 : 4
    for (const t of w.toasts.items) {
      const fade = Math.min(1, t.time * 4, (t.life - t.time) * 3)
      ctx.globalAlpha = Math.max(0, fade)
      const x = width - TOAST_W - 8
      ctx.font = SMALL_FONT
      const lines = this.toastLines(ctx, t)
      const h = (lines.length === 0 ? 15 : 13) + lines.length * TOAST_LINE_H
      ctx.fillStyle = OUTLINE
      ctx.fillRect(x - 1, y - 1, TOAST_W + 2, h + 2)
      ctx.fillStyle = '#1a2421'
      ctx.fillRect(x, y, TOAST_W, h)
      ctx.fillStyle = '#e7e5e4'
      for (let i = 0; i < lines.length; i++) ctx.fillText(lines[i] ?? '', x + 8, y + 19 + i * TOAST_LINE_H, TOAST_W - 14)
      ctx.fillStyle = t.color
      ctx.fillRect(x, y, 3, h)
      ctx.font = FONT
      ctx.fillText(t.title, x + 8, y + 10, TOAST_W - 14)
      y += h + 4
    }
    ctx.globalAlpha = 1
  }
}

/** ¿Este especialista trabaja en el evento? (animación de trabajo) */
function works(id: SpecialistId, e: TrailEvent): boolean {
  switch (e.kind) {
    case 'track':
      return id === 'tracker'
    case 'nest':
      return id === 'tracker' || id === 'vet'
    case 'fossil':
      return id === 'paleontologist'
    default:
      return id !== 'paleontologist'
  }
}

function bar(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, ratio: number, color: string): void {
  const r = Math.max(0, Math.min(1, ratio))
  fill(ctx, x - 1, y - 1, w + 2, 5, OUTLINE)
  fill(ctx, x, y, w, 3, '#1a2421')
  fill(ctx, x, y, Math.round(w * r), 3, color)
  fill(ctx, x, y, Math.round(w * r), 1, '#ffffff33')
}

function leaderMark(ctx: CanvasRenderingContext2D, x: number, y: number): void {
  fill(ctx, x - 3, y - 3, 7, 1, OUTLINE)
  fill(ctx, x - 2, y - 2, 5, 1, '#f59e0b')
  fill(ctx, x - 1, y - 1, 3, 1, '#f59e0b')
  px(ctx, x, y, '#f59e0b')
}

// ---------------------------------------------------------------- iconos del camino (horneados)

function baked(w: number, h: number, draw: (ctx: CanvasRenderingContext2D) => void): HTMLCanvasElement {
  const c = createCanvas(w, h)
  draw(ctx2d(c))
  toonPass(c, 'mid')
  const out = createCanvas(w * 2, h * 2)
  const o = ctx2d(out)
  o.drawImage(c, 0, 0, w * 2, h * 2)
  return out
}

function trackIcon(): HTMLCanvasElement {
  return baked(18, 8, (ctx) => {
    oval(ctx, 9, 5, 8, 2, '#5b3a1e')
    for (const [x, y] of [[4, 4], [11, 5]] as const) {
      ooval(ctx, x + 1, y + 1, 1, 1, '#3f2a16')
      fill(ctx, x - 1, y - 2, 1, 2, '#3f2a16')
      fill(ctx, x + 1, y - 3, 1, 2, '#3f2a16')
      fill(ctx, x + 3, y - 2, 1, 2, '#3f2a16')
    }
  })
}

function nestIcon(): HTMLCanvasElement {
  return baked(18, 10, (ctx) => {
    ooval(ctx, 9, 7, 8, 2, '#a16207')
    for (let x = 2; x < 17; x += 3) px(ctx, x, 6, '#713f12')
    ooval(ctx, 6, 5, 2, 3, '#f5efe0')
    ooval(ctx, 11, 5, 2, 3, '#e7e5e4')
    px(ctx, 5, 3, '#ffffff')
  })
}

function fossilIcon(amber: boolean): HTMLCanvasElement {
  return baked(20, 12, (ctx) => {
    ooval(ctx, 10, 8, 9, 4, '#a8a29e')
    oval(ctx, 8, 6, 5, 2, '#d6d3d1')
    if (amber) {
      ooval(ctx, 10, 7, 4, 3, '#f59e0b')
      px(ctx, 9, 6, '#fef3c7')
      px(ctx, 11, 8, '#92400e')
    } else {
      ostroke(ctx, 5, 8, 15, 7, 1, '#f5efe0')
      orect(ctx, 4, 7, 2, 2, '#f5efe0')
      orect(ctx, 15, 6, 2, 2, '#f5efe0')
    }
  })
}

/** (L2·21) Destello de curiosidad: rombo suave verde menta con centro claro. */
function curiousGlint(): HTMLCanvasElement {
  const c = createCanvas(16, 16)
  const g = ctx2d(c)
  for (let y = 0; y < 16; y++) {
    for (let x = 0; x < 16; x++) {
      const d = Math.abs(x - 7.5) + Math.abs(y - 7.5)
      if (d > 7.5) continue
      if (d < 2.5) px(g, x, y, '#f0fdf4')
      else if (d < 5) px(g, x, y, '#a7f3d0')
      else if ((x + y) % 2 === 0) px(g, x, y, '#34d399')
    }
  }
  return c
}

/** (L2·16) Insignia del Favorito: estrella dorada de 7x7 con contorno. */
function favBadge(): HTMLCanvasElement {
  const c = createCanvas(9, 9)
  const g = ctx2d(c)
  const rows = ['....#....', '...#o#...', '...#o#...', '###ooo###', '#ooooooo#', '.#ooooo#.', '.#oo#oo#.', '#o#...#o#', '##.....##']
  rows.forEach((r, y) => {
    for (let x = 0; x < r.length; x++) {
      const ch = r[x]
      if (ch === '#') px(g, x, y, '#5a3a0a')
      else if (ch === 'o') px(g, x, y, y < 4 ? '#fde68a' : '#f59e0b')
    }
  })
  return c
}

function bubbleTrailIcon(): HTMLCanvasElement {
  return baked(18, 14, (ctx) => {
    oval(ctx, 9, 12, 8, 1, '#c2a46b')
    for (const [x, y, r] of [[3, 10, 1], [7, 8, 2], [11, 5, 1], [14, 3, 2]] as const) {
      ooval(ctx, x, y, r, r, '#bae6fd', Infinity, '#0c4a6e')
      px(ctx, x - (r > 1 ? 1 : 0), y - (r > 1 ? 1 : 0), '#ffffff')
    }
  })
}

/** Escala del dibujo según la etapa de crecimiento. */
function growth(stage: GrowthStage, frameHeight: number): number {
  return stage === 'hatchling' ? GROWTH.hatchlingScale : stage === 'juvenile' ? GROWTH.juvenileScale : stage === 'alpha' ? Math.min(GROWTH.alphaScale, MAX_DINO_H / frameHeight) : 1
}

function ammoniteIcon(): HTMLCanvasElement {
  return baked(20, 12, (ctx) => {
    ooval(ctx, 10, 9, 9, 3, '#a8a29e')
    ooval(ctx, 10, 6, 5, 5, '#e7c9a0')
    ooval(ctx, 10, 6, 3, 3, '#d4a373')
    ooval(ctx, 10, 6, 1, 1, '#b07d4f')
    for (const [x, y] of [[6, 4], [8, 2], [12, 2], [14, 5], [13, 9]] as const) px(ctx, x, y, '#8a5a35')
  })
}

/**
 * (L2·7) Estación del parque: un velo de color muy suave y partículas propias (pétalos en primavera,
 * luciérnagas en verano, hojas doradas en otoño, nieve ligera en invierno). Fórmulas del tiempo, sin estado.
 */
function drawSeason(ctx: CanvasRenderingContext2D, season: GameWorld['season'], time: number, width: number): void {
  const look = SEASON_LOOK[season]
  ctx.fillStyle = look.veil
  ctx.fillRect(0, 24, width, GAME_HEIGHT - 24)
  const n = Math.min(22, Math.round(width / 60))
  for (let i = 0; i < n; i++) {
    const speed = 8 + (i % 5) * 3
    const fall = season === 'summer' ? 0 : speed
    const y0 = ((i * 53 + time * fall) % 110) + 28
    const x = (((i * 137 + Math.sin(time * 0.7 + i) * 18 + time * (season === 'winter' ? 3 : 9)) % width) + width) % width
    const y = season === 'summer' ? 60 + ((i * 29) % 50) + Math.sin(time * 1.1 + i) * 6 : y0
    if (season === 'summer' && Math.sin(time * 2 + i * 1.9) < 0.3) continue
    ctx.fillStyle = i % 2 === 0 ? look.a : look.b
    if (season === 'autumn') {
      const flip = Math.floor(time * 3 + i) % 2
      ctx.fillRect(x | 0, y | 0, flip ? 3 : 2, flip ? 2 : 3)
    } else if (season === 'spring') {
      ctx.fillRect(x | 0, y | 0, 2, 2)
      ctx.fillRect((x | 0) + 1, (y | 0) - 1, 1, 1)
    } else {
      ctx.fillRect(x | 0, y | 0, season === 'summer' ? 2 : 1 + (i % 2), season === 'summer' ? 2 : 1 + (i % 2))
    }
  }
}

/** (L2·5) Fosa Abisal: agua más oscura y motas bioluminiscentes que derivan (fórmulas del tiempo, sin estado). */
function drawAbyss(ctx: CanvasRenderingContext2D, time: number, width: number): void {
  ctx.fillStyle = ABYSS_SHADE
  ctx.fillRect(0, 0, width, GROUND_Y + 12)
  for (let i = 0; i < 18; i++) {
    const glow = Math.sin(time * 1.7 + i * 2.3)
    if (glow < -0.2) continue
    const x = ((i * 157 + Math.sin(time * 0.3 + i) * 40 + time * 4) % width + width) % width
    const y = 28 + ((i * 41) % 70) + Math.sin(time * 0.9 + i * 1.3) * 6
    ctx.fillStyle = i % 3 === 0 ? ABYSS_PINK_HALO : ABYSS_CYAN_HALO
    ctx.fillRect((x | 0) - 1, (y | 0) - 1, 3, 3)
    ctx.fillStyle = i % 3 === 0 ? '#f0abfc' : '#a5f3fc'
    ctx.fillRect(x | 0, y | 0, 1, 1)
  }
}

/** Casco de buceo: burbuja de cristal translúcida con brillo y collar de latón. */
function divingHelmet(): HTMLCanvasElement {
  const c = createCanvas(40, 40)
  const ctx = ctx2d(c)
  const cx = 20
  const cy = 19
  ctx.globalAlpha = 0.22
  oval(ctx, cx, cy, 16, 16, '#bae6fd')
  ctx.globalAlpha = 1
  for (let a = 0; a < Math.PI * 2; a += 0.04) px(ctx, Math.round(cx + Math.cos(a) * 17), Math.round(cy + Math.sin(a) * 17), '#e0f2fe')
  for (let a = Math.PI * 1.1; a < Math.PI * 1.45; a += 0.05) {
    px(ctx, Math.round(cx + Math.cos(a) * 13), Math.round(cy + Math.sin(a) * 13), '#ffffff')
    px(ctx, Math.round(cx + Math.cos(a) * 12), Math.round(cy + Math.sin(a) * 12), '#ffffff')
  }
  orect(ctx, cx - 11, cy + 15, 22, 4, '#d4a017')
  fill(ctx, cx - 10, cy + 16, 20, 1, '#fde68a')
  for (let x = cx - 8; x <= cx + 8; x += 4) px(ctx, x, cy + 17, '#92400e')
  return c
}

/** (19) Burbujas de estado 12x12: gota (sed), corazón (bienestar), nota (canto), rayo (tensión), zzz (sueño). */
function bakeBubbles(): Record<Exclude<BubbleId, 'none'>, HTMLCanvasElement> {
  const make = (draw: (c: CanvasRenderingContext2D) => void): HTMLCanvasElement => {
    const c = createCanvas(12, 12)
    const x = ctx2d(c)
    // Globo blanco con contorno y piquito.
    fill(x, 1, 0, 10, 10, OUTLINE)
    fill(x, 0, 1, 12, 8, OUTLINE)
    fill(x, 1, 1, 10, 8, '#f8fafc')
    fill(x, 2, 0, 8, 1, OUTLINE)
    fill(x, 5, 10, 2, 1, OUTLINE)
    fill(x, 5, 9, 2, 1, '#f8fafc')
    draw(x)
    return c
  }
  return {
    drop: make((x) => {
      fill(x, 5, 2, 2, 1, '#3b82f6')
      fill(x, 4, 3, 4, 3, '#3b82f6')
      fill(x, 5, 6, 2, 1, '#3b82f6')
      px(x, 5, 3, '#bfdbfe')
    }),
    heart: make((x) => {
      fill(x, 3, 3, 2, 1, '#ef4444')
      fill(x, 7, 3, 2, 1, '#ef4444')
      fill(x, 2, 4, 8, 2, '#ef4444')
      fill(x, 3, 6, 6, 1, '#ef4444')
      fill(x, 5, 7, 2, 1, '#ef4444')
      px(x, 3, 4, '#fecaca')
    }),
    note: make((x) => {
      fill(x, 6, 2, 1, 5, '#7c3aed')
      fill(x, 7, 2, 2, 1, '#7c3aed')
      fill(x, 4, 6, 3, 2, '#7c3aed')
    }),
    bolt: make((x) => {
      fill(x, 6, 2, 2, 2, '#f59e0b')
      fill(x, 4, 4, 4, 1, '#f59e0b')
      fill(x, 5, 5, 2, 2, '#f59e0b')
      px(x, 4, 7, '#f59e0b')
    }),
    zzz: make((x) => {
      fill(x, 3, 2, 4, 1, '#475569')
      px(x, 5, 3, '#475569')
      px(x, 4, 4, '#475569')
      fill(x, 3, 5, 4, 1, '#475569')
      fill(x, 7, 5, 2, 1, '#94a3b8')
      px(x, 8, 6, '#94a3b8')
      fill(x, 7, 7, 2, 1, '#94a3b8')
    }),
  }
}
