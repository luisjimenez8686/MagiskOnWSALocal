import { t, type TranslationKey } from '../i18n'
import { ATTACK, CARE, COMBAT, CREW_STAGE, DISTRICTS, FEEL, FIELD_PROPS, GROWTH, FLOATING_TEXT, GAME_HEIGHT, SMALL_SCENE, GROUND_Y, HIT_FLASH, HOVER_SPOT, JOURNEY, laneY, PETS, RAID, STRIKE, TURRET, VEHICLE_GAP, VOYAGE, LIMITS, PERSONA, SKY_FADE, SOFT_NIGHT, CLEAN_SHOT } from '../game/config'
import type { PetId } from '../game/crew/FieldCrew'
import type { SceneryMode } from '../game/Settings'
import type { GameEvent, Toast } from '../game/events/FxEvents'
import { FLYER_ALTITUDE, SWIM_ALTITUDE, type GameWorld } from '../game/GameWorld'
import { cubGap } from '../game/RescuePair'
import type { DayPhase } from '../game/world/DayNightSystem'
import { docked } from '../game/sanctuary/Barter'
import { drawFlake } from './FlakeArt'
import { IslandRenderer } from './IslandRenderer'
import { titleUp } from './LevelSign'
import { ISLE_GONE, SkyRenderer } from './sky/SkyRenderer'
import { HeliRenderer } from './vehicles/HeliRenderer'
import { JeepCrew } from './vehicles/JeepCrew'
import { wingFrame } from './wings'
import { chargeTime, nextHit, telegraphs, type TrailEvent } from '../game/ExpeditionSystem'
import { duoPartner, type WaveEventKind } from '../game/combat/WaveEvents'
import type { EnemyAffix } from '../game/combat/Combat'
import { NurserySystem } from '../game/park/Nursery'
import { SocialLife } from '../game/park/Social'
import { ParkSystem, type BubbleId, type GrowthStage } from '../game/ParkSystem'
import { SPECIALIST_COLOR, SPECIALIST_IDS, type SpecialistId } from '../game/SpecialistSystem'
import { SPECIES, vocalFamily, type SpeciesId } from '../game/speciesCatalog'
import { BaseCamp } from './base/BaseCamp'
import { FreePets } from './FreePets'
import { BackgroundRenderer } from './backgrounds/BackgroundRenderer'
import { ScapeScene } from './scape/ScapeScene'
import { parkScene, WILD_SCENE } from './backgrounds/biomeKit'
import { BIOMES, isSea } from '../game/world/biomes'
import { RECIPES } from './backgrounds/biomes'
import { FieldArt } from './FieldArt'
import { FieldVehicles, JEEP_REAR_WHEEL } from './FieldVehicles'
import { GroundTraces } from './GroundTraces'
import { ParkRenderer, type ParkExtras } from './ParkRenderer'
import { SanctuaryRenderer } from './SanctuaryRenderer'
import { SceneLight } from './SceneLight'
import { renderPostcard } from './Postcard'
import { dinoSheets, strikeSheet } from './sprites/HdDinosaurs'
import { variantSheet, variantStrike } from './sprites/DinoVariants'
import { toScreen, viewWidth } from './screen'
import { fill, oval } from './sprites/hdDraw'
import { createCanvas, ctx2d, px } from './sprites/pixelArt'
import { iconCanvas } from './IconArt'
import { clipPool, wadeRipples } from './PoolArt'
import { drawPuddle } from './PuddleArt'
import { LAB_CLOCK_X, LAB_CLOCK_Y, LAB_EGG_X } from './park/LabHouse'
import { MINI_H, MiniStrip } from './MiniStrip'
import { CLOCK_W, SceneClock, type ClockMount } from './SceneClock'
import { rocking, setSoft, soft } from './softLight'
import { STRIP_HEIGHTS } from '../../shared/ipc'
import { setCrest } from './Crest'
import type { ParkCard } from '../game/ParkVisitCodec'
import { SceneFade } from './SceneFade'
import { SeaVoyageRenderer } from './voyage/SeaVoyageRenderer'
import { PhenomenaRenderer } from './PhenomenaRenderer'
import { circleDepth, drawButtStar, drawFallingLeaves, drawRainOnBack, drawShelterDrips, WalkerPoseView } from './ParkScenes'
import { drawAlphaHalo, drawAlphaMotes, drawCrystalGlow, drawCrystalSparks } from './AlphaAura'
import { drawNightHalo, haloOf } from './NightHalo'
import { EnemyStrike, StrikeBursts } from './EnemyStrike'
import { ProjectilePool } from './ProjectilePool'
import { CareArt } from './CareArt'
import { CribArt } from './park/CribArt'
import { FairArt } from './park/FairArt'
import { MealArt } from './park/MealArt'
import { GestureArt } from './park/GestureArt'
import { ammoniteArt, curiousGlint, digArt, FLY, flyStrip, moodArt, nestArt, seaNestArt, seaTrackArt, trackArt } from './TrailArt'
import { SafariRenderer } from './SafariRenderer'
import { OUTLINE } from './sprites/sheet'
import { calfLeft, feverLeft, TacticalArt } from './TacticalArt'
import { kitOf } from './people/kits'
import { DINO_STEPS } from './sprites/dinoTurn'
import { dinoTurns, pastFront, Turns, turnSeconds, turnStep } from './turning'
import { EMOTE_SECS, EMOTE_WAIT } from './people/emotes'
import { SpecialistSheets } from './people/SpecialistSheets'
import { MineRenderer, SURFACE_GONE } from './mine/MineRenderer'
import { CrewRenderer, crewLook, LAMP_Y, lampDrop, type CrewLook } from './CrewRenderer'
import { EmergencyRenderer } from './EmergencyRenderer'
import { Silhouettes } from './Silhouettes'
import { lookFrom } from './groundRow'
import { HerdRenderer } from './HerdRenderer'
import { SpillRenderer } from './SpillArt'
import { StalkRenderer } from './StalkRenderer'
import { StationRenderer } from './StationRenderer'
import { NightLifeRenderer } from './NightLifeRenderer'
import { WatchLights } from './WatchLights'
import { TerrainRenderer } from './TerrainRenderer'
import { BiomeLifeRenderer } from './BiomeLifeRenderer'
import { WeatherRenderer } from './WeatherRenderer'

/** (L3·42) Fotograma congelado y su sujeto (centro en px de la franja). */
export interface CleanFrame {
  canvas: HTMLCanvasElement
  species: SpeciesId
  x: number
  y: number
}
/** (F5·43) Claves de diálogo precalculadas (sin componer cadenas por frame). */
/** (L4·13) Diálogos a dúo de la Bio-Ingeniera con el Guardabosques y el Paleontólogo. */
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
const TOAST_W_SMALL = 206
/** El radar queda a la izquierda de la columna de avisos (232 px y sus márgenes) o, en una ventana pequeña, en su esquina. */
const RADAR_RIGHT = 280
const RADAR_RIGHT_SMALL = 38
/** Px en los que la escena se desvanece por los lados que dan al escritorio. */
const EDGE_FADE = 14
/** Fila de los avisos centrados (pausa visual y descanso). */
const NOTICE_Y = 28
/** Segundos que se ve el aviso de descanso. */
const NOTICE_TIME = 14
/** s en los que se desvanece (o vuelve) la vegetación más cercana al ir en el vehículo. */
const NEAR_FADE = 0.9
/** (L5·71) Dónde cuelga el reloj, en parte del ancho: a la derecha del equipo; en el Safari y en la travesía, lejos de su vehículo. */
const CLOCK_AT = 0.42
const CLOCK_TOUR = 0.64
const CLOCK_SAIL = 0.86
/** Milisegundos por fotograma para pintar la isla a la que se llega (a la vista está la escena anterior). */
const ARRIVAL_MS = 26
/** Texto de un aviso y su ancho, medido una sola vez. */
interface Caption {
  text: string
  width: number
}
/** (L4) Duración del cartel de oleada y del destello del Domo (s), y margen del Domo a cada lado (px). */
const WAVE_BANNER = 2.8
const DOME_FLASH = 0.45
const DOME_PAD = 40
/** Renglones de texto de un aviso y su alto (px). */
const TOAST_LINES = 3
const TOAST_LINE_H = 9
const SEASON_LOOK: Readonly<Record<GameWorld['season'], { veil: string; a: string; b: string }>> = {
  spring: { veil: 'rgba(244,114,182,0.035)', a: '#fbcfe8', b: '#f9a8d4' },
  summer: { veil: 'rgba(250,204,21,0.03)', a: '#ecfccb', b: '#d9f99d' },
  autumn: { veil: 'rgba(234,88,12,0.06)', a: '#f59e0b', b: '#c2410c' },
  winter: { veil: 'rgba(226,232,240,0.07)', a: '#ffffff', b: '#e2e8f0' },
}
const ABYSS_SHADE = 'rgba(2,6,23,0.38)'
const ABYSS_CYAN_HALO = 'rgba(34,211,238,0.30)'
const ABYSS_PINK_HALO = 'rgba(232,121,249,0.28)'
/** Altura del centro de un volador al rozar el suelo en su zambullida (px). */
const STRIKE_SKIM = 24
/** Sitio para los dos iconos de afinidad a los lados del rótulo de la barra (px). */
const AFFINITY_ROOM = 42
/** (L5·23) Px que ha de haber de la madre a su cría para que cada una tenga su barra. */
const CUB_BAR = 52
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
/** Lo que se deja bajo el HUD o la barra de recorrido para que quepa una letra. */
const FLOAT_ROOM = 12
/** A partir de cuántas letras un texto flotante es una frase, y lo que ocupa cada una de alto (px). */
const FLOAT_PHRASE = 5
const FLOAT_LINE = 12
/** Ancho de una letra (px): la tipografía es de ancho fijo, así que no hace falta medir cada frase para saber si cabe. */
const FLOAT_GLYPH = { big: 6, small: 5.4 } as const
/** Ancho que puede ocupar la barra de recorrido en la esquina derecha (px). */
const NAV_ROOM = 420
/** Lo que asoma el equipo (vehículo incluido) por fuera de su encuadre: más lejos ya no se dibuja. */
const TEAM_REACH = 300
/** Asientos de atrás del todoterreno: x de cada quien desde su borde izquierdo, del fondo al más cercano. */

/**
 * Dibuja el estado del juego. SOLO lee el mundo (nunca lo muta) y no asigna memoria por frame:
 * hojas horneadas al arrancar o vía caché, posiciones calculadas y textos ya creados por la lógica.
 * La sacudida se aplica con ctx.translate() sobre el mundo (los avisos no tiemblan).
 */
/** (L2·39) Color del aura de Concentración de Campo. */
const FLOW_AURA = '#f59e0b'

/** Mariposas a la vez en pantalla. */
const FLIES = 9

/** Colores de la hoja que cae en el Bosque Dorado. */
const LEAF_FALL = ['#f8d24a', '#e9a62c', '#f2c23a', '#d8702c', '#c8452e'] as const

export class Renderer {
  private readonly bg = new BackgroundRenderer()
  /** El paisaje de la isla de Expedición. */
  private readonly scape = new ScapeScene()
  /** Hora con la que se ve la escena: la del juego, pero no cambia hasta que su paisaje está pintado (en la isla, a mitad del fundido). */
  private landPhase: DayPhase = 'day'
  /** (L5·39) Cuánta noche hay en el parque (0–1): los halos se encienden y se apagan poco a poco. */
  private dusky = 0
  private duskyAt = -1
  private inPark = false
  /** Recorrido en Rover que se vio en el último fotograma: −1 ninguno, 0 el de casa, n la visita n. */
  private toured = -1
  private drawn = false
  private readonly weather = new WeatherRenderer()
  private readonly night = new NightLifeRenderer()
  private readonly watch = new WatchLights()
  /** (L4·29) Vida ambiental y fenómenos nocturnos de las islas exteriores. */
  private readonly life = new BiomeLifeRenderer()
  private readonly terrain = new TerrainRenderer()
  /** (L3·17–21) Santuario profundo: Museo, tren, puestos, Cúpula. */
  private readonly sanct = new SanctuaryRenderer()
  private readonly park = new ParkRenderer(this.sanct)
  private readonly parkHow = { still: false, ground: false, sync: false }
  private readonly parkExt: ParkExtras = { museumMask: 0, festival: null, dome: false, harsh: false, decor: 0, tech: 0, docked: true, style: 'timber' }
  private readonly dolls = new SpecialistSheets(18)
  private readonly light = new SceneLight()
  private readonly turns = new Turns()
  /** Lo que está clavado en la isla: parajes, embarcadero, guaridas, carteles y manadas. */
  private readonly island = new IslandRenderer(this.light)
  /** Mariposas del parque, una tira por color. */
  private readonly flies = [flyStrip('#ff9a2a', '#fff0b0'), flyStrip('#4aa8ff', '#e0f8ff'), flyStrip('#ffe25a', '#ffffff'), flyStrip('#ff7ab0', '#ffe8f4')]
  private readonly field = new FieldArt(this.light)
  private readonly vehicles = new FieldVehicles(this.light)
  /** El campamento donde el equipo descansa mientras nadie usa la computadora. */
  private readonly pets = new FreePets(this.light)
  private readonly base = new BaseCamp(this.light, this.dolls)
  /** Borde derecho del HUD en px de la franja (lo mide main.ts). */
  hudRight = 0
  /** Hasta dónde bajan el HUD y la barra de recorrido (0 = no hay barra), en px de la franja: dependen de la escala de la interfaz. */
  hudBottom = 24
  navBottom = 0
  /** Lados de la ventana que dan al escritorio: por ahí la escena se desvanece. */
  fadeLeft = false
  fadeRight = false
  private readonly edge: HTMLCanvasElement = edgeFade()
  /** Renglones ya cortados de cada aviso. */
  private readonly toastCache = new WeakMap<Toast, readonly string[]>()
  /** Altura a la que se ha dibujado cada texto flotante en este fotograma. */
  private readonly floatY = new Float32Array(LIMITS.floatingTexts)
  private readonly eyeLabel: Caption = { text: '', width: 0 }
  private readonly restLabel: Caption = { text: '', width: 0 }
  private readonly careLabel: Caption = { text: '', width: 0 }
  /** (L4·87) De descanso: sin barras de energía ni linternas. */
  private readonly breakLook: CrewLook = { ...crewLook(), bars: false }
  private restSeen = 0
  private atCamp = false
  /** Hora con la que ya está preparada la escena que se verá al volver del campamento. */
  private backPhase: DayPhase | null = null
  private readonly shots = new ProjectilePool()
  /** (L4·41) Ataque en curso del enemigo y del segundo Jefe del Dúo, y lo que levantan sus golpes. */
  private readonly strike = new EnemyStrike()
  private readonly twinStrike = new EnemyStrike()
  private readonly bursts = new StrikeBursts()
  /** (L4·44) Postura de las escenas del Parque (reutilizada). */
  private readonly walkerPose = new WalkerPoseView()
  private readonly fade = new SceneFade()
  private readonly sea: SeaVoyageRenderer
  private readonly wonders: PhenomenaRenderer
  private readonly voyageLabel: Caption = { text: '', width: 0 }
  private voyageHint = 0
  private readonly safari = new SafariRenderer()
  /** (19) Burbujas de estado 12x12 horneadas una vez. */
  private readonly bubbles: Readonly<Record<Exclude<BubbleId, 'none'>, HTMLCanvasElement>> = {
    drop: moodArt('drop'), heart: moodArt('heart'), note: moodArt('note'), bolt: moodArt('bolt'), zzz: moodArt('zzz'),
    friend: moodArt('friend'), rival: moodArt('rival'), wary: moodArt('wary'), curious: moodArt('curious'), flash: moodArt('flash'),
  }
  /** (L2·16) Insignia dorada del Favorito (horneada una vez). */
  private readonly favBadge: HTMLCanvasElement = favBadge()
  /** (Extra·5) Lo que piden los animales y las escenas de cuidado. */
  private readonly care = new CareArt()
  private readonly gestures = new GestureArt()
  private readonly crib = new CribArt(this.light, this.dolls)
  private readonly meals = new MealArt(this.light)
  private readonly fair = new FairArt(this.light)
  /** (L2·21) Destello suave 16x16 de la ventana curiosa (Calma Perfecta). */
  private readonly curiousGlint: HTMLCanvasElement = curiousGlint()
  private readonly flash = new Silhouettes()
  /** Centro vertical del enemigo actual (para apuntar los proyectiles). */
  private enemyY = GROUND_Y - 30
  private readonly icons: { track: HTMLCanvasElement; nest: HTMLCanvasElement; seaNest: HTMLCanvasElement; fossil: HTMLCanvasElement; amber: HTMLCanvasElement; bubbles: HTMLCanvasElement; ammonite: HTMLCanvasElement }
  /** Temporizador visual de celebración del equipo (estado de presentación, no de juego). */
  private cheer = 0
  private party = 0
  /** (L5·65) s desde el último Hito Apex resuelto a la vista (−1 = ya pasó). */
  private mastery = -1
  private bossBanner = 0
  /** Título y nombre del cartel del Jefe (o del Dúo), compuestos una vez al aparecer. */
  private bossTitle = ''
  private bossName = ''
  private bossField = false
  /** (L4·4/7) Cartel del evento de oleada o de la Fiebre de Ámbar. */
  private waveBanner = 0
  /** En una ventana pequeña el cartel ocupa el sitio de los avisos: mientras está puesto, estos se retiran y esperan. */
  signUp = false
  private toastA = 1
  private waveKind: WaveEventKind | 'fever' | 'pair' = 'guard'
  private waveW = 0
  /** (L4·8) Destello azul del Domo de Emergencia. */
  private domeFlash = 0
  /** Cuánto se ve la vegetación que pasa por delante de todo (0–1). */
  private nearby = 1
  private readonly tactical = new TacticalArt()
  private readonly crew = new CrewRenderer(this.light, this.dolls, this.shots, this.flash)
  private readonly crewView = crewLook()
  /** La mina de cada isla: la bocamina y todo lo de abajo. */
  private readonly mine = new MineRenderer(this.crew, this.light, this.dolls)
  private readonly sky = new SkyRenderer(this.crew, this.dolls, new HeliRenderer(this.light, this.dolls), this.light)
  private readonly alarm = new EmergencyRenderer(this.light, this.vehicles, new JeepCrew(this.light, this.dolls), this.crew, this.shots, this.bursts, this.tactical, this.flash)
  /** Yacimientos, safaris y rescates de la expedición de campo. */
  private readonly stations = new StationRenderer(this.light)
  private readonly stalk = new StalkRenderer(this.light)
  private readonly spill = new SpillRenderer(this.light)
  private readonly herd = new HerdRenderer(this.light, this.stations)
  private bossSeen = false
  private bossRound = 0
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
  /** (L3·42/50) Fotograma limpio: sin avisos, cifras flotantes, barras ni sacudida. */
  private clean = false
  /** (L5·95) Fotograma limpio de lo que hay en escena, también en el campamento y en la travesía (que las fotos no muestran). */
  private staged = false
  /** (L3·50) Avisos en la franja (el Modo Captura los apaga). */
  notices = true
  /** (L5·71) Cartelito con la hora: en la fachada del Laboratorio y, cuando no se ve, colgado del cielo. */
  private readonly sign = new SceneClock()
  private readonly ribbon = new MiniStrip()
  /** (L5·78) Dónde está el cursor (px de la escena; x < 0 = no hay claro) y cuánto se ha abierto el claro. */
  private spotX = -1
  private spotY = 0
  private spotA = 0
  private spotOn = false
  private readonly spotArt = spotArt()

  constructor() {
    this.sea = new SeaVoyageRenderer(this.light, this.dolls)
    this.wonders = new PhenomenaRenderer(this.light)
    this.bg.behind = this.scape.behind = this.wonders.behind
    this.icons = { track: trackArt(), nest: nestArt(), seaNest: seaNestArt(), fossil: digArt(false), amber: digArt(true), bubbles: seaTrackArt(), ammonite: ammoniteArt() }
  }

  /** Eventos de presentación (los vacía main.ts cada frame). */
  onEvent(e: GameEvent): void {
    if (e.type === 'rescue' || e.type === 'complete' || e.type === 'skeletonDone' || e.type === 'hatch') this.cheer = 1.6
    // El equipo entero solo salta por algo grande; de lo de cada día se alegra quien lo ha hecho (`CrewStage`).
    if (e.type === 'complete' || e.type === 'skeletonDone' || e.type === 'hatch') this.party = 2.7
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

  /** (L5·78) El cursor pasa por una zona vacía de la franja, en px de la escena; null = no hay que abrir ningún claro. */
  spot(x: number | null, y = 0): void {
    this.spotOn = x !== null
    if (x === null) return
    this.spotX = x
    this.spotY = y
  }

  /** (L5·76) Tamaño al que se ve quien pasea por la cinta, respecto del Parque, y medio largo suyo. */
  get miniStar(): { readonly scale: number; readonly reach: number } {
    return this.ribbon
  }

  /** (L5·76) La cinta mínima: dibuja en los píxeles del lienzo, sin escena ni avisos. */
  drawMini(ctx: CanvasRenderingContext2D, w: GameWorld): void {
    const dt = Math.max(0, Math.min(0.1, w.time - this.lastTime))
    this.lastTime = w.time
    this.shutter = this.sonar = this.crack = this.waveBanner = this.bossBanner = this.domeFlash = 0
    this.signUp = false
    setSoft(w.softLight, w.still)
    ctx.setTransform(1, 0, 0, 1, 0, 0)
    ctx.imageSmoothingEnabled = false
    this.light.set(w.dayNight.phase, 1)
    const { width } = ctx.canvas
    this.ribbon.draw(ctx, w, this.light, width)
    this.veil(ctx, width, MINI_H, dt, MINI_H / STRIP_HEIGHTS.mini)
  }

  /**
   * Lo último antes de los avisos: (L5·75) la penumbra de la noche de oficina, solo sobre lo ya pintado, y (L5·78) el claro
   * alrededor del cursor. `k`: px del lienzo por cada uno de los del claro.
   */
  private veil(ctx: CanvasRenderingContext2D, width: number, height: number, dt: number, k = 1): void {
    if (soft.on) {
      ctx.globalCompositeOperation = 'source-atop'
      ctx.globalAlpha = SOFT_NIGHT.shade
      ctx.fillStyle = '#0b1220'
      ctx.fillRect(0, 0, width, height)
    }
    this.spotA = Math.max(0, Math.min(1, this.spotA + ((this.spotOn ? dt : -dt) / HOVER_SPOT.seconds)))
    if (this.spotA > 0 && this.spotX >= 0) {
      const r = HOVER_SPOT.radius * k
      ctx.globalCompositeOperation = 'destination-out'
      ctx.globalAlpha = (1 - HOVER_SPOT.rest) * this.spotA * this.spotA * (3 - 2 * this.spotA)
      ctx.drawImage(this.spotArt, Math.round(this.spotX - r), Math.round(this.spotY - r), r * 2, r * 2)
    }
    ctx.globalAlpha = 1
    ctx.globalCompositeOperation = 'source-over'
  }

  /** (L5·71) El reloj colgado del cielo: se aparta cuando un cartel o un aviso ocupan su sitio, y con la fachada a la vista. */
  private hangClock(ctx: CanvasRenderingContext2D, w: GameWorld, width: number, mount: ClockMount, free = true, at = CLOCK_AT): void {
    if (this.clean) return
    const busy = this.waveBanner > 0 || this.bossBanner > 0 || w.eyeBreak.active || w.breakCare.tip !== null
    this.sign.step(w.time, w.settings.sceneClock && free && !busy)
    const small = width < SMALL_SCENE
    const under = Math.ceil(Math.max(this.hudBottom, this.navBottom))
    this.sign.draw(ctx, w, this.light, mount, Math.round(width * (small ? 0.5 : at)), Math.max(SKY_FADE + (mount === 'blimp' ? 2 : 10), small ? under + 1 : 0))
  }

  /** Qué lo sostiene en la isla: un dirigible o, bajo el agua, dos cuerdas desde la superficie. */
  private static mountOf(sea: boolean): ClockMount {
    return sea ? 'rope' : 'blimp'
  }

  draw(ctx: CanvasRenderingContext2D, w: GameWorld): void {
    const width = viewWidth(ctx)
    const dt = Math.max(0, Math.min(0.1, w.time - this.lastTime))
    this.lastTime = w.time
    setSoft(w.softLight && !this.clean, w.still)
    this.dolls.frame()
    this.dolls.hurt = w.risk.state.hurt
    if (this.cheer > 0) this.cheer -= dt
    if (this.party > 0) this.party -= dt
    const won = w.expedition.event
    if (this.mastery >= 0) this.mastery = this.mastery + dt > EMOTE_SECS + EMOTE_WAIT ? -1 : this.mastery + dt
    else if (w.expedition.hasEvent && won.active && won.boss && won.subdue >= 0) this.mastery = 0
    if (this.bossBanner > 0) this.bossBanner = Math.max(0, this.bossBanner - dt)
    if (this.waveBanner > 0) this.waveBanner = Math.max(0, this.waveBanner - dt)
    this.toastA = Math.max(0, Math.min(1, this.toastA + (this.signUp ? -dt : dt) * 5))
    this.signUp = false
    if (this.domeFlash > 0) this.domeFlash = Math.max(0, this.domeFlash - dt)
    if (this.shutter > 0) this.shutter = Math.max(0, this.shutter - dt)
    if (this.sonar > 0) this.sonar = Math.max(0, this.sonar - dt)
    if (this.crack > 0) this.crack = Math.max(0, this.crack - dt * 1.4)
    const s = w.settings
    // (F6·45) Modo Foco: solo suelo y personajes (sin cielo, clima, ambiente ni diálogos).
    const focus = s.viewMode === 'focus'
    const scenery0 = focus ? 'ground' : s.sceneryMode
    const weatherOn = s.weatherEnabled && !focus
    const air = weatherOn && !w.lowPower
    this.weather.light = w.lowPower
    toScreen(ctx)
    // (L4·46 y 48) Pintura y emblema: solo comparan y, si cambiaron, invalidan lo horneado.
    setCrest(w.crest)
    this.vehicles.dress(w.livery.paint)
    this.safari.dress(w.livery.paint)
    const clock = w.dayNight.phase
    // Hasta que el campamento está pintado se queda la escena en la que estaban, quieta.
    const resting = w.campShown && (!this.clean || this.staged) && (this.atCamp || this.bg.warm('park', clock, WILD_SCENE)) && this.base.prepare(w, width, clock)
    // El campamento tiene la hora del reloj; el campo, la suya (de guardia nocturna siempre es de noche).
    let phase = resting ? clock : w.scenePhase
    this.atCamp = resting
    // (L5·3) En el mar entre dos islas: hasta que el barco está pintado se queda la isla de la que se sale.
    const sailing = !resting && w.voyage.on && (!this.clean || this.staged)
    if (sailing && !this.sea.prepare(w, phase)) return
    this.wonders.set(this.clean || w.lowPower ? null : w.phenomena, phase, w.time, w.settings.sceneryOpacity)
    // Al llegar a otra isla se queda la escena de antes, quieta, hasta que su paisaje está pintado.
    if (!resting && !sailing && w.mode === 'expedition' && !this.scape.ready(w.expedition.biome, phase, this.drawn && !this.clean ? ARRIVAL_MS : Infinity)) return
    // Y hasta que el equipo tiene puesta la ropa del sitio (a la primera isla ya se llega vestido).
    if (!resting && !sailing && w.mode === 'expedition' && this.drawn && !this.clean && !w.mineVisit.below && !w.skyVisit.above && !this.dolls.dress(w, kitOf(w.expedition.biome))) return
    this.drawn = true
    const tour = resting || !w.tourShown ? -1 : w.visit.on ? w.visit.count : 0
    // (L5·8) De visita a otra Reserva: la escena de antes espera a que la nueva esté pintada.
    if (tour >= 0 && tour !== this.toured && !this.clean && !this.safari.prepare(w, phase, width)) return
    this.toured = tour
    const inPark = !resting && w.mode === 'park' && !w.tourShown
    if (!resting && !sailing && w.mode === 'expedition') this.landPhase = this.scape.shown(w.expedition.biome, phase)
    else {
      if (!inPark || !this.inPark || this.clean || phase === this.landPhase || this.bg.warm('park', phase, parkScene(w.park.state.level, w.park.state.clinic))) this.landPhase = phase
      phase = this.landPhase
    }
    this.inPark = inPark
    if (!this.clean) this.fade.before(ctx, w, dt, resting || sailing ? phase : this.landPhase, resting, sailing)
    ctx.clearRect(0, 0, width, GAME_HEIGHT)
    if (resting) {
      this.drawBase(ctx, w, width, scenery0, dt)
      return
    }
    if (sailing) {
      this.drawVoyage(ctx, w, width, phase, scenery0, dt)
      return
    }
    if (!w.campShown) {
      this.restSeen = 0
      this.backPhase = null
    }
    if (s.screenShake && !w.still && !this.clean) ctx.translate(w.shake.offsetX, w.shake.offsetY + this.footstep(w))
    const scenery = s.sceneryOpacity
    this.light.set(this.landPhase, w.mode === 'expedition' ? RECIPES[w.expedition.biome].grade ?? 1 : 1)
    if (w.mode === 'expedition') {
      this.mine.warmUp(w, width)
      this.sky.warmUp(w, width)
      if (w.skyVisit.above) {
        const v = w.skyVisit
        const bare = scenery0 !== 'full'
        this.light.set(phase, 1)
        this.sky.drawBack(ctx, w, width, scenery, bare)
        // La isla se queda abajo mientras sube el helicóptero, hasta que se pierde de vista.
        if (v.sink < ISLE_GONE) {
          this.light.set(this.landPhase, RECIPES[w.expedition.biome].grade ?? 1)
          ctx.save()
          ctx.beginPath()
          ctx.rect(0, v.sink, width, GAME_HEIGHT)
          ctx.clip()
          ctx.translate(0, v.sink)
          this.drawSurface(ctx, w, width, w.view.px + v.view.px + Math.round(w.skyPad), dt)
          ctx.restore()
          this.light.set(phase, 1)
        }
        this.sky.drawRows(ctx, w, width, scenery, bare)
        this.hangClock(ctx, w, width, 'blimp', !(v.phase === 'work' && titleUp(v.here)))
        this.sky.drawFront(ctx, w, width, scenery, bare, this.clean)
      } else if (!w.mineVisit.below) this.drawSurface(ctx, w, width, w.view.px, dt)
      else {
        const v = w.mineVisit.view
        // La superficie sube y se pierde por arriba mientras baja la jaula; después solo queda el subsuelo.
        if (v.py < SURFACE_GONE) {
          ctx.save()
          ctx.beginPath()
          ctx.rect(0, -v.py, width, GAME_HEIGHT)
          ctx.clip()
          ctx.translate(0, -v.py)
          this.drawSurface(ctx, w, width, w.view.px + v.px + Math.round(w.mineMouth), dt)
          ctx.restore()
        }
        this.mine.draw(ctx, w, width, scenery, this.clean)
        this.hangClock(ctx, w, width, 'rope', !(w.mineVisit.phase === 'work' && titleUp(w.mineVisit.here)))
      }
    } else if (w.tourShown) {
      this.safari.draw(ctx, w, this.dolls, phase, this.bubbles.heart, this.sanct)
      if (weatherOn) this.weather.draw(ctx, w.weather.kind, w.time, width, scenery)
      this.hangClock(ctx, w, width, Renderer.mountOf(w.tour.env === 'aquatic' && w.tour.phase !== 'drive'), true, CLOCK_TOUR)
      if (air && w.tour.env !== 'aquatic') this.weather.ambience(ctx, null, w.weather.kind, phase, w.time, width, scenery)
      const inc = w.visit.on ? null : w.park.incident
      if (inc) this.park.drawIncident(ctx, inc.x, w.time, inc.time)
    } else {
      const cam = w.park.camera.px
      // La isla a la que se saldrá se prepara a ratos, para que ir de expedición sea inmediato.
      if (!w.lowPower && !this.clean && this.bg.settled) this.scape.warm(w.expedition.biome, phase)
      this.bg.draw(ctx, 'park', phase, cam, width, scenery0, scenery, parkScene(w.park.state.level, w.park.state.clinic), w.time, w.lowPower)
      this.sanct.drawTrain(ctx, w, phase)
      const ext = this.parkExt
      ext.museumMask = w.museumMask
      ext.festival = w.festival
      ext.dome = w.park.state.dome
      ext.harsh = w.harshWeather
      ext.decor = w.endgame.shop.decor
      ext.tech = w.techMask
      ext.docked = docked(w.works.barter)
      ext.style = w.livery.style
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
        this.field.drawTour(ctx, w.park.guide)
        this.field.drawInspectors(ctx, w.inspection)
      }
      const fair = how.ground ? 0 : w.park.openLevel
      this.fair.garlands(ctx, cam, width, w.lowPower ? 0 : w.time, fair)
      this.park.layer(ctx, 1)
      if (w.park.state.viewpoint && !how.ground) this.field.drawFlash(ctx, w.park)
      if (w.park.state.clinic && !how.ground) this.field.drawPennants(ctx, w.park, w.time)
      if (!how.ground) this.field.drawFeasts(ctx, w.park, w.time)
      this.park.drawDome(ctx)
      this.park.drawIncubator(ctx, w.incubator, w.lab.resonating)
      if (weatherOn) {
        ctx.translate(cam, 0)
        this.weather.draw(ctx, w.weather.kind, w.time, width, scenery)
        ctx.translate(-cam, 0)
      }
      if (s.sceneClock || this.sign.shown) {
        // En la fachada del Laboratorio mientras se vea entera; si no, en el cielo.
        const near = LAB_CLOCK_X + CLOCK_W > cam && LAB_CLOCK_X - CLOCK_W < cam + width && !how.ground
        if (near && s.sceneClock && !this.clean) this.sign.wall(ctx, w, this.light, LAB_CLOCK_X, LAB_CLOCK_Y)
        ctx.translate(cam, 0)
        this.hangClock(ctx, w, width, 'blimp', !(near && LAB_CLOCK_X - CLOCK_W / 2 >= cam && LAB_CLOCK_X + CLOCK_W / 2 <= cam + width))
        ctx.translate(-cam, 0)
      }
      this.meals.draw(ctx, w.park, w.time)
      this.drawPark(ctx, w)
      this.pets.drawPlaza(ctx, w, w.lowPower ? 0 : w.time)
      this.drawBreakTeam(ctx, w)
      this.alarm.draw(ctx, w, false, this.clean)
      this.park.drawSplashes(ctx)
      this.park.layer(ctx, 2)
      this.drawParkMarks(ctx, w)
      this.alarm.draw(ctx, w, true, this.clean)
      ctx.translate(cam, 0)
      if (air) this.weather.ambience(ctx, null, w.weather.kind, phase, w.time, width, scenery)
      if (air && !w.lowPower) this.fair.confetti(ctx, width, w.time, fair)
      this.park.drawFade(ctx, w.park)
    }
    if (this.crack > 0 && w.mode === 'park' && !w.visit.on) this.drawEggCrack(ctx, w.parkX(LAB_EGG_X), GROUND_Y - 30)
    // Bajo el agua de la laguna del Safari no vuelan mariposas ni caen hojas.
    const sunk = w.tourShown && w.tour.env === 'aquatic' && w.tour.phase !== 'drive'
    if (w.mode === 'park' && s.seasonalPark && !focus && !sunk) drawSeason(ctx, w, width)
    if (!focus && !w.lowPower && !sunk && !(w.mode === 'expedition' && (w.mineVisit.below || w.skyVisit.above))) this.drawAmbient(ctx, w)
    // Lo que pasa mientras tanto en casa no se ve desde la Reserva visitada.
    if (!w.visit.on) {
      this.drawParticles(ctx, w)
      if (!this.clean) this.drawFloats(ctx, w)
    }
    toScreen(ctx)
    if (this.clean) return
    this.fade.after(ctx)
    this.drawEdges(ctx, width)
    // Flash del obturador: toda la franja, sin sacudida.
    if (this.shutter > 0) {
      ctx.globalAlpha = soft.flash * FEEL.shutterAlpha * (this.shutter / FEEL.shutterSeconds)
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
    this.veil(ctx, width, GAME_HEIGHT, dt)
    if (this.notices) this.drawToasts(ctx, w, width)
    if (w.eyeBreak.active) this.drawEyeBreak(ctx, w, width)
    else if (w.breakCare.tip !== null) this.drawNotice(ctx, width, w.breakCare.tip === 'water' ? 'water' : 'stretch', t(`care.${w.breakCare.tip}`), this.careLabel, w.breakCare.alpha)
  }

  /** (L4·87) El equipo, de descanso en la plaza de entrada mientras dura la pausa del Pomodoro. */
  private drawBreakTeam(ctx: CanvasRenderingContext2D, w: GameWorld): void {
    const b = w.breakTeam
    if (!b.on) return
    const o = this.breakLook
    o.alpha = b.alpha
    this.crew.draw(ctx, w, b.cast, o, true)
    this.crew.draw(ctx, w, b.cast, o, false)
  }

  /**
   * La isla y lo que pasa en ella. Lo que se mira puede estar apartado del equipo: `off` px; todo lo del suelo se dibuja
   * en las coordenadas del equipo.
   */
  private drawSurface(ctx: CanvasRenderingContext2D, w: GameWorld, width: number, off: number, dt: number): void {
    const s = w.settings
    const focus = s.viewMode === 'focus'
    const scenery0 = focus ? 'ground' : s.sceneryMode
    const scenery = s.sceneryOpacity
    const weatherOn = s.weatherEnabled && !focus
    const air = weatherOn && !w.lowPower
    const phase = this.landPhase
    this.island.phase = phase
    const away = w.mineVisit.below || w.skyVisit.above
    const exp = w.expedition
    const right = width + off
    const at = exp.distance + off
    this.scape.draw(ctx, exp.island, w.scenePhase, at, width, scenery0, scenery, w.time, w.lowPower)
    if (!focus) this.night.drawBack(ctx, exp.biome, phase, w.time, at, width)
    if (!focus && scenery0 === 'full') this.life.drawBack(ctx, exp.biome, phase, w.time, at, width)
    if (w.abyss) drawAbyss(ctx, w.time, width)
    ctx.translate(-off, 0)
    if (!focus && scenery0 === 'full') this.island.drawScenery(ctx, w, off, right, scenery)
    this.terrain.draw(ctx, w.terrain.spots, exp.biome, w.time, phase, off, right)
    this.wonders.ground(ctx, exp.distance, off, right)
    this.drawTraces(ctx, w, off, right)
    this.stations.step(exp, dt)
    this.stalk.step(w, dt, right)
    this.island.drawPlaces(ctx, w, off, right)
    ctx.translate(off, 0)
    if (weatherOn) this.weather.draw(ctx, w.weather.kind, w.time, width, scenery, phase)
    if (!away) this.hangClock(ctx, w, width, Renderer.mountOf(isSea(exp.biome)))
    // El equipo solo se dibuja si puede asomar algo suyo.
    const near = Math.abs(off) < width + TEAM_REACH
    // El polvo, las esporas o la corriente de la estación son de donde trabajan: se disipan al apartar la vista.
    const here = Math.max(0, 1 - Math.abs(off) / (width * 0.7))
    if (here > 0) this.stations.drawHazardBack(ctx, exp, w.time, width, here)
    ctx.translate(-off, 0)
    this.island.drawGone(ctx, w)
    const pit = !focus && scenery0 === 'full' && exp.islandA > 0 ? this.island.pit(off, right) : null
    if (pit !== null || w.mineVisit.on) this.mine.drawMouth(ctx, w, w.mineVisit.on ? Math.round(w.mineMouth) : (pit ?? 0), exp.islandA)
    const pad = !focus && scenery0 === 'full' && exp.islandA > 0 ? this.island.helipad(off, right) : null
    if (pad !== null || w.skyVisit.on) this.sky.drawParked(ctx, w, w.skyVisit.on ? Math.round(w.skyPad) : (pad ?? 0), w.skyVisit.on ? 1 : exp.islandA)
    // (L5·27) Faroles de la guardia nocturna: la estaca, detrás del equipo; su resplandor, por delante.
    this.watch.step(w, phase === 'night' && !focus)
    this.watch.drawBack(ctx, w, this.light, off, right)
    if (near) this.drawExpedition(ctx, w, off, right)
    this.watch.drawFront(ctx, w, off, right)
    ctx.translate(off, 0)
    if (this.domeFlash > 0) {
      ctx.globalAlpha = (this.domeFlash / DOME_FLASH) * 0.32
      fill(ctx, 0, 0, width, GAME_HEIGHT, '#38bdf8')
      ctx.globalAlpha = 1
    }
    if (here > 0) this.stations.drawHazardFront(ctx, exp, w.time, width, here)
    const small = width < SMALL_SCENE
    if (!exp.stalk.staged && !this.clean) this.field.drawRadar(ctx, exp.state, w.time, width - (small ? RADAR_RIGHT_SMALL : RADAR_RIGHT), small ? Math.max(28, Math.ceil(this.navBottom) + 5) : 34)
    if (air) this.weather.ambience(ctx, exp.biome, w.weather.kind, phase, w.time, width, scenery)
    if (exp.biome === 'mirror_salt' && !focus && !w.lowPower && !away) this.life.drawMirror(ctx, width, scenery)
    // En el vehículo, las matas que pasan rozando la cámara se desvanecen: son lo que más corre y lo que más marea.
    const swift = exp.leg.rolling && !w.stillCamera && off === 0
    this.nearby = Math.max(0, Math.min(1, this.nearby + (swift ? -dt : dt) / NEAR_FADE))
    if (this.nearby > 0) this.scape.drawNear(ctx, exp.island, at, width, scenery0, scenery * this.nearby, w.time, w.lowPower)
    this.stalk.drawAir(ctx, w, width, at)
    // La linterna de quien va delante y las luciérnagas, por debajo de carteles y barras.
    const lead = w.cast.of(w.formation()[0] ?? 'tracker')
    const leadX = Math.round(lead.x) - off
    if (!focus) this.night.drawFront(ctx, exp.biome, phase, w.time, width, leadX, Math.round(LAMP_Y + laneY(lead.z) + lampDrop(lead.move)), lead.face, !lead.aboard && !exp.stalk.quiet)
    ctx.translate(-off, 0)
    if (!this.clean) this.island.drawLabels(ctx, w, off, right)
    if (!this.clean && !w.mineVisit.on && !w.skyVisit.on) this.island.drawPins(ctx, w)
    // Barras, afinidades y carteles por delante de la hierba cercana, para que se lean siempre.
    if (near && !this.clean && exp.hasEvent && exp.event.kind === 'encounter') {
      lookFrom(off)
      this.drawFootBars(ctx, w)
      this.drawCombatHud(ctx, w)
      lookFrom(0)
    }
    ctx.translate(off, 0)
    if (this.sonar > 0) this.drawSonar(ctx, leadX + 26 * lead.face, GROUND_Y - 70)
  }

  /** Desvanece los lados que dan al escritorio. */
  private drawEdges(ctx: CanvasRenderingContext2D, width: number): void {
    if (!this.fadeLeft && !this.fadeRight) return
    ctx.globalCompositeOperation = 'destination-out'
    if (this.fadeLeft) ctx.drawImage(this.edge, 0, 0)
    if (this.fadeRight) {
      ctx.translate(width, 0)
      ctx.scale(-1, 1)
      ctx.drawImage(this.edge, 0, 0)
      toScreen(ctx)
    }
    ctx.globalCompositeOperation = 'source-over'
  }

  /** Nadie usa la computadora: el equipo descansa en el campamento y la historia espera. */
  private drawBase(ctx: CanvasRenderingContext2D, w: GameWorld, width: number, scenery: SceneryMode, dt: number): void {
    const phase = w.dayNight.phase
    const s = w.settings
    this.light.set(phase, 1)
    this.bg.draw(ctx, 'park', phase, 0, width, scenery, s.sceneryOpacity, WILD_SCENE, w.time, w.lowPower)
    // La escena a la que se vuelve se prepara a ratos con la hora de ahora, para que el regreso sea inmediato.
    const back = w.scenePhase
    if (this.backPhase !== back && this.bg.settled && (w.mode === 'expedition' ? this.scape.warm(w.expedition.biome, back) : this.bg.warm('park', phase, parkScene(w.park.state.level, w.park.state.clinic)))) this.backPhase = back
    this.base.draw(ctx, w, this.vehicles, s.sceneryOpacity, scenery !== 'full')
    if (this.clean) return
    this.hangClock(ctx, w, width, 'blimp', this.restSeen > NOTICE_TIME)
    this.fade.after(ctx)
    this.drawEdges(ctx, width)
    this.veil(ctx, width, GAME_HEIGHT, dt)
    if (this.notices) this.drawToasts(ctx, w, width)
    // El aviso se ve al llegar y luego deja la escena limpia: el HUD sigue diciendo «En el campamento».
    this.restSeen += dt
    const a = Math.min(1, NOTICE_TIME - this.restSeen)
    if (a > 0 && w.resting) this.drawNotice(ctx, width, 'moon', t('rest.notice'), this.restLabel, a)
  }

  /** (L5·3) El barco de la Reserva entre dos islas, con el nombre de la que espera. La isla nueva se pinta mientras tanto. */
  private drawVoyage(ctx: CanvasRenderingContext2D, w: GameWorld, width: number, phase: DayPhase, scenery: SceneryMode, dt: number): void {
    this.scape.warm(w.expedition.biome, phase)
    this.sea.draw(ctx, w, width, phase, w.settings.sceneryOpacity, scenery !== 'full')
    if (this.clean) return
    this.hangClock(ctx, w, width, 'blimp', true, CLOCK_SAIL)
    this.fade.after(ctx)
    this.drawEdges(ctx, width)
    this.veil(ctx, width, GAME_HEIGHT, dt)
    if (this.notices) this.drawToasts(ctx, w, width)
    const v = w.voyage
    const a = Math.min(1, v.t * 3, (VOYAGE.seconds - v.t) * 2)
    const name = BIOMES[v.to].name
    const title = v.leg > 0 ? t('voyage.leg', { n: v.leg, max: v.legs, name }) : t('voyage.to', { name })
    const hint = t('voyage.skip')
    if (this.voyageLabel.text !== title) {
      this.voyageLabel.text = title
      ctx.font = FONT
      this.voyageLabel.width = Math.ceil(ctx.measureText(title).width)
      ctx.font = SMALL_FONT
      this.voyageHint = Math.ceil(ctx.measureText(hint).width)
    }
    // Una sola línea sobre el agua, para no tapar el barco; sin sitio, solo el rumbo.
    const both = this.voyageLabel.width + this.voyageHint + 40 <= width
    const bw = Math.min(width - 8, this.voyageLabel.width + (both ? this.voyageHint + 12 : 0) + 14)
    const bx = Math.round(width / 2 - bw / 2)
    const y = GAME_HEIGHT - 17
    ctx.globalAlpha = Math.max(0, a)
    fill(ctx, bx, y, bw, 15, 'rgba(8,24,34,0.88)')
    fill(ctx, bx, y, 2, 15, '#22d3ee')
    ctx.font = FONT
    ctx.fillStyle = '#a5f3fc'
    ctx.fillText(title, bx + 8, y + 11, bw - 12)
    if (both) {
      ctx.font = SMALL_FONT
      ctx.fillStyle = '#e7e5e4'
      ctx.fillText(hint, bx + 20 + this.voyageLabel.width, y + 11)
    }
    ctx.globalAlpha = 1
  }

  /** (L3·34) Aviso discreto de la pausa visual: ojo, una frase y una barra fina que se llena sola. */
  private drawEyeBreak(ctx: CanvasRenderingContext2D, w: GameWorld, width: number): void {
    const x = this.drawNotice(ctx, width, 'eye', t('eye.notice'), this.eyeLabel)
    ctx.fillStyle = '#7dd3fc'
    ctx.fillRect(x, this.noticeY(x) + 16, Math.round((width - x * 2) * w.eyeBreak.progress), 2)
  }

  /** Altura de los avisos centrados: si el HUD llega hasta ellos (`x`, su borde izquierdo), justo por debajo de él. */
  private noticeY(x: number): number {
    return x < this.hudRight ? Math.max(NOTICE_Y, Math.ceil(this.hudBottom) + 3) : NOTICE_Y
  }

  /** Aviso centrado con icono; devuelve su borde izquierdo. El ancho del texto se mide una vez. */
  private drawNotice(ctx: CanvasRenderingContext2D, width: number, icon: 'eye' | 'moon' | 'water' | 'stretch', label: string, c: Caption, alpha = 1): number {
    ctx.font = SMALL_FONT
    if (label !== c.text) {
      c.text = label
      c.width = Math.ceil(ctx.measureText(label).width)
    }
    const pw = Math.min(width - 12, c.width + 28)
    const x = Math.round((width - pw) / 2)
    const y = this.noticeY(x)
    ctx.globalAlpha = 0.82 * alpha
    ctx.fillStyle = OUTLINE
    ctx.fillRect(x - 1, y - 1, pw + 2, 20)
    ctx.fillStyle = '#1a2421'
    ctx.fillRect(x, y, pw, 18)
    ctx.globalAlpha = alpha
    ctx.drawImage(iconCanvas(icon), x + 3, y)
    ctx.fillStyle = '#e7e5e4'
    ctx.fillText(label, x + 23, y + 11, pw - 26)
    ctx.globalAlpha = 1
    return x
  }

  /** (L3·45) Rastro en la Meseta (nieve), la Laguna y las Dunas (arena); los charcos ondulan en cualquier bioma. */
  private drawTraces(ctx: CanvasRenderingContext2D, w: GameWorld, left: number, right: number): void {
    if (w.lowPower) return
    const exp = w.expedition
    const biome = exp.biome
    const ground = biome === 'frost_plateau' ? 'snow' : (isSea(biome) && !w.abyss) || biome === 'ochre_dunes' ? 'sand' : 'none'
    const wheel = !isSea(biome) ? w.vehicleX - JEEP_REAR_WHEEL : NaN
    this.traces.step(exp.distance, w.time, ground, w.cast.members, wheel, w.terrain.spots)
    this.traces.draw(ctx, exp.distance, w.time, left, right, w.terrain.spots)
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
    if (w.tourShown) for (const d of w.tour.dinos) if (d.station < 0) offer(d.species, d.x + d.off - w.tour.camX)
    if (best === null && !w.visit.on) {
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

  /**
   * (L5·95) Captura limpia: la escena que hay ahora mismo (expedición, mina, cielo, Parque, Safari, travesía o campamento), sin barras,
   * rótulos ni avisos, sin la franja transparente de arriba y ampliada sin suavizar. No se llama por fotograma.
   */
  snapshot(w: GameWorld): HTMLCanvasElement {
    const width = Math.max(320, w.expedition.width)
    const bare = createCanvas(width, GAME_HEIGHT)
    const settings = w.settings
    w.settings = { ...settings, viewMode: 'diorama', sceneryMode: 'full', sceneryOpacity: 1 }
    this.clean = this.safari.clean = this.staged = true
    try {
      this.draw(ctx2d(bare), w)
    } finally {
      this.clean = this.safari.clean = this.staged = false
      w.settings = settings
    }
    const k = width > CLEAN_SHOT.wide ? CLEAN_SHOT.small : CLEAN_SHOT.scale
    const h = GAME_HEIGHT - CLEAN_SHOT.top
    const out = createCanvas(width * k, h * k)
    const g = ctx2d(out)
    g.imageSmoothingEnabled = false
    g.drawImage(bare, 0, CLEAN_SHOT.top, width, h, 0, 0, width * k, h * k)
    return out
  }

  /** (F6·47) Postal del Santuario para exportar (no se llama por frame). */
  postcard(w: GameWorld, guest: ParkCard | null = null): HTMLCanvasElement {
    this.light.set(w.dayNight.phase, 1)
    return renderPostcard(w, this.bg, this.dolls, this.light, guest)
  }

  // ---------------------------------------------------------------- (F6·49) game feel

  /** Pisada de saurópodo en el Parque: golpe vertical corto cada FEEL.footstepEvery s. */
  private footstep(w: GameWorld): number {
    if (w.mode !== 'park' || !this.hasSauropod(w)) return 0
    const p = (w.time % FEEL.footstepEvery) / FEEL.footstepEvery
    return p < 0.12 ? Math.round(FEEL.footstepShake * (1 - p / 0.12)) : 0
  }

  private hasSauropod(w: GameWorld): boolean {
    if (w.tourShown) {
      for (const d of w.tour.dinos) if (d.station < 0 && vocalFamily(d.species) === 'sauropod') return true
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

  /** El equipo y lo que tiene entre manos. `left` y `right` son los bordes de lo que se mira, en sus coordenadas. */
  private drawExpedition(ctx: CanvasRenderingContext2D, w: GameWorld, left: number, right: number): void {
    const exp = w.expedition
    const e = exp.event
    this.drawAhead(ctx, w, right)
    this.field.drawClues(ctx, exp.clues, w.time, isSea(exp.biome))
    this.stalk.drawBack(ctx, w, right)
    // Al acecho hay unas matas de por medio: el animal queda siempre detrás de todo el equipo.
    const beyond = exp.stalk.quiet
    if (beyond) {
      this.stations.drawDug(ctx, exp)
      this.stalk.drawCast(ctx, w)
      if (exp.hasEvent) this.drawEvent(ctx, w, e)
    }
    this.drawCrew(ctx, w, true)
    // (L5·28) Los que están en el mirador quedan detrás de su baranda.
    if (w.cast.raised) this.island.drawRails(ctx, w, left, right, w.settings.sceneryOpacity)
    // (L3·ajuste) Oleada en espera a la derecha, detrás del dinosaurio que combate.
    if (!beyond) this.stations.drawDug(ctx, exp)
    this.herd.drawPool(ctx, w, right)
    this.herd.drawCover(ctx, w, right, false)
    if (exp.hasEvent && e.kind === 'encounter') for (let k = exp.waitingCount; k >= 1; k--) this.drawWaiting(ctx, w, k, right)
    if (exp.twinStanding) this.drawTwin(ctx, w, e, right)
    if (!beyond) {
      this.stalk.drawCast(ctx, w)
      if (exp.hasEvent) this.drawEvent(ctx, w, e)
    }
    this.herd.drawShore(ctx, w, right)
    if (exp.calf.state !== 'none') this.drawCalf(ctx, w)
    const order = w.formation()
    const we = w.worldEvents.event
    const underwater = isSea(exp.biome)
    if (we.active && we.kind === 'convoy') this.vehicles.drawConvoy(ctx, w.vehicleX, (w.specialistX(0) + w.specialistX(order.length - 1)) / 2, w.time, exp.distance, exp.moving, underwater)
    // En el puesto, luces fuera: los faros y las linternas los delatarían.
    const night = this.landPhase === 'night' && !exp.stalk.quiet
    const fighting = exp.hasEvent && e.kind === 'encounter' && e.active && e.subdue < 0
    // (F5·42) Todoterreno detrás del grupo; (L2·26) minisubmarino en la Laguna. Acompañan desde el principio.
    // Si un animal lo alcanza, da un bandazo.
    const jolt = w.rammed < 1.2 ? Math.exp(-w.rammed * 4) : 0
    if (jolt > 0.02) {
      ctx.save()
      ctx.translate(Math.round(-9 * jolt * Math.cos(w.rammed * 13)), -Math.round(5 * jolt * Math.abs(Math.sin(w.rammed * 13))))
    }
    this.drawVehicle(ctx, w, underwater, night)
    if (jolt > 0.02) ctx.restore()
    // (L4·12) Torreta Bio-Sónica delante del líder: solo en combate; se despliega y se pliega.
    const sq = exp.squad
    if (sq.turret > 0 && (fighting || exp.stalk.facing)) {
      const rise = Math.min(1, (TURRET.seconds - sq.turret) / TURRET.deploySeconds, sq.turret / TURRET.deploySeconds)
      this.vehicles.drawTurret(ctx, w.turretX, rise, rise >= 1 && sq.turretT > TURRET.every - 0.16)
    }
    this.drawCrew(ctx, w, false)
    this.stalk.drawFront(ctx, w, right)
    this.herd.drawCover(ctx, w, right, true)
    // Quien ha salido rodando queda por delante de las matas.
    if (!underwater) this.drawCrew(ctx, w, false, 'only')
    // (L5·22) En el vuelo rasante pasan por encima de todos.
    if (exp.hasEvent && exp.scene.on && e.active && e.subdue < 0) {
      if (exp.scene.kind === 'flyby') {
        this.herd.drawOne(ctx, w, 1)
        this.enemyY = this.herd.drawOne(ctx, w, 0)
      }
      if (!this.clean) this.herd.drawOver(ctx, w)
    }
    // (L4·41) Lo que levantan los golpes, por delante del equipo.
    if (exp.hasEvent && e.kind === 'encounter' && e.active) this.bursts.draw(ctx, this.strike, exp.stalk.on ? this.stalk.blowX(w) : w.specialistX(0) + 16)
    this.spill.draw(ctx, w.spill)
    if (exp.twinStanding && e.active) this.bursts.draw(ctx, this.twinStrike, w.specialistX(0) + 22)
    // (L4·15) La cría va en primer plano, para que nadie la tape.
    if (w.crew.pet !== null && !w.petAboard) this.drawPet(ctx, w, w.crew.pet, underwater)
    if (we.active && we.kind !== 'convoy') this.field.drawWorldEvent(ctx, we, w.time, exp.hasEvent ? e.x : w.specialistX(0) + 40, underwater)
    // (F5·42) Dron de reconocimiento sobre el equipo, por debajo de la barra y sin tapar al dinosaurio.
    if (w.hasDrone && !underwater) this.vehicles.drawDrone(ctx, w.droneX, w.time, w.droneSweep, w.crew.drone)
    // (F5·43) Burbuja de diálogo del que habla.
    const bt = w.banter
    if (bt.left > 0 && !this.clean && w.settings.banter && w.settings.viewMode !== 'focus') {
      const key = (bt.duo === null ? BANTER_KEYS[bt.who] : DUO_KEYS[bt.duo])[bt.line - 1]
      if (key) this.vehicles.drawBubble(ctx, t(key), Math.round(w.cast.of(bt.who).x), GROUND_Y - 80, SPECIALIST_COLOR[bt.who], w.squad.names[bt.who])
    }
    // (L4·8) Domo de Emergencia y (L4·4) micro-meteoritos sobre el escuadrón.
    if (exp.squad.dome > 0) this.tactical.drawDome(ctx, w.specialistX(order.length - 1) - DOME_PAD, w.specialistX(0) + DOME_PAD, exp.squad.dome * 2, w.time)
    if (exp.waveEvent === 'meteors' && exp.hasEvent) this.tactical.drawMeteors(ctx, w.specialistX(order.length - 1), w.specialistX(0), w.time)
    if (exp.hasEvent && e.kind === 'encounter') this.shots.draw(ctx, w.time, exp.squad.shots, w.cast, w.turretX, this.enemyY, Math.round(this.strike.dx), Math.round(this.strike.dy), StationRenderer.field(e) && !exp.stalk.facing)
    if (this.debugHitboxes) {
      ctx.strokeStyle = '#ef4444'
      const c = w.cast.of(order[0] ?? 'tracker')
      ctx.strokeRect(c.x - 15, GROUND_Y + laneY(c.z) - 56, 30, 56)
    }
  }

  /**
   * El equipo, repartido por la escena (`w.cast`): primero los que están por detrás del objetivo y del vehículo
   * (`behind`) y, al final, los de delante. En una estación de campo trabajan con herramientas; en la Arena, en guardia.
   */
  private drawCrew(ctx: CanvasRenderingContext2D, w: GameWorld, behind: boolean, fallen: 'skip' | 'only' = 'skip'): void {
    const exp = w.expedition
    const e = exp.event
    const field = StationRenderer.field(e)
    const fighting = exp.hasEvent && e.kind === 'encounter' && e.active && e.subdue < 0
    const o = this.crewView
    o.wet = isSea(exp.biome)
    o.kit = kitOf(exp.biome)
    o.lights = this.landPhase === 'night' && !o.wet && !exp.stalk.quiet
    // De guardia, las linternas alumbran de verdad.
    o.beam = 0.45 + this.watch.level * 0.5
    // Plantando cara, los instrumentos se disparan como en la Arena.
    const facing = exp.stalk.facing
    o.shots = fighting && (!field || facing) ? exp.squad.shots : null
    o.hurt = fighting ? exp.squad.hurt : 0
    o.recoil = field && !facing ? 8 : 14
    // Al acecho nadie se pone a dar saltos.
    o.cheer = this.party > 0 && !exp.stalk.quiet
    o.mastery = exp.stalk.quiet ? -1 : this.mastery
    o.sway = exp.stalk.on ? this.stalk.sway(w) : 0
    o.bars = !this.clean
    o.fallen = isSea(exp.biome) ? 'all' : fallen
    this.crew.draw(ctx, w, w.cast, o, behind)
  }

  /** El vehículo del equipo: donde esté, mirando hacia donde va, con el líder a los mandos en cuanto sube y los demás detrás. */
  private drawVehicle(ctx: CanvasRenderingContext2D, w: GameWorld, underwater: boolean, lit: boolean): void {
    const exp = w.expedition
    const x = w.vehicleX
    const rolling = exp.leg.on && exp.leg.ride ? exp.leg.rolling : exp.moving
    const leg = exp.leg
    const turned = leg.turned
    const cx = x - VEHICLE_GAP - FIELD_PROPS.jeep.w / 2
    // Hacia el oeste rueda un poco más cerca de quien mira.
    const drop = Math.round(turned * 3)
    if (leg.turning) {
      this.riding = w
      if (turned > 0 && turned < 1) {
        this.vehicles.drawTurning(ctx, cx + leg.swing, drop, turned, leg.homing, w.time, underwater, w.crew.vehicle, lit, this.passengers)
        return
      }
      if (leg.loaded) this.vehicles.warmTurn(underwater, w.crew.vehicle, lit, this.passengers)
    } else this.vehicles.endTurn()
    const west = turned >= 1
    if (west) {
      ctx.save()
      ctx.translate(2 * cx, drop)
      ctx.scale(-1, 1)
    }
    // Las ruedas giran con lo que avanza el vehículo sobre el terreno.
    const ground = (exp.distance + x) * (west ? -1 : 1)
    const led = JeepCrew.led(w, w.cast)
    if (underwater) {
      const id = w.formation()[0] ?? 'tracker'
      const s = led ? this.dolls.strip(id, w.team.member(id), w.wardrobe[id], 'dive', 'pilot') : null
      // Aún sin pintar, sigue quien estaba un instante más.
      this.vehicles.drawSub(ctx, x, w.time, rolling, w.crew.vehicle, lit, s?.move === 'pilot' ? s : null)
    } else {
      if (lit) this.vehicles.drawJeepLights(ctx, x, w.crew.vehicle)
      this.vehicles.drawJeepBack(ctx, x, w.time, ground, rolling, w.crew.vehicle, led)
      this.jeepCrew.draw(ctx, w, w.cast, x, this.vehicles.jolt(ground, rolling), west, kitOf(exp.biome))
      this.vehicles.drawJeepFront(ctx, x, w.time, ground, rolling, w.crew.vehicle, lit)
    }
    if (west) ctx.restore()
  }

  /** Quienes van dentro en la maniobra de dar la vuelta: los de siempre, con su equipo y su ropa. */
  private riding: GameWorld | null = null
  private readonly jeepCrew = new JeepCrew(this.light, this.dolls)
  private readonly passengers = this.jeepCrew.passengers(() => this.riding as GameWorld, (w) => w.cast, (w) => kitOf(w.expedition.biome))

  /** (L4·15) Cría acompañante entre la fila y el vehículo: corre, vuela o nada; las terrestres bucean en una burbuja de aire. */
  private drawPet(ctx: CanvasRenderingContext2D, w: GameWorld, id: PetId, underwater: boolean): void {
    const sheet = dinoSheets(id).normal
    const k = PETS[id].scale
    const fw = sheet.frameWidth
    const fh = sheet.frameHeight
    const h = Math.round(fh * k)
    const walking = w.expedition.moving
    const diet = SPECIES[id].diet
    const anim = walking ? 'walk' : this.cheer > 0 ? 'roar' : 'idle'
    const row = sheet.rows[anim] ?? sheet.rows['idle'] ?? 0
    const fps = walking ? 11 : 5
    const sx = (Math.floor(w.time * fps + 1) % (sheet.frames[anim] ?? 1)) * fw
    const x = Math.round(w.petX + (walking ? Math.sin(w.time * 2.1) * 2 : 0))
    let bottom = GROUND_Y + 2
    if (diet === 'flyer') bottom = Math.round(GROUND_Y - 34 + rocking(Math.sin(w.time * 3) * 3))
    else if (underwater) bottom = Math.round(GROUND_Y - 14 + rocking(Math.sin(w.time * 1.8) * 3))
    FieldArt.drawScaled(ctx, this.light.of(sheet.canvas), sx, row * fh, fw, fh, x, bottom, k, true)
    if (underwater && diet !== 'swimmer') this.tactical.drawBubble(ctx, x, bottom - h / 2, fw * k + 6, h + 8, w.time)
  }

  /** Lo que espera en la estación siguiente, clavado en el suelo: se ve venir y no cambia al llegar. */
  private drawAhead(ctx: CanvasRenderingContext2D, w: GameWorld, right: number): void {
    const exp = w.expedition
    const a = exp.ahead
    if (!a.on || a.fade <= 0) return
    if (a.site) {
      this.stations.drawAhead(ctx, exp, right)
      return
    }
    const id = a.species[0]
    if (id === undefined || a.x > right + 160) return
    // Un animal atrapado: llama de vez en cuando.
    const sheet = dinoSheets(id).normal
    const anim = w.time % 5.2 < 1.4 ? 'roar' : 'idle'
    const fw = sheet.frameWidth
    const fh = sheet.frameHeight
    const s = Math.min(a.elite[0] ? COMBAT.eliteScale : 1, MAX_DINO_H / fh)
    const h = Math.round(fh * s)
    const diet = SPECIES[id].diet
    let bottom: number
    if (diet === 'flyer') bottom = Math.round(GROUND_Y - FLYER_ALTITUDE + rocking(Math.sin(w.time * 2.2) * 3) + h / 2)
    else if (diet === 'swimmer') bottom = Math.round(GROUND_Y - SWIM_ALTITUDE + rocking(Math.sin(w.time * 1.6) * 3) + h / 2)
    else bottom = GROUND_Y + 2
    const x = Math.round(a.x)
    ctx.globalAlpha = a.fade
    FieldArt.drawScaled(ctx, this.light.of(sheet.canvas), (Math.floor(w.time * 5) % (sheet.frames[anim] ?? 1)) * fw, (sheet.rows[anim] ?? 0) * fh, fw, fh, x, bottom, s, false)
    ctx.globalAlpha = 1
    this.stations.drawHeld(ctx, exp, a.fade, a.x, bottom - h / 2, fw * s, w.time)
    if (a.pair) {
      ctx.globalAlpha = a.fade
      const gap = cubGap(id, exp.aheadStop, w.width)
      this.stations.drawCub(ctx, exp, id, a.x + gap, a.fade, 'held', gap < 0, w.time)
      ctx.globalAlpha = 1
    }
  }

  /** (L3·ajuste) Un dinosaurio de la oleada esperando turno: quieto mientras se combate, camina en las transiciones. */
  private drawWaiting(ctx: CanvasRenderingContext2D, w: GameWorld, k: number, right: number): void {
    const exp = w.expedition
    const i = exp.state.eventsDone + k
    const id = exp.queue[i]
    if (id === undefined) return
    const x = Math.round(exp.waitingX(k))
    if (x > right + 90) return
    // (L5·22) El segundo de una escena de manada.
    if (k === 1 && exp.scene.on && exp.event.subdue < 0) {
      if (exp.scene.kind !== 'flyby' || !exp.event.active) this.herd.drawOne(ctx, w, 1)
      return
    }
    const elite = exp.queueElite[i] ?? false
    if (exp.digging) {
      this.waitingTag(ctx, exp.isLocked(k), elite ? AFFIX_LABEL[exp.queueAffix[i] ?? 'none'] : null, x, this.stations.drawWaitingSite(ctx, exp, id, x), 88, w.time)
      return
    }
    const sheet = dinoSheets(id).normal
    // Safari en marcha: la manada va hacia la derecha, por delante del equipo.
    const roaming = exp.event.active && exp.herdV > CREW_STAGE.still
    const anim = exp.event.active && !roaming ? 'idle' : 'walk'
    const fw = sheet.frameWidth
    const fh = sheet.frameHeight
    const s = Math.min(elite ? COMBAT.eliteScale : 1, MAX_DINO_H / fh)
    const h = Math.round(fh * s)
    const diet = SPECIES[id].diet
    let bottom: number
    if (diet === 'flyer') bottom = Math.round(GROUND_Y - FLYER_ALTITUDE + rocking(Math.sin(w.time * 2.2 + k) * 3) + h / 2)
    else if (diet === 'swimmer') bottom = Math.round(GROUND_Y - SWIM_ALTITUDE + rocking(Math.sin(w.time * 1.6 + k) * 3) + h / 2)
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
    FieldArt.drawScaled(ctx, this.light.of(sheet.canvas), sx, row * fh, fw, fh, x, bottom, s, roaming)
    // (L4·4) Turno de escudo del compañero en la Manada Protectora.
    if (exp.waveEvent === 'guard' && !exp.guardFront && exp.event.active) this.tactical.drawBubble(ctx, x, bottom - h / 2, fw * s + 12, h + 12, w.time)
    this.waitingTag(ctx, exp.isLocked(k), elite ? AFFIX_LABEL[exp.queueAffix[i] ?? 'none'] : null, x, bottom - h, fw * s, w.time, h)
  }

  /** (L4·9) Retícula del objetivo prioritario y aviso táctico: el afijo de un Élite se ve antes de que llegue. */
  private waitingTag(ctx: CanvasRenderingContext2D, locked: boolean, key: TranslationKey | null, x: number, top: number, wd: number, time: number, h = GROUND_Y - top): void {
    if (this.clean) return
    if (locked) this.tactical.drawReticle(ctx, x, top + h / 2, wd, h, time)
    if (key !== null) {
      const ty = Math.max(30, top - 4)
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
  private drawTwin(ctx: CanvasRenderingContext2D, w: GameWorld, e: TrailEvent, right: number): void {
    const exp = w.expedition
    const id = exp.queue[1]
    if (id === undefined) return
    const base = dinoSheets(id).normal
    const fw = base.frameWidth
    const fh = base.frameHeight
    const k = Math.min(COMBAT.bossScale, MAX_DINO_H / fh)
    const h = Math.round(fh * k)
    const diet = SPECIES[id].diet
    const altitude = diet === 'flyer' ? FLYER_ALTITUDE : SWIM_ALTITUDE
    const bottom = diet === 'flyer' || diet === 'swimmer' ? Math.round(GROUND_Y - altitude + rocking(Math.sin(w.time * 1.8 + 1.4) * 3) + h / 2) : GROUND_Y + 2
    const since = COMBAT.enemyAttackEvery - exp.twinT
    const x = Math.round(exp.twinX())
    if (x > right + 90) return
    // Apoya desde detrás del primero: se adelanta y golpea por encima de él.
    this.twinStrike.solve(id, e.active ? exp.twinT : Infinity, e.active ? since : 99, STRIKE.wind, false, x - (fw * k) / 2 - exp.teamFrontX, 0, w.time)
    const anim = !e.active || this.twinStrike.flip ? 'walk' : since < 0.9 ? 'roar' : 'idle'
    if (exp.isAncestral) this.ancestralAura(ctx, x, bottom, h, Math.round(fw * k), w.time + 1)
    ctx.globalAlpha = 0.35 + 0.15 * Math.sin(w.time * 5 + 1.5)
    oval(ctx, x + Math.round(this.twinStrike.dx), bottom - 2, Math.round(fw * k * 0.42), 4, '#dc2626')
    ctx.globalAlpha = 1
    this.drawBeast(ctx, id, false, this.twinStrike, anim, Math.floor(w.time * 6 + 2), x, bottom, k, false, false)
  }

  /**
   * (L4·41) Un animal de la oleada en la celda que pide su ataque: hoja normal, de preparación o de golpe,
   * desplazado, dado la vuelta o en escorzo. `flash` = silueta blanca del impacto recibido.
   */
  private drawBeast(ctx: CanvasRenderingContext2D, id: SpeciesId, rare: boolean, s: EnemyStrike, anim: string, tick: number, x: number, bottom: number, k: number, away: boolean, flash: boolean): void {
    const sheets = dinoSheets(id)
    const base = rare ? sheets.rare : sheets.normal
    const hit = s.row === 'base' ? null : strikeSheet(id, rare)
    const sheet = hit ?? base
    const name = hit ? s.row : base.rows[anim] === undefined ? 'idle' : anim
    const row = sheet.rows[name] ?? 0
    const cell = hit ? s.cell : tick % (sheet.frames[name] ?? 1)
    const fw = sheet.frameWidth
    const fh = sheet.frameHeight
    const flip = away !== s.flip
    const cx = x + s.dx + (hit ? (flip ? -hit.ax : hit.ax) * k : 0)
    const by = Math.round(bottom + s.dy + (hit ? hit.ay * k : 0))
    if (s.turn > 0) {
      const img = dinoTurns.frame(base, s.turn)
      FieldArt.drawScaledXY(ctx, flash ? this.flash.of(img) : this.light.of(img), 0, 0, img.width, img.height, cx, by, k, k, away !== pastFront(s.turn))
      return
    }
    if (s.style === 'tail' || s.style === 'dive') dinoTurns.warm(base, tick)
    FieldArt.drawScaledXY(ctx, flash ? this.flash.of(sheet.canvas) : this.light.of(sheet.canvas), cell * fw, row * fh, fw, fh, cx, by, k, k, flip)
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
    const bottom = floats ? Math.round(w.calfCenterY(c.species) + h / 2 + rocking(Math.sin(w.time * 3) * 2)) : GROUND_Y + 2
    const x = Math.round(c.x + (waiting && exp.event.active ? Math.round(Math.sin(w.time * 34) * 0.8) : 0))
    ctx.globalAlpha = waiting ? 1 : Math.min(1, c.leave * 2)
    FieldArt.drawScaled(ctx, this.light.of(sheet.canvas), sx, row * fh, fw, fh, x, bottom, k, c.state === 'gone')
    ctx.globalAlpha = 1
    if (!waiting || !exp.event.active) return
    // Llamada de atención: se puede hacer clic (el plazo se ve en su barra).
    ctx.drawImage(this.curiousGlint, x - 8, Math.max(26, bottom - h - 17 - (Math.floor(w.time * 4) % 2)))
  }

  /** El animal de un acecho: a lo suyo, encarado o, si se cuela, mordiendo, embistiendo o sacudiendo la cola. */
  private drawStalked(ctx: CanvasRenderingContext2D, w: GameWorld, e: TrailEvent): void {
    const k = w.expedition.stalk
    const s = this.strike
    const since = k.sinceBlow
    const slow = ATTACK.blow.slow
    const sheet = dinoSheets(e.species).normal
    const scale = Math.min(1, MAX_DINO_H / sheet.frameHeight)
    const h = Math.round(sheet.frameHeight * scale)
    const bottom = this.stalk.floorOf(e.species, h, w.time, 0.4)
    s.solve(e.species, since < 0 && since > -90 ? -since / slow : Infinity, since >= 0 ? since / slow : 99, STRIKE.wind, k.phase === 'stand' && k.fight.mortal, 0, GROUND_Y - STRIKE_SKIM - (bottom - h / 2), w.time, this.stalk.reach(w))
    // Su hoja de golpes se hornea antes de que haga falta.
    if (k.facing || k.phase === 'charge') strikeSheet(e.species, false)
    if (e.subdue < 0 && (s.row !== 'base' || s.turn > 0 || s.flip)) {
      this.drawBeast(ctx, e.species, false, s, e.pose, Math.floor(w.time * 6), Math.round(e.x), bottom, scale, false, false)
      this.enemyY = bottom - h / 2
    } else this.enemyY = this.stalk.drawLead(ctx, w)
  }

  private drawEvent(ctx: CanvasRenderingContext2D, w: GameWorld, e: TrailEvent): void {
    // Ya se ha dado la vuelta: lo dibuja la isla, marchándose.
    if ((w.expedition.stalk.on && w.expedition.stalk.lost) || w.expedition.fled > 0) return
    const field = StationRenderer.field(e)
    if (w.expedition.scene.on && e.subdue < 0) {
      this.strike.solve(e.species, Infinity, 99, STRIKE.wind, false, 0, 0, w.time)
      if (w.expedition.scene.kind !== 'flyby' || !e.active) this.enemyY = this.herd.drawOne(ctx, w, 0)
      return
    }
    if (field && e.site) {
      this.strike.solve(e.species, Infinity, 99, STRIKE.wind, false, 0, 0, w.time)
      this.enemyY = this.stations.drawSite(ctx, w.expedition, e, w.time)
      if (e.active && e.subdue < 0) this.stations.drawGust(ctx, e, Math.round(e.x) - (e.boss ? 122 : 62), 40, w.time)
      return
    }
    if (e.kind === 'encounter' && w.expedition.stalk.on) {
      this.drawStalked(ctx, w, e)
      if (e.active) this.stalk.drawOver(ctx, w)
      return
    }
    if (e.kind === 'encounter') {
      const sheets = dinoSheets(e.species)
      const sheet = e.flared || e.rareVariant ? sheets.rare : sheets.normal
      // Fotografiado o a salvo, el animal se marcha por su propio pie.
      const anim = e.subdue >= 0 ? (field ? 'walk' : 'idle') : e.active && !e.fever ? e.pose : 'walk'
      const fw = sheet.frameWidth
      const fh = sheet.frameHeight
      // Élites y Jefes Apex más grandes, sin pasar de 98 px de alto.
      const k = Math.min(e.boss ? COMBAT.bossScale : e.elite ? COMBAT.eliteScale : 1, MAX_DINO_H / fh)
      const h = Math.round(fh * k)
      const diet = SPECIES[e.species].diet
      let bottom: number
      if (diet === 'flyer') bottom = Math.round(GROUND_Y - FLYER_ALTITUDE + rocking(Math.sin(w.time * 2.2) * 3) + h / 2)
      else if (diet === 'swimmer') bottom = Math.round(GROUND_Y - SWIM_ALTITUDE + rocking(Math.sin(w.time * 1.6) * 3) + h / 2)
      else bottom = GROUND_Y + 2
      // (L4·4) Emboscada Aérea: cae en picado desde lo alto.
      bottom -= Math.round(w.expedition.diveHeight)
      const top = bottom - h
      this.enemyY = top + h / 2
      const tick = Math.floor(w.time * (e.fever ? 13 : anim === 'roar' ? 5 : 6))
      if (e.ancestral && e.subdue < 0) this.ancestralAura(ctx, Math.round(e.x), bottom, h, Math.round(fw * k), w.time)
      // Aura dorada (Élite) o carmesí (Jefe Apex) bajo el dinosaurio.
      if ((e.elite || e.boss) && e.subdue < 0) {
        ctx.globalAlpha = 0.35 + 0.15 * Math.sin(w.time * 5)
        oval(ctx, Math.round(e.x), bottom - 2, Math.round(fw * k * 0.42), 4, e.boss ? (field ? '#2dd4bf' : '#dc2626') : '#f59e0b')
        // (L3·1) Jefe Desatado: aura carmesí intensa que late alrededor del cuerpo.
        if (e.unleashed) {
          ctx.globalAlpha = 0.16 + 0.1 * Math.sin(w.time * 9)
          oval(ctx, Math.round(e.x), Math.round(top + h / 2), Math.round(fw * k * 0.55), Math.round(h * 0.55), field ? '#5eead4' : '#ef4444')
        }
        ctx.globalAlpha = 1
      }
      const sub = e.subdue >= 0 ? e.subdue / e.outro : 1
      // (L4·41) Aviso, golpe y recogida según su cuerpo; aturdido, dormido o sometido, no se mueve.
      const s = this.strike
      const fights = e.active && !e.fever && e.subdue < 0
      // En el campo nadie ataca: el animal hace su vida.
      const held = !fights || field || e.status.stun > 0 || e.status.deep > 0
      const charging = e.charge >= 0 || e.ramFollow >= 0
      s.solve(e.species, held ? Infinity : nextHit(e), fights && !field ? e.struckT : 99, charging ? chargeTime(e) : STRIKE.wind, charging || e.struckBig, e.x - (fw * k) / 2 - w.expedition.teamFrontX, GROUND_Y - STRIKE_SKIM - (bottom - h / 2), w.time)
      // Al ser sometido se inclina y cae hacia atrás.
      // (L5·23) Con su cría al lado no se desvanece: se van las dos andando.
      const pair = w.expedition.pair
      const ex = e.x + (e.subdue >= 0 ? Math.round((1 - sub) * (pair.on ? JOURNEY.leave * e.outro : field ? 46 : 10)) : 0)
      const away = e.fever || (field && (e.subdue >= 0 || (e.active && e.face < 0)))
      const pose = s.flip && s.style === 'dive' ? 'walk' : anim
      if (sub < 1 && !pair.on) ctx.globalAlpha = Math.max(0, field ? Math.min(1, sub * 2.4) : sub)
      // (L3·4) Piel Camaleónica sin revelar: medio transparente.
      else if (e.affix === 'chameleon' && w.expedition.squad.camouflaged) ctx.globalAlpha = 0.5 + 0.1 * Math.sin(w.time * 3)
      else if (e.station === 'rescue' && !e.active) ctx.globalAlpha = w.expedition.siteFade
      // (L4·7) El portador de ámbar huye: mira hacia la derecha.
      const rare = e.flared || e.rareVariant
      // Su hoja de golpes se hornea mientras se acerca, no en el primer ataque.
      if (!e.active) strikeSheet(e.species, rare)
      this.drawBeast(ctx, e.species, rare, s, pose, tick, ex, bottom, k, away, false)
      if (e.hitFlash > 0 && e.subdue < 0 && !field) {
        ctx.globalAlpha = HIT_FLASH.alpha * Math.min(1, e.hitFlash / HIT_FLASH.seconds)
        this.drawBeast(ctx, e.species, rare, s, pose, tick, ex, bottom, k, e.fever, true)
      }
      ctx.globalAlpha = 1
      if (e.fever && e.subdue < 0) this.tactical.drawCrystals(ctx, sheet.canvas, fw, fh, sheet.rows['walk'] ?? 0, Math.round(ex), top, k, w.time)
      if (e.maxShield > 0 && e.shield > 0 && w.expedition.waveEvent === 'guard') this.tactical.drawBubble(ctx, ex, top + h / 2, fw * k + 12, h + 12, w.time)
      if (field && e.station !== 'safari') this.stations.drawTrap(ctx, w.expedition, e, top + h / 2, fw * k, w.time)
      if (pair.on && field) {
        const left = e.subdue >= 0
        if (!e.active) ctx.globalAlpha = w.expedition.siteFade
        this.stations.drawCub(ctx, w.expedition, e.species, ex + pair.dx, e.active ? pair.trap : w.expedition.siteFade, left ? 'leave' : pair.running ? 'run' : pair.freed ? 'free' : pair.soothed ? 'calm' : 'held', pair.dx < 0, w.time)
        ctx.globalAlpha = 1
        if (e.active && !left && (pair.freed || !pair.soothed)) this.stations.drawCubMark(ctx, e.species, ex + pair.dx, pair.since, w.time)
      }
      if (!e.active) return
      const cx = Math.round(e.x)
      if (field && e.subdue >= 0) {
        if (e.station !== 'safari') this.stations.drawHeart(ctx, ex - fw * k * 0.26, Math.max(52, top), 1 - sub, w.time)
        return
      }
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
      if (e.curious > 0 && e.station === 'safari') this.stations.drawFrame(ctx, cx, top + h / 2, fw * k * 0.9, h, e.curious, w.time)
      else if (e.curious > 0) {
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
      if (field) this.stations.drawGust(ctx, e, Math.round(cx - (fw * k) / 2 - 14), Math.max(28, top - 2), w.time)
      else if (telegraphs(e) && e.charge >= 0) {
        const icon = iconCanvas('charge')
        const bob = Math.floor(w.time * 8) % 2
        ctx.drawImage(icon, Math.round(cx - (fw * k) / 2 - 10), Math.max(28, top + 4) - bob)
      }
      return
    }
    const lagoon = isSea(w.expedition.biome)
    const icon = e.kind === 'track'
      ? (lagoon ? this.icons.bubbles : this.icons.track)
      : e.kind === 'nest' ? (lagoon ? this.icons.seaNest : this.icons.nest) : e.amber ? this.icons.amber : lagoon ? this.icons.ammonite : this.icons.fossil
    const top = GROUND_Y - icon.height + 3
    ctx.drawImage(this.light.of(icon), Math.round(e.x - icon.width / 2), top)
    if (e.amber && Math.floor(w.time * 3) % 2 === 0) px(ctx, Math.round(e.x + 2), top + 4, '#fef3c7')
    if (e.active && !this.clean) bar(ctx, e.x - 18, top - 8, 36, e.progress, '#fbbf24')
  }

  /** Barras compactas bajo las patas (la franja superior la ocupa el HUD): vida, escudo, afinidades y plazos. */
  private drawFootBars(ctx: CanvasRenderingContext2D, w: GameWorld): void {
    const exp = w.expedition
    const e = exp.event
    if (exp.stalk.on) {
      this.stalk.drawHud(ctx, w)
      return
    }
    if (exp.fled > 0) return
    if (exp.staring) this.stalk.drawStare(ctx, w)
    // (L4·9) Vida con la que llegará cada dinosaurio en espera (si va herido o marcado).
    for (let k = exp.waitingCount; k >= 1; k--) {
      const locked = exp.isLocked(k)
      const hp = exp.waitingHp(k)
      const x = Math.round(exp.waitingX(k))
      // Quien espera en el campo no tiene heridas que enseñar.
      if (StationRenderer.field(e) && !locked) continue
      if ((locked || hp < 1) && x < w.width + w.view.px) bar(ctx, x - 16, GROUND_Y + 5, 32, hp, locked ? '#fbbf24' : '#4ade80')
    }
    if (!e.active || e.subdue >= 0) return
    if (exp.scene.acting) {
      this.herd.drawBar(ctx, exp)
      return
    }
    if (StationRenderer.field(e) && e.station !== 'containment') {
      const mate = exp.twinStanding ? exp.twinX() : 0
      if (mate > 0) bar(ctx, Math.round(mate) - 32, GROUND_Y + 2, 64, 1 - exp.waitingHp(1), '#2dd4bf')
      if (exp.calf.state === 'waiting') bar(ctx, Math.round(exp.calf.x) - 12, GROUND_Y + 5, 24, calfLeft(exp), calfLeft(exp) < 0.3 ? '#ef4444' : '#fbbf24')
      // (L5·23) Lo que falta para soltar a la cría, si está lo bastante apartada de su madre.
      const pair = exp.pair
      if (pair.on && !pair.freed && pair.dx > CUB_BAR) bar(ctx, Math.round(exp.cubX) - 12, GROUND_Y + 5, 24, 1 - pair.trap, '#a7f3d0')
      const span = this.stations.drawBar(ctx, e, e.station, AFFINITY_ROOM)
      this.tactical.drawAffinity(ctx, e.species, this.stations.barX, span)
      return
    }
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

  /** Barra de vida del equipo bajo sus pies, oleadas del nivel y cartel del Jefe Apex. */
  private drawCombatHud(ctx: CanvasRenderingContext2D, w: GameWorld): void {
    const exp = w.expedition
    const sq = exp.squad
    const n = w.formation().length
    const x0 = Math.round(w.specialistX(n - 1) - 14)
    const x1 = Math.round(w.specialistX(0) + 14)
    const ratio = sq.hp / Math.max(1, sq.stats.maxHp)
    // En el campo cada uno va por su lado: el aguante se lee en el HUD, no bajo unos pies que ya no están ahí.
    const row = exp.event.station === 'containment' || sq.regroup > 0
    if (row) bar(ctx, x0, GROUND_Y + 10, x1 - x0, ratio, ratio < 0.3 ? '#ef4444' : ratio < 0.6 ? '#f59e0b' : '#22c55e')
    if (row && sq.shield > 0) bar(ctx, x0, GROUND_Y + 14, x1 - x0, sq.shield / sq.shieldMax, '#38bdf8')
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
    // En una incursión, casillas: 5 Jefes en el Simulacro y, en la Sin Fin, de marca en marca. En la isla manda la tira de ruta.
    const raid = exp.raid
    const waves = raid === null ? 0 : raid.kind === 'rush' ? RAID.rushBosses : RAID.endlessMark
    const st = raid === null ? 0 : raid.kind === 'rush' ? raid.wave + (raid.won ? 1 : 0) : ((raid.wave - 1) % RAID.endlessMark) + 1
    let px0 = x1 + 8
    const py = 32
    for (let i = 1; i <= waves; i++) {
      const boss = i === waves || raid?.kind === 'rush'
      const pw = boss ? 10 : 6
      const done = i < st
      const cur = i === st
      fill(ctx, px0 - 1, py - 1, pw + 2, 7, OUTLINE)
      const col = done ? '#f59e0b' : cur ? (Math.floor(w.time * 3) % 2 === 0 ? '#fef3c7' : '#fbbf24') : boss ? (raid?.kind === 'rush' ? '#7f1d1d' : '#0f766e') : '#334155'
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
      const inField = StationRenderer.field(e)
      this.bossTitle = t(!inField ? (mate === null ? 'combat.bossBanner' : 'combat.duoBanner') : mate !== null ? 'field.duoBanner' : e.site ? 'field.colossalBanner' : 'field.apexBanner')
      this.bossField = inField
      this.bossName = mate === null ? lead : mate === e.species ? t('combat.duoAlpha', { name: lead }) : t('combat.duoNames', { a: lead, b: SPECIES[mate].name })
    }
    if (exp.state.stage < COMBAT.waves) this.bossSeen = false
    // En el Simulacro cada ronda es un Jefe distinto: cada uno tiene su cartel.
    if (raid === null) this.bossRound = 0
    else if (raid.kind === 'rush' && this.bossRound !== raid.wave) {
      this.bossRound = raid.wave
      this.bossSeen = false
    }
    this.signUp = (this.bossBanner > 0 || this.waveBanner > 0) && viewWidth(ctx) < SMALL_SCENE
    if (this.bossBanner > 0) {
      const width = viewWidth(ctx)
      const a = Math.min(1, this.bossBanner / 0.4, (2.2 - this.bossBanner) / 0.25)
      const slide = Math.round((1 - Math.min(1, (2.2 - this.bossBanner) / 0.25)) * 60)
      const bw = Math.min(260, width - 16)
      const bx = Math.round(width / 2 - bw / 2) + slide + w.view.px
      const y = bannerTop(width, this.hudBottom)
      ctx.globalAlpha = Math.max(0, a)
      fill(ctx, bx - 2, y, bw + 4, 30, this.bossField ? '#0d9488' : '#dc2626')
      fill(ctx, bx, y + 2, bw, 26, this.bossField ? 'rgba(8,28,26,0.92)' : 'rgba(26,12,12,0.92)')
      ctx.font = FONT
      ctx.fillStyle = this.bossField ? '#99f6e4' : '#fecaca'
      ctx.fillText(this.bossTitle, bx + 10, y + 13, bw - 20)
      ctx.fillStyle = '#fde68a'
      ctx.fillText(this.bossName, bx + 10, y + 25, bw - 20)
      ctx.globalAlpha = 1
    } else if (this.waveBanner > 0) this.drawWaveBanner(ctx, w.view.px)
  }

  /** (L4·4/7) Cartel ámbar del evento de oleada: icono, nombre y qué hacer. */
  private drawWaveBanner(ctx: CanvasRenderingContext2D, off: number): void {
    const passed = WAVE_BANNER - this.waveBanner
    const kind = this.waveKind
    const name = t(`wave.${kind}.name`)
    const text = t(`wave.${kind}.text`)
    if (this.waveW === 0) {
      ctx.font = SMALL_FONT
      const line = ctx.measureText(text).width
      ctx.font = FONT
      this.waveW = Math.min(viewWidth(ctx) - 16, Math.ceil(Math.max(200, line + 42, ctx.measureText(name).width + 42)))
    }
    const bw = this.waveW
    const enter = Math.min(1, passed / 0.25)
    const bx = Math.round(viewWidth(ctx) / 2 - bw / 2) + Math.round((1 - enter) * 60) + off
    ctx.globalAlpha = Math.max(0, Math.min(1, this.waveBanner / 0.4, enter))
    const y = bannerTop(viewWidth(ctx), this.hudBottom)
    fill(ctx, bx - 2, y, bw + 4, 30, '#d97706')
    fill(ctx, bx, y + 2, bw, 26, 'rgba(28,20,8,0.92)')
    if (kind === 'fever') ctx.drawImage(this.icons.amber, bx + 5, y + 2, 24, Math.round((24 * this.icons.amber.height) / this.icons.amber.width))
    else ctx.drawImage(kind === 'pair' ? iconCanvas('family') : this.tactical.eventIcon(kind), bx + 6, y + 5, 20, 20)
    ctx.font = FONT
    ctx.fillStyle = '#fde68a'
    ctx.fillText(name, bx + 33, y + 13, bw - 38)
    ctx.font = SMALL_FONT
    ctx.fillStyle = '#e7e5e4'
    ctx.fillText(text, bx + 33, y + 24, bw - 38)
    ctx.globalAlpha = 1
  }

  // ---------------------------------------------------------------- parque

  /** Animales de los recintos a la vista, en px del parque. */
  private drawPark(ctx: CanvasRenderingContext2D, w: GameWorld): void {
    const wet = (w.weather.kind === 'rain' || w.weather.kind === 'storm') && !w.park.state.dome && w.settings.weatherEnabled && w.settings.viewMode !== 'focus'
    const view = this.walkerPose
    this.gestures.begin()
    const lull = w.time - this.duskyAt
    const dark = this.landPhase === 'night' ? 1 : this.landPhase === 'dusk' ? 0.4 : 0
    this.dusky = this.duskyAt < 0 || lull < 0 || lull > 2 ? dark : this.dusky + Math.max(-lull / 2.5, Math.min(lull / 2.5, dark - this.dusky))
    this.duskyAt = w.time
    if (w.park.state.nursery) this.crib.back(ctx, w.park)
    for (const wk of w.park.walkers) {
      if (!w.park.isLive(wk) || wk.out || wk.tucked >= 1) continue
      // (16)(17) Morfo y dimorfismo: variante recoloreada (caché LRU, horneada una vez).
      const sheet = variantSheet(wk.species, wk.rare, wk.morph, wk.female, wk.patternSeed, true, wk.stage === 'alpha', wk.region)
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
      // (L5·31) Se luce: yergue la cabeza y se queda quieto para la foto.
      else if (act === 'pose' && !flyer && !swimmer) anim = wk.timer > PERSONA.seconds.pose * 0.35 ? 'roar' : 'idle'
      else if (act === 'circle') anim = 'idle'
      else if (act === 'butt' && wk.pose === 'roar') anim = 'idle'
      const feeding = act === 'graze' && wk.pose === 'eat'
      const atFeeder = feeding && w.park.enclosure(wk.species)?.enrich === true
      if ((atFeeder || GestureArt.browsing(wk)) && sheet.rows['browse'] !== undefined) anim = 'browse'
      // (15) Etapa de crecimiento: cría, juvenil, adulto o Alfa.
      const k = growth(wk.stage, sheet.frameHeight) * (act === 'circle' ? circleDepth(wk) : 1)
      const h = Math.round(sheet.frameHeight * k)
      let bottom: number
      if (flyer) {
        const fly = ParkSystem.flyY(wk, h) + Math.sin(wk.phase * 2) * 3 + h / 2
        // Al posarse baja planeando hasta apoyar las patas en la rama.
        const e = wk.settle * wk.settle * (3 - 2 * wk.settle)
        bottom = Math.round(wk.perchY >= 0 ? fly + (wk.perchY - fly) * e : fly)
      } else if (swimmer) bottom = Math.round(ParkSystem.swimY(wk, h) + (act === 'leap' ? 0 : Math.sin(wk.phase * 1.5) * 2) + h / 2)
      else bottom = GROUND_Y + 4 - Math.round(NurserySystem.hop(wk) + (wk.crib ? w.park.nursery.lift(wk) : 0) + SocialLife.hop(wk))
      const sink = Math.round(ParkSystem.sink(wk))
      bottom += sink
      const alpha = wk.stage === 'alpha'
      if (wk.tucked > 0) {
        // Camino de su refugio (o de vuelta): se desvanece sin adornos.
        ctx.globalAlpha = 1 - wk.tucked
        const step = Math.floor(wk.phase * 6) % (sheet.frames['walk'] ?? 1)
        FieldArt.drawScaledXY(ctx, this.light.of(sheet.canvas), step * sheet.frameWidth, (sheet.rows['walk'] ?? 0) * sheet.frameHeight, sheet.frameWidth, sheet.frameHeight, wk.x, bottom, k, k, wk.dir === 1)
        ctx.globalAlpha = 1
        continue
      }
      const crystal = wk.morph === 'amber_crystal'
      if (this.dusky > 0) {
        const halo = haloOf(wk.morph, wk.region, !wk.baby && w.genome.has(wk.species, 'glow'))
        if (halo) drawNightHalo(ctx, halo, wk.x, bottom - h / 2, bottom, sheet.frameWidth * k, this.dusky * (wk.baby ? 0.7 : 1), swimmer ? 'water' : flyer ? 'air' : 'land', w.time, wk.left + 8, wk.right - 8)
      }
      if (crystal) drawCrystalGlow(ctx, wk.x, bottom - h / 2, sheet.frameWidth * k, flyer || swimmer || sink > 0 ? -1 : bottom - 1, w.time)
      if (alpha) drawAlphaHalo(ctx, wk.x, bottom - h / 2, sheet.frameWidth * k, h, w.time, this.landPhase === 'night')
      if (sink > 0) clipPool(ctx, wk.shoreX, wk.right - 5)
      const asleep = act === 'sleep' && !flyer
      // (L3·34) Bebiendo: charca a sus pies, bajo el hocico.
      if (act === 'drink') drawPuddle(ctx, Math.round(wk.x + wk.dir * sheet.frameWidth * k * 0.34), GROUND_Y + 4, w.time)
      const tick = asleep ? 0 : flyer && anim === 'walk' && wk.stage !== 'hatchling' ? wingFrame(wk.phase, SPECIES[wk.species].size) : Math.floor(wk.phase * (anim === 'walk' ? (wk.stage === 'hatchling' || act === 'frolic' ? 9 : 6) : anim === 'perch' ? 1.4 : 4))
      const row = sheet.rows[anim] ?? 0
      const count = sheet.frames[anim] ?? 1
      // Para la foto se queda en el gesto, sin repetirlo.
      const held = act === 'pose' && anim === 'roar' ? Math.min(count >> 1, Math.floor((PERSONA.seconds.pose - wk.timer) * 5)) : tick % count
      const sx = held * sheet.frameWidth
      const shakeX = act === 'shake' ? Math.round(Math.sin(w.time * 40) * 1.5) : 0
      const duel = act === 'butt' && wk.pose === 'roar' ? variantStrike(wk.species, wk.rare, wk.morph, wk.female, wk.patternSeed, alpha, wk.region) : null
      if (duel) view.butt(wk, duel, k)
      else view.plain(wk.x + shakeX)
      const cx = view.x
      const spun = this.turns.progress(wk, wk.dir, w.time, turnSeconds(sheet.frameWidth * k))
      dinoTurns.warm(sheet, w.time)
      const leap = act === 'leap' ? ParkSystem.leapProgress(wk) : 0
      if (leap > 0) {
        // Salto: el cuerpo sigue el arco, morro arriba al salir y abajo al entrar.
        ctx.save()
        ctx.translate(Math.round(cx), Math.round(bottom - h / 2))
        ctx.rotate(-wk.dir * Math.cos(leap * Math.PI) * 0.62)
        FieldArt.drawScaled(ctx, this.light.of(sheet.canvas), sx, row * sheet.frameHeight, sheet.frameWidth, sheet.frameHeight, 0, Math.round(h / 2), k, wk.dir === 1)
        ctx.restore()
      } else if (asleep) {
        // Dormido: acurrucado (más bajo) y respirando.
        const breathe = 0.82 + Math.sin(w.time * 2 + wk.phase) * 0.02
        FieldArt.drawScaledXY(ctx, this.light.of(sheet.canvas), sx, row * sheet.frameHeight, sheet.frameWidth, sheet.frameHeight, cx, bottom, k, k * breathe, wk.dir === 1)
      } else if (wk.crib && wk.settle > 0) {
        // (L5·36) En el balancín: las patas siguen la inclinación del tronco.
        ctx.save()
        ctx.translate(Math.round(cx), bottom)
        ctx.rotate(w.park.nursery.tilt * wk.settle)
        FieldArt.drawScaledXY(ctx, this.light.of(sheet.canvas), sx, row * sheet.frameHeight, sheet.frameWidth, sheet.frameHeight, 0, 0, k, k, wk.dir === 1)
        ctx.restore()
      } else if (duel && view.strike) {
        const flip = wk.dir === 1
        FieldArt.drawScaled(ctx, this.light.of(duel.canvas), view.cell * duel.frameWidth, (duel.rows[view.row] ?? 0) * duel.frameHeight, duel.frameWidth, duel.frameHeight, cx + (flip ? -duel.ax : duel.ax) * k, Math.round(bottom + duel.ay * k), k, flip)
      } else if (spun < 1) {
        // Dándose la vuelta: pasa de cara, pisando en el sitio.
        const step = turnStep(spun)
        const near = step === 0 || step === DINO_STEPS
        const img = near ? sheet.canvas : dinoTurns.frame(sheet, step)
        FieldArt.drawScaledXY(ctx, this.light.of(img), near ? sx : 0, near ? row * sheet.frameHeight : 0, near ? sheet.frameWidth : img.width, near ? sheet.frameHeight : img.height, cx, bottom - (step & 1), k, k, pastFront(step) === (wk.dir === 1))
      } else {
        FieldArt.drawScaledXY(ctx, this.light.of(sheet.canvas), sx, row * sheet.frameHeight, sheet.frameWidth, sheet.frameHeight, cx, bottom, k, k, wk.dir === 1)
      }
      if (wet && !flyer && !swimmer && sink === 0 && act !== 'dive' && !(wk.baby && act === 'shelter')) drawRainOnBack(ctx, sheet, cx, bottom, k, wk.dir === 1, w.time, wk.phase)
      if (act === 'shelter' && !wk.baby && wk.pose === 'idle') drawShelterDrips(ctx, cx, bottom, sheet.frameWidth * k * 0.3, bottom - h * 0.42, w.time)
      // Las hojas caen del cesto del comedero o de la mata que mordisquea.
      if (feeding) drawFallingLeaves(ctx, cx + wk.dir * sheet.frameWidth * k * (atFeeder ? 0.52 : 0.4), atFeeder ? GROUND_Y - 46 : GROUND_Y - 14, w.time + wk.phase, atFeeder ? 9 : 5)
      // Una sola estrella por choque: la pone el de la izquierda.
      if (duel && view.hit >= 0 && wk.dir === 1) drawButtStar(ctx, Math.round((wk.minX + wk.maxX) / 2), Math.round(bottom - h * 0.52), view.hit)
      if (sink > 0) {
        ctx.restore()
        wadeRipples(ctx, wk.x, sheet.frameWidth * k * 0.36, w.time + wk.phase, act === 'dive')
      }
      if (alpha) drawAlphaMotes(ctx, wk.x, bottom - h / 2, sheet.frameWidth * k, h, w.time)
      if (crystal) drawCrystalSparks(ctx, wk.x, bottom - h / 2, sheet.frameWidth * k, h, w.time)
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
      if (wk.care !== 'none') this.care.scene(ctx, wk, top, bottom, sheet.frameWidth * k, w.time)
      if (wk.care === 'caress') this.gestures.add(wk, sheet, k, bottom)
    }
    if (w.park.state.nursery) {
      this.field.drawNursery(ctx, w.park)
      this.crib.front(ctx, w)
    }
    this.gestures.draw(ctx, this.light, w.time)
    for (const toy of w.park.care.toys) if (toy.walker) this.care.toy(ctx, toy, w.walkerCenterY(toy.walker) - DISTRICTS.bodyH[SPECIES[toy.walker.species].size] / 2, w.time)
  }

  /** Por encima de todo el parque: Favorito, burbujas de estado y la señal del incidente. */
  private drawParkMarks(ctx: CanvasRenderingContext2D, w: GameWorld): void {
    // (L5·95) En la captura limpia no hay distintivos ni bocadillos.
    if (!this.staged) for (const wk of w.park.walkers) {
      if (!w.park.isLive(wk) || wk.out || wk.tucked > 0 || (!wk.fav && wk.bubble === 'none')) continue
      const sheet = variantSheet(wk.species, wk.rare, wk.morph, wk.female, wk.patternSeed, true, wk.stage === 'alpha', wk.region)
      const h = Math.round(sheet.frameHeight * growth(wk.stage, sheet.frameHeight))
      const diet = SPECIES[wk.species].diet
      const mid = diet === 'flyer' ? (wk.settle >= 1 ? wk.perchY - h / 2 : ParkSystem.flyY(wk, h)) : diet === 'swimmer' ? ParkSystem.swimY(wk, h) : GROUND_Y + 4 + ParkSystem.sink(wk) - h / 2
      const top = Math.round(mid - h / 2)
      if (wk.fav) ctx.drawImage(this.favBadge, Math.round(wk.x + 6), Math.max(24, top - 8))
      // (19) Burbuja de estado sobre la cabeza (aparece y se desvanece).
      if (wk.bubble === 'none') continue
      ctx.globalAlpha = Math.min(1, wk.bubbleT * 3)
      const img = this.bubbles[wk.bubble]
      // Sobre la cabeza, hacia donde mira; si además pide algo, se aparta para no taparlo.
      const aside = Math.round(wk.dir * Math.max(wk.wish === 'none' ? 0 : 25, diet === 'flyer' ? 0 : sheet.frameWidth * growth(wk.stage, sheet.frameHeight) * 0.24))
      ctx.drawImage(img, Math.round(wk.x) - (img.width >> 1) + aside, Math.max(24, top - img.height - 1 - (Math.floor(w.time * 2) % 2)))
      ctx.globalAlpha = 1
    }
    const inc = w.park.incident
    if (inc) this.park.drawIncident(ctx, inc.x, w.time, inc.time)
    if (!this.clean) this.drawWishes(ctx, w)
  }

  /** (Extra·5) Bocadillos con lo que pide cada animal; si queda fuera de la vista, asoman por el borde con su flecha. */
  private drawWishes(ctx: CanvasRenderingContext2D, w: GameWorld): void {
    const cam = w.park.camera.px
    for (const s of w.wishes) {
      const wk = s.walker
      if (!wk || wk.wish === 'none') continue
      const img = this.care.wish(wk.wish, wk.species, wk.baby)
      const x = Math.round(s.x + cam)
      const y = Math.round(s.y + (s.side === 0 ? Math.abs(Math.sin(w.time * 2.6)) * -3 : 0))
      // Entra creciendo y, cuando ya le queda poco, parpadea.
      const born = Math.min(1, (CARE.wishSeconds - wk.wishT) * 4)
      ctx.globalAlpha = wk.wishT < 6 && w.time % 0.6 < 0.2 ? 0.45 : born
      const h = Math.round(img.height * (0.6 + 0.4 * born))
      ctx.drawImage(img, x - (img.width >> 1), y + img.height - h, img.width, h)
      if (s.side !== 0) {
        const d = Math.round(Math.sin(w.time * 5))
        for (let i = 0; i < 5; i++) fill(ctx, x + s.side * (15 + i + d), y + 8 + i, 1, 9 - i * 2, '#f5b83c')
      }
      ctx.globalAlpha = 1
    }
  }

  // ---------------------------------------------------------------- comunes

  private drawAmbient(ctx: CanvasRenderingContext2D, w: GameWorld): void {
    const kind = w.ambient.kind
    const night = this.landPhase === 'night'
    // Con lluvia, mariposas y luciérnagas se resguardan.
    if (kind === 'butterflies' && (w.weather.kind === 'rain' || w.weather.kind === 'storm') && w.settings.weatherEnabled && !(w.mode === 'park' && w.park.state.dome)) return
    for (const m of w.ambient.motes) {
      const x = m.x | 0
      const y = m.y | 0
      if (kind === 'butterflies') {
        if (underwater(w, x, y)) continue
        const i = w.ambient.motes.indexOf(m)
        const img = this.flies[i % this.flies.length]
        if (!img || i >= FLIES) continue
        // De día, mariposas que aletean a rachas y planean; de noche, luciérnagas que laten.
        if (night) ctx.globalAlpha = Math.max(0, Math.sin(m.phase * 0.35 + i))
        const f = night ? 3 : Math.sin(m.phase * 0.21 + i) > 0.6 ? 0 : Math.floor(m.phase * 1.6) % 4
        ctx.drawImage(img, (f === 3 && !night ? 1 : f) * FLY, 0, FLY, FLY, x - 4, y - 4, FLY, FLY)
        ctx.globalAlpha = 1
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
        if (kind === 'leaves') {
          // Hoja de ginkgo: planea de cara, se pone de canto y se deja caer.
          const turn = Math.sin(m.phase * 1.6)
          ctx.fillStyle = LEAF_FALL[w.ambient.motes.indexOf(m) % LEAF_FALL.length] ?? '#f2c23a'
          if (turn > 0.3) {
            ctx.fillRect(x - 1, y, 4, 2)
            ctx.fillRect(x, y + 2, 2, 1)
          } else if (turn > -0.4) ctx.fillRect(x, y, 3, 1)
          else ctx.fillRect(x, y, 1, 3)
          continue
        }
        if (kind === 'marine') {
          ctx.fillStyle = w.ambient.motes.indexOf(m) % 4 === 0 && night ? 'rgba(122, 240, 255, 0.85)' : 'rgba(214, 232, 248, 0.6)'
          ctx.fillRect(x, y, (m.phase | 0) % 3 === 0 ? 2 : 1, 1)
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
    const off = w.mode === 'expedition' ? w.view.px : 0
    for (const p of w.particles.particles) {
      if (p.look !== 'dot') {
        drawFlake(ctx, p, (p.x | 0) - off)
        continue
      }
      ctx.globalAlpha = Math.max(0, 1 - p.age / p.life)
      ctx.fillStyle = p.color
      ctx.fillRect((p.x | 0) - off, p.y | 0, p.size, p.size)
    }
    ctx.globalAlpha = 1
  }

  private drawFloats(ctx: CanvasRenderingContext2D, w: GameWorld): void {
    ctx.textAlign = 'center'
    const off = w.mode === 'expedition' ? w.view.px : 0
    // Con un cartel puesto, lo que cruza por él sube solo hasta su borde de abajo.
    const sign = w.mode === 'expedition' && (this.bossBanner > 0 || this.waveBanner > 0) ? bannerTop(viewWidth(ctx), this.hudBottom) + 30 + FLOAT_ROOM : 0
    const reach = (this.bossBanner > 0 ? 260 : this.waveW) / 2 + 50
    const list = w.floats.items
    for (let i = 0; i < list.length; i++) {
      const f = list[i]
      if (!f) continue
      const wide = viewWidth(ctx)
      let x = (f.x | 0) - off
      // Una frase de algo que está a la vista se lee entera aunque quede junto al borde.
      if (f.text.length > FLOAT_PHRASE && x >= 0 && x <= wide) {
        const half = Math.min(wide / 2, (f.text.length * (f.big ? FLOAT_GLYPH.big : FLOAT_GLYPH.small)) / 2 + 3)
        x = Math.round(Math.max(half, Math.min(wide - half, x)))
      }
      const life = Math.max(0, 1 - f.age / FLOATING_TEXT.life)
      // Sube entero por debajo del HUD y de la barra de recorrido: ninguno acaba tapado.
      const top = Math.max(12, Math.abs(x - wide / 2) < reach ? sign : 0, x < this.hudRight ? this.hudBottom + FLOAT_ROOM : 0, this.navBottom > 0 && x > wide - NAV_ROOM ? this.navBottom + FLOAT_ROOM : 0)
      let y = (f.y + Math.max(0, top - (f.y - FLOATING_TEXT.rise * life))) | 0
      // Dos frases que coinciden en el mismo sitio van una debajo de otra (las cifras sueltas sí pueden amontonarse).
      if (f.text.length > FLOAT_PHRASE) for (let j = 0; j < i; j++) {
        const o = list[j]
        const at = this.floatY[j] ?? 0
        if (o && o.text.length > FLOAT_PHRASE && Math.abs(o.x - f.x) < 100 && Math.abs(at - y) < FLOAT_LINE) y = at + FLOAT_LINE
      }
      this.floatY[i] = y
      ctx.font = f.big ? FONT : SMALL_FONT
      ctx.globalAlpha = life
      ctx.fillStyle = OUTLINE
      ctx.fillText(f.text, x + 1, y + 1)
      ctx.fillStyle = f.color
      ctx.fillText(f.text, x, y)
    }
    ctx.globalAlpha = 1
    ctx.textAlign = 'left'
  }

  /** Renglones de un aviso, calculados una sola vez (los idiomas largos necesitan dos o tres). */
  private toastLines(ctx: CanvasRenderingContext2D, toast: Toast, wide: number): readonly string[] {
    const known = this.toastCache.get(toast)
    if (known) return known
    const lines: string[] = []
    let line = ''
    // Solo se corta en espacios normales: los duros («12 %», « : ») mantienen unido lo que va junto.
    for (const word of toast.text.split(' ')) {
      const next = line === '' ? word : `${line} ${word}`
      if (line !== '' && lines.length < TOAST_LINES - 1 && ctx.measureText(next).width > wide - 14) {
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
    if (this.toastA <= 0) return
    const small = width < SMALL_SCENE
    const tw = small ? TOAST_W_SMALL : TOAST_W
    const crowded = this.hudRight > width - tw - 12
    let y = 4 + Math.ceil(Math.max(this.navBottom, crowded ? this.hudBottom : 0))
    // En una ventana pequeña taparían la escena: solo el último.
    const list = w.toasts.items
    for (let k = small ? Math.max(0, list.length - 1) : 0; k < list.length; k++) {
      const t = list[k] as Toast
      const fade = Math.min(1, t.time * 4, (t.life - t.time) * 3)
      ctx.globalAlpha = Math.max(0, fade * this.toastA)
      const x = width - tw - 8
      ctx.font = SMALL_FONT
      const lines = this.toastLines(ctx, t, tw)
      const h = (lines.length === 0 ? 15 : 13) + lines.length * TOAST_LINE_H
      ctx.fillStyle = OUTLINE
      ctx.fillRect(x - 1, y - 1, tw + 2, h + 2)
      ctx.fillStyle = '#1a2421'
      ctx.fillRect(x, y, tw, h)
      ctx.fillStyle = '#e7e5e4'
      for (let i = 0; i < lines.length; i++) ctx.fillText(lines[i] ?? '', x + 8, y + 19 + i * TOAST_LINE_H, tw - 14)
      ctx.fillStyle = t.color
      ctx.fillRect(x, y, 3, h)
      ctx.font = FONT
      ctx.fillText(t.title, x + 8, y + 10, tw - 14)
      y += h + 4
    }
    ctx.globalAlpha = 1
  }
}

function bar(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, ratio: number, color: string): void {
  const r = Math.max(0, Math.min(1, ratio))
  fill(ctx, x - 1, y - 1, w + 2, 5, OUTLINE)
  fill(ctx, x, y, w, 3, '#1a2421')
  fill(ctx, x, y, Math.round(w * r), 3, color)
  fill(ctx, x, y, Math.round(w * r), 1, '#ffffff33')
}

/** Dónde va el cartel del Hito o de la oleada: en una ventana pequeña, pegado al HUD, para tapar cielo y no animales. */
function bannerTop(width: number, hudBottom: number): number {
  return width < SMALL_SCENE ? Math.ceil(hudBottom) + 3 : 40
}

/** Columna que borra la escena poco a poco hacia el borde izquierdo (se pinta con `destination-out`). */
function edgeFade(): HTMLCanvasElement {
  const c = createCanvas(EDGE_FADE, GAME_HEIGHT)
  const g = ctx2d(c)
  for (let x = 0; x < EDGE_FADE; x++) {
    const k = 1 - (x + 0.5) / EDGE_FADE
    g.globalAlpha = k * k * (3 - 2 * k)
    g.fillStyle = '#000'
    g.fillRect(x, 0, 1, GAME_HEIGHT)
  }
  return c
}

/** (L5·78) Claro del cursor: se borra del todo en el centro y se deshace hacia fuera. */
function spotArt(): HTMLCanvasElement {
  const n = HOVER_SPOT.radius * 2
  const c = createCanvas(n, n)
  const g = ctx2d(c)
  const r = g.createRadialGradient(n / 2, n / 2, 0, n / 2, n / 2, n / 2)
  for (let k = 0; k <= 8; k++) {
    const u = k / 8
    // Meseta en el centro y borde suave.
    const v = Math.max(0, Math.min(1, (1 - u) / 0.62))
    r.addColorStop(u, `rgba(0, 0, 0, ${v * v * (3 - 2 * v)})`)
  }
  g.fillStyle = r
  g.fillRect(0, 0, n, n)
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

/** Escala del dibujo según la etapa de crecimiento. */
function growth(stage: GrowthStage, frameHeight: number): number {
  return stage === 'hatchling' ? GROWTH.hatchlingScale : stage === 'juvenile' ? GROWTH.juvenileScale : stage === 'alpha' ? Math.min(GROWTH.alphaScale, MAX_DINO_H / frameHeight) : 1
}

/** ¿Queda ese punto de la pantalla bajo la superficie de un estanque del Oceanario? */
function underwater(w: GameWorld, x: number, y: number): boolean {
  return w.mode === 'park' && !w.tourShown && y > DISTRICTS.surface - 4 && w.park.inTank(x + w.park.camera.px)
}

/**
 * (L2·7) Estación del parque: un velo de color muy suave y partículas propias (pétalos en primavera,
 * luciérnagas en verano, hojas doradas en otoño, nieve ligera en invierno). Fórmulas del tiempo, sin estado.
 */
function drawSeason(ctx: CanvasRenderingContext2D, w: GameWorld, width: number): void {
  const { season, time } = w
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
    if (underwater(w, x, y)) continue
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

