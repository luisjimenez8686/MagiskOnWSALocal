import './style.css'
import './ui/ui.css'
import { toCsv } from '../shared/csv'
import { STEAM_OFFLINE, STRIP_HEIGHTS, stripHeight, type ExtraKeyStatus, type PresenceReport, type SaveSlot, type TrayPref, type WindowPrefs } from '../shared/ipc'
import { AmbientSoundscape } from './audio/AmbientSoundscape'
import { PEAK, Shares } from './audio/Limiter'
import type { SoundPlace } from './audio/places'
import type { StudyLevels } from './game/audio/StudyMix'
import { MusicPlayer } from './audio/MusicPlayer'
import { SoundSystem, type SoundName } from './audio/SoundSystem'
import { FpsMeter } from './engine/FpsMeter'
import { GameLoop } from './engine/GameLoop'
import { MusicSystem, trackNameFromPath, type MusicTrack } from './game/audio/MusicSystem'
import { BATTERY_FPS, DIAGNOSTIC, DUCK, GAME_HEIGHT, HIDDEN_TICK_MS, MINI_STRIP, SAVE, SITE_PITCH, siteOf, TARGET_FPS } from './game/config'
import type { GameEvent as FxEvent, VocalFamily } from './game/events/FxEvents'
import { GameWorld } from './game/GameWorld'
import { setRarityMarks } from './game/speciesCatalog'
import { DEMO_MODE } from './game/demo'
import { parseSaveText } from './game/SaveSystem'
import { previewOf, saveVersionOf } from './game/SavePreview'
import { isCalm, isQuiet, parseSettings, studyLevels, WINDOW_PROFILES, type PomoBell, type Settings } from './game/Settings'
import { focusRows } from './game/wellbeing/focusRows'
import { getLocale, LOCALE_INFO, onLocaleChange, resolveLocale, setLocale, t } from './i18n'
import { ClickThroughController } from './input/ClickThroughController'
import { PointerInput } from './input/PointerInput'
import { createSaveStore } from './platform/SaveStore'
import { leaveCarry, takeCarry } from './platform/slotCarry'
import { APP_VERSION, DEBUG_BUILD } from './platform/build'
import { diagnosticText, ErrorLog } from './platform/diagnostics'
import { createPlatformBridge, STORE, type PlatformSource } from './platform/PlatformBridge'
import { steamPresence } from './platform/steamPresence'
import { steamStatValues } from './platform/steamStats'
import { Renderer } from './render/Renderer'
import { densityFor } from './render/screen'
import { renderStatsCard } from './render/StatsCard'
import { baseTheme } from './game/packs/PackSchema'
import type { PackFile } from './game/packs/PackRegistry'
import { isSea } from './game/world/biomes'
import { setPackUniforms } from './render/people/specialists'
import { dressTheme } from './ui/packTheme'
import { Coach } from './ui/Coach'
import { CommandBar } from './ui/commandBar'
import { bindCommand } from './ui/commandKeys'
import { MiniBar } from './ui/MiniBar'
import { WindowBar } from './ui/WindowBar'
import { DoctorCard } from './ui/DoctorCard'
import { ReturnCard } from './ui/ReturnCard'
import { AttackPrompt } from './ui/attackPrompt'
import { ForkPrompt } from './ui/forkPrompt'
import { Hud } from './ui/Hud'
import { IslandNav } from './ui/IslandNav'
import { MineNav } from './ui/MineNav'
import { NowPlaying } from './ui/NowPlaying'
import { SkyNav } from './ui/SkyNav'
import { ParkNav } from './ui/ParkNav'
import { confirmImport } from './ui/ImportDialog'
import { PhotoMode } from './ui/PhotoMode'
import { Tablet } from './ui/Tablet'
import { Tooltip } from './ui/Tooltip'
import { bindKeys } from './ui/keyboard'
import type { UiActions } from './ui/types'

/**
 * Arranque del renderer: simulación (GameWorld) + dibujo (Renderer) + UI (Tableta de Campo y HUD)
 * + plataforma (guardado atómico, Steam, audio). La lógica no conoce el DOM: aquí se conecta todo.
 */
const found = document.querySelector<HTMLCanvasElement>('#game')
if (!found) throw new Error('Falta #game en index.html')
const canvas: HTMLCanvasElement = found
const ctx2d = canvas.getContext('2d')
if (!ctx2d) throw new Error('Canvas 2D no disponible')
const ctx: CanvasRenderingContext2D = ctx2d
const uiRoot = document.querySelector<HTMLDivElement>('#ui-root') ?? document.body

const bridge = window.amberFrontier
const saveStore = createSaveStore(bridge, window.localStorage, SAVE.key)
// (L5·98) Antes que nada: así el diagnóstico también cuenta lo que falle al arrancar.
const errors = new ErrorLog()
window.addEventListener('error', (e) => errors.add(e.error ?? e.message, Date.now()))
window.addEventListener('unhandledrejection', (e) => errors.add(e.reason, Date.now()))
const fps = new FpsMeter(DIAGNOSTIC.frames, DIAGNOSTIC.gap)
const world = new GameWorld()
const renderer = new Renderer()
// Depuración local: `?debug` expone el mundo en la consola (no existe en la compilación normal).
const DEBUG = DEBUG_BUILD && new URLSearchParams(location.search).has('debug')
if (DEBUG) (window as unknown as { amberDebug: GameWorld }).amberDebug = world
/** (L3·50) Modo Captura: solo existe en desarrollo y nunca lee ni escribe la partida real. */
world.sails = true
world.phenomena.seed = Date.now() % 9973
const TRAILER = import.meta.env.DEV && new URLSearchParams(location.search).has('trailer')
let trailer: { afterDraw(): void } | null = null
const stored = TRAILER ? null : await saveStore.load()
const loaded = stored ? parseSaveText(stored.text) : null
if (loaded) world.load(loaded, Date.now())
// Hay una partida que esta versión no sabe leer: antes de empezar otra se guarda una copia aparte.
else if (stored && (stored.text !== null || stored.error !== undefined)) await saveStore.archive(saveStore.slot)
// (L5·92) Una partida nueva empieza con los ajustes que había en la anterior.
const carried = TRAILER ? null : takeCarry(window.sessionStorage)
if (carried) {
  if (!loaded) world.settings = parseSettings(carried.settings)
  document.documentElement.classList.add('leaving')
}
setLocale(resolveLocale(world.settings.locale, navigator.language))
document.documentElement.lang = LOCALE_INFO[getLocale()].htmlLang

function saveText(): string {
  return JSON.stringify(world.toSaveData(Date.now()))
}
function persist(): void {
  if (TRAILER) return
  saveStore.write(saveText())
}
function windowPrefsOf(s: Settings): WindowPrefs {
  return { streamer: s.streamer, strip: s.strip, anchor: s.anchor, uiScale: s.uiScale, autoHideFullscreen: s.autoHideFullscreen, focusView: s.viewMode === 'focus', edge: s.edge, peaceful: s.peaceful, meeting: s.meeting, meetingKey: s.meetingKey, ducked: s.ducked, duckKey: s.duckKey, pomoKey: s.pomoKey, shotKey: s.shotKey }
}
const syncMain = (): void => {
  const s = world.settings
  bridge?.syncSettings({ muted: s.muted, activityEnabled: s.activityEnabled, openAtLogin: s.openAtLogin, locale: getLocale(), window: windowPrefsOf(s) })
}
/** (F6·46/50) Alto visible de la franja (96, 140, 175 o 210 px) y escala de la UI, como variables CSS. */
let strip: number = GAME_HEIGHT
/** (L5·96) Lo que pide el sistema, mientras nadie toque el ajuste. */
const calmQuery = window.matchMedia('(prefers-reduced-motion: reduce)')
calmQuery.addEventListener('change', () => applyLayout())
/** Pantalla → coordenadas lógicas de la franja (que mide 140 px de alto se vea del tamaño que se vea). */
const toGame = (): number => GAME_HEIGHT / strip
/** El lienzo se acaba de borrar por un cambio de tamaño: hay que repintarlo aunque la escena esté congelada. */
let canvasCleared = false
/** Lo que falta para poner al día la interfaz (4 Hz); a 1 lo hace en el fotograma siguiente. */
let uiTimer = 0
/** Por debajo de este ancho (px, sin contar la escala de la interfaz) la ventana es pequeña y las barras se recogen. */
const SNUG = 760
/** (L5·76) Cinta mínima de 48 px: sin escena, HUD ni avisos. */
const isMini = (): boolean => world.settings.strip === 'mini'
function applyLayout(): void {
  const s = world.settings
  strip = stripHeight(windowPrefsOf(s))
  const root = document.documentElement.style
  root.setProperty('--strip', `${strip}px`)
  root.setProperty('--ui-scale', String(s.uiScale))
  canvas.style.height = `${strip}px`
  document.documentElement.classList.toggle('edge-top', s.edge === 'top')
  document.documentElement.classList.toggle('mini', isMini())
  // (L3·37) Modo Reunión: franja y HUD al 40 % (solo CSS).
  document.documentElement.classList.toggle('meeting', s.meeting)
  // (L3·43) Tema de la Tableta y el HUD: solo variables CSS.
  // (L5·10) El de un paquete parte de uno del juego (claro u oscuro, para los avisos) y cambia sus variables.
  const pack = world.packs.theme(s.packTheme)
  document.documentElement.dataset['theme'] = pack ? baseTheme(pack) : s.theme
  dressTheme(root, pack)
  setRarityMarks(s.colorblind)
  // (L5·96) Menos movimiento y letra clara: también son solo CSS y una marca que lee el dibujo.
  world.still = s.reduceMotion ?? calmQuery.matches
  document.documentElement.classList.toggle('still', world.still)
  document.documentElement.classList.toggle('clean-font', s.cleanFont)
  // Los lados que dan al escritorio se difuminan, para que la escena no acabe en un corte.
  renderer.fadeLeft = s.anchor === 'right' || s.anchor === 'center' || s.anchor === 'cornerRight'
  renderer.fadeRight = s.anchor === 'left' || s.anchor === 'center' || s.anchor === 'cornerLeft'
  resize()
}

// ---------- Audio ----------
const sound = new SoundSystem()
const soundscape = new AmbientSoundscape()
const music = new MusicSystem(world.rng)
const musicReader = typeof bridge?.readMusicFile === 'function' ? (p: string) => bridge.readMusicFile(p) : null
const musicPlayer = new MusicPlayer(musicReader, (track) => music.dropTrack(track.id))
// (L5·85) Al acabar su vuelta, una favorita deja paso a la siguiente.
musicPlayer.onTurn = () => (music.upNext === null ? null : music.turnFavourite())
/** (L5·90) Hasta dónde puede llegar cada salida; (L5·82) el tiempo y la fiesta que hacen en el Parque. */
const shares = new Shares()
const outputs = { music: 0, fx: 0, nature: 0 }
const air = { rain: false, fest: 0 }
/** Las pistas propias, por su nombre de archivo o, en el Modo Streamer (L5·95), solo por su número. */
function rebuildTracks(): void {
  const custom: MusicTrack[] = musicReader
    ? world.settings.musicTracks.map((p, i) => ({ id: `c:${p}`, name: world.settings.streamer ? t('music.ownTrack', { n: i + 1 }) : trackNameFromPath(p), kind: 'custom', ref: p }))
    : []
  music.setTracks(custom)
}

const ABILITY_SOUND: Readonly<Record<string, SoundName>> = { flare: 'flare', calmProtocol: 'calm', burst: 'darts', scan: 'scan', perimeter: 'flow', turret: 'scan' }
/** Emergencia de contención: aviso breve, dardos, onda de calma, drones, alivio y vuelta a casa. */
const EMERGENCY_SOUND = { alert: 'alarm', engage: 'dart', dart: 'dart', ultimate: 'shock', backup: 'scan', sedated: 'stabilize', resolved: 'resolved', bounce: 'shock', net: 'rope', buoy: 'sonar', barrier: 'dome', lure: 'pickup' } as const satisfies Record<Extract<FxEvent, { type: 'emergency' }>['stage'], SoundName>
/** (L5·21) Costra, roca firme y lecho del fósil: el pico suena distinto en cada capa. */
const DIG_SOUND = ['pick', 'pickFirm', 'pickBone'] as const satisfies readonly SoundName[]
/** Trabajo de campo: sonar al llegar a un yacimiento, pico mientras se excava y acorde cálido al poner a salvo a un animal. */
function stationSound(e: Extract<FxEvent, { type: 'station' }>): SoundName | null {
  if (e.kind === 'containment') return e.stage === 'done' ? 'stabilize' : null
  if (e.stage === 'work') return DIG_SOUND[e.layer ?? 0]
  if (e.stage === 'start') return e.kind === 'excavation' ? 'sonar' : null
  return e.kind === 'rescue' || e.kind === 'apex_milestone' ? 'stabilize' : null
}
/** La mina: cada golpe, cada piedra y la jaula. */
const SKY_SOUND = { spool: 'spool', land: 'settle', glide: 'glide', rope: 'rope', plank: 'timber', bridge: 'bridge', work: 'chip', pick: 'gem', balloon: 'gem', find: 'discovery', resin: 'resin', zip: 'zipline', unhook: 'landing', rest: 'rest' } as const satisfies Record<Extract<FxEvent, { type: 'sky' }>['what'], SoundName>
const MINE_SOUND = { pick: 'dig', break: 'crumble', gem: 'gem', torch: 'torch', timber: 'timber', cart: 'cart', lift: 'lift', stop: 'clank', find: 'discovery', cable: 'cable', slab: 'slab', unseal: 'unseal', grotto: 'grotto', seeds: 'seeds', rest: 'rest' } as const satisfies Record<Extract<FxEvent, { type: 'mine' }>['what'], SoundName>
/** «El Acecho»: lo que se oye desde el puesto. El latido y el resuello van aparte, con la fuerza de cada momento. */
const STALK_SOUND: Readonly<Partial<Record<Extract<FxEvent, { type: 'stalk' }>['what'], SoundName>>> = { trail: 'stare', sniff: 'sniff', look: 'stare', still: 'hush', safe: 'pickup', snap: 'twig', climax: 'discovery', spotted: 'warn', halt: 'crumble', lost: 'resolved', ambush: 'warn', face: 'stare', stand: 'dome', rush: 'gallop', held: 'flash', slip: 'crumble', calm: 'stabilize', hit: 'chomp', snatch: 'spill', cage: 'cable', landed: 'clank', dart: 'dart', flare: 'pickup', beat: 'heart', breath: 'breath' }
/** (L4·86) Campana elegida para el fin del Pomodoro. */
const BELL_SOUND: Readonly<Record<PomoBell, SoundName>> = { field: 'bellField', harp: 'bellHarp', sonar: 'bellSonar' }
function soundFor(e: FxEvent): SoundName | null {
  switch (e.type) {
    case 'click': return 'click'
    case 'command': return e.on ? 'pickup' : 'click'
    case 'track': return 'pickup'
    case 'dna': return 'pickup'
    case 'photo': return 'shutter'
    case 'sketch': return 'sketch'
    case 'fork': return 'fork'
    case 'supply': return 'bellField'
    case 'seal': return 'inclusion'
    case 'tour': return 'notify'
    case 'setSail': return 'bellSonar'
    case 'landfall': return 'settle'
    case 'phenomenon': return 'bellHarp'
    case 'sonar': return 'sonar'
    case 'flow': return 'flow'
    case 'rescue': return 'rescue'
    case 'hatch': return 'hatch'
    case 'levelUp': return 'levelUp'
    case 'ability': return ABILITY_SOUND[e.id] ?? null
    case 'waveEvent': return e.kind === 'ambush' ? 'warn' : e.kind === 'meteors' ? 'flow' : 'notify'
    case 'dome': return 'dome'
    // (L5·10) Con la campana en la plaza, una contención se celebra con su toque.
    case 'emergency': return e.stage === 'resolved' && world.honour.slots.includes('bell') ? 'bellField' : EMERGENCY_SOUND[e.stage]
    case 'station': return stationSound(e)
    // Al bajar suenan las poleas (L5·86); el mecanismo que sube es otro.
    case 'mine': return e.what === 'lift' && world.riding === 'down' ? null : MINE_SOUND[e.what]
    case 'sky': return SKY_SOUND[e.what]
    // Bajo el agua no hay mordisco: es la jaula la que recibe el golpe.
    case 'stalk': return e.what === 'hit' && isSea(world.expedition.biome) ? 'ram' : (STALK_SOUND[e.what] ?? null)
    case 'fever': return 'notify'
    case 'incident': return 'warn'
    case 'incidentResolved': return 'resolved'
    case 'coin': return 'coin'
    case 'complete': return 'chest'
    case 'skeletonDone': return 'skeleton'
    case 'inclusion': return 'inclusion'
    case 'comboUlt': return 'combo'
    case 'eyeDone': return 'eyeDone'
    case 'achievement': return 'notify'
    case 'pomodoroDone': return BELL_SOUND[world.settings.pomoBell]
    default: return null
  }
}

/** Aplica los ajustes a todo lo que no es lógica (audio, render, CSS). */
function applySettings(): void {
  const s = world.settings
  // (L5·9) Atenuado: los tres sonidos (efectos, lugar y música) bajan juntos, con su fundido.
  const dim = s.ducked ? DUCK.level : 1
  sound.setVolume(s.volume, dim)
  music.dim = dim
  sound.setMuted(isQuiet(s))
  sound.profile = s.uiSound
  music.applyPrefs(s)
  renderer.debugHitboxes = DEBUG_BUILD && s.debugHitboxes
  // El silencio general no la para: se duerme sola y vuelve al quitarlo.
  if (s.musicMuted) music.pause()
  applyLayout()
}

// ---------- Steam ----------
const steam = createPlatformBridge(bridge)
const achievementListeners: ((id: string) => void)[] = []
const steamSource: PlatformSource = {
  unlockedAchievements: () => world.achievements.list(),
  onAchievement: (fn) => achievementListeners.push(fn),
  stats: () => steamStatValues(world.stats),
  presence: () => steamPresence(world),
}
void steam.attach(steamSource)

// ---------- UI: Tableta de Campo + HUD ----------
if (DEBUG) (window as unknown as { amberSetSettings: typeof changeSettings }).amberSetSettings = changeSettings
function changeSettings(patch: Partial<Settings>): void {
  const prevLocale = world.settings.locale
  const wasMeeting = world.settings.meeting
  const wasStreamer = world.settings.streamer
  const wasMusicOff = world.settings.musicMuted
  // (L5·76) Al encogerse a la cinta se recuerda el alto al que volver.
  const from = world.settings.strip
  world.settings = { ...world.settings, ...patch, ...(patch.strip === 'mini' && from !== 'mini' ? { stripBack: from } : null) }
  // Al mover la mesa de ambiente se oye un momento, aunque ahora no tocara.
  if (patch.mixRain !== undefined || patch.mixFire !== undefined || patch.mixSea !== undefined || patch.mixCave !== undefined || patch.mixBreeze !== undefined) studyUntil = performance.now() + STUDY_PREVIEW_MS
  applySettings()
  applyPower()
  if (wasMusicOff && !world.settings.musicMuted) music.play()
  if (world.settings.meeting && !wasMeeting) enterMeeting()
  if (patch.locale !== undefined && patch.locale !== prevLocale && patch.locale !== null) setLocale(patch.locale)
  if (patch.parkTour !== undefined) world.tourAsked = patch.parkTour
  // (L5·95) Los nombres de lo tuyo se ocultan, o vuelven, al momento.
  if (world.settings.streamer !== wasStreamer || (world.settings.streamer && world.settings.locale !== prevLocale)) rebuildTracks()
  syncMain()
  persist()
}

/** (L3·37) En una reunión no debe quedar nada abierto ni ningún aviso a medias. */
function enterMeeting(): void {
  tablet.close()
  world.toasts.items.length = 0
}
/** (L5·76) De la cinta mínima al alto de antes. */
function growStrip(): void {
  if (!isMini()) return
  changeSettings({ strip: world.settings.stripBack })
  tablet.rebuild()
}

let importing = false
/** Lo que tarda en apagarse la escena antes de abrir otra partida (como en el CSS). */
const SLOT_FADE_MS = 280
async function importSave(): Promise<void> {
  if (importing) return
  const r = await saveStore.importSave()
  if (r.canceled) return
  const g = r.ok ? parseSaveText(r.data) : null
  if (!g || r.data === null) {
    world.toasts.push(t('toast.importFailed'), t('toast.importFailedText'), '#f87171', 5)
    return
  }
  // (L3·47) Nada se sobrescribe hasta confirmar la comparación.
  importing = true
  const mine = parseSaveText(saveText())
  const ok = mine === null || (await confirmImport(uiRoot, previewOf(mine, SAVE.version), previewOf(g, saveVersionOf(r.data))))
  importing = false
  if (!ok) return
  world.load(g, Date.now())
  world.returnReport = null
  setLocale(resolveLocale(world.settings.locale, navigator.language))
  applySettings()
  applyPower()
  rebuildTracks()
  syncMain()
  saveStore.writeNow(saveText())
  tablet.rebuild()
  relabelBars()
  world.toasts.push(t('toast.imported'), '', '#f59e0b', 4)
}

/** (L5·92) Abre otra de las tres partidas: guarda esta, se apaga la escena y la ventana arranca de nuevo con la elegida. */
let switching = false
async function openSlot(slot: SaveSlot): Promise<void> {
  if (switching || importing || slot === saveStore.slot) return
  switching = true
  if (!saveStore.writeNow(saveText()) || !(await saveStore.select(slot))) {
    switching = false
    world.toasts.push(t('toast.slotFailed'), t('toast.slotFailedText'), '#f87171', 5)
    return
  }
  leaveCarry(window.sessionStorage, { slot, settings: world.settings })
  tablet.close()
  document.documentElement.classList.add('leaving')
  setTimeout(() => location.reload(), SLOT_FADE_MS)
}

async function savePngTo(url: string, name: string, toastKey: 'toast.cardSaved' | 'toast.postcardSaved' | 'toast.stripSaved' | 'toast.careerSaved' | null): Promise<boolean> {
  if (bridge) {
    const ok = await bridge.savePng(url, name)
    if (ok && (toastKey || world.settings.streamer)) world.toasts.push(t(world.settings.streamer ? 'toast.cleanSaved' : toastKey ?? 'toast.cardSaved'), '', '#f59e0b', 3)
    return ok
  } else {
    const a = document.createElement('a')
    a.href = url
    a.download = name
    a.click()
    return true
  }
}

function cardDataUrl(): string {
  return renderStatsCard(world).toDataURL('image/png')
}

const actions: UiActions = {
  setSettings: changeSettings,
  exportSave: () => {
    void saveStore.exportSave(saveText()).then((r) => {
      if (r.ok) world.toasts.push(t('toast.exported'), '', '#f59e0b', 3)
    })
  },
  importSave: () => void importSave(),
  slots: async () => (await saveStore.slots()).map((s) => (s.slot === saveStore.slot ? { ...s, text: saveText(), broken: false } : s)),
  slot: () => saveStore.slot,
  openSlot: (slot) => void openSlot(slot),
  clearSlot: async (slot) => {
    if (slot === saveStore.slot) return
    if (await saveStore.archive(slot)) world.toasts.push(t('toast.slotCleared', { n: slot }), t(bridge ? 'toast.slotClearedText' : 'toast.slotClearedWeb'), '#f59e0b', 6)
    else world.toasts.push(t('toast.slotFailed'), t('toast.slotFailedText'), '#f87171', 5)
  },
  exportCard: () => void savePngTo(cardDataUrl(), 'amber-frontier-card.png', 'toast.cardSaved'),
  copyCard: () => {
    void bridge?.copyImage(cardDataUrl()).then((ok) => {
      if (ok) world.toasts.push(t('toast.cardCopied'), '', '#f59e0b', 3)
    })
  },
  // (L2·43) Postal al portapapeles.
  copyPostcard: () => {
    void bridge?.copyImage(renderer.postcard(world).toDataURL('image/png')).then((ok) => {
      if (ok) world.toasts.push(t('toast.postcardCopied'), '', '#f59e0b', 3)
    })
  },
  nowPlaying,
  musicOn: () => music.playing && !world.settings.musicMuted && !world.settings.natureOnly,
  toggleMusic: () => {
    // Con la música apagada en Ajustes o en «Solo naturaleza», el botón la enciende; si no, pausa o sigue por donde iba.
    if (world.settings.musicMuted || world.settings.natureOnly) {
      changeSettings({ musicMuted: false, natureOnly: false })
      music.play()
    } else music.toggle()
    tickAudio()
  },
  turnFavourite: (d) => {
    music.turnFavourite(d)
    tickAudio()
  },
  musicScene: () => musicPlayer.scene,
  uiSound: (name) => {
    if (name === 'tab') sound.play('tab', world.settings.officeMode)
    else sound.play(BELL_SOUND[name])
  },
  pickMusic: () => {
    if (typeof bridge?.pickMusicFiles !== 'function') return
    void bridge.pickMusicFiles().then((picked) => {
      if (picked.length === 0) return
      changeSettings({ musicTracks: [...new Set([...world.settings.musicTracks, ...picked])], musicSource: 'local', musicMuted: false })
      rebuildTracks()
      music.play()
      tablet.rebuild()
    })
  },
  openPhoto,
  cleanShot,
  exportPostcard: () => void savePngTo(renderer.postcard(world).toDataURL('image/png'), 'amber-frontier-postal.png', 'toast.postcardSaved'),
  exportStrip: (img) => void savePngTo(img.toDataURL('image/png'), 'amber-frontier-safari.png', 'toast.stripSaved'),
  copyStrip: (img) => {
    void bridge?.copyImage(img.toDataURL('image/png')).then((ok) => {
      if (ok) world.toasts.push(t('toast.stripCopied'), '', '#f59e0b', 3)
    })
  },
  exportCareer: (img) => void savePngTo(img.toDataURL('image/png'), 'amber-frontier-carrera.png', 'toast.careerSaved'),
  copyCareer: (img) => {
    void bridge?.copyImage(img.toDataURL('image/png')).then((ok) => {
      if (ok) world.toasts.push(t('toast.careerCopied'), '', '#f59e0b', 3)
    })
  },
  exportVisitPostcard: () => {
    const card = world.visit.card
    if (card) void savePngTo(renderer.postcard(world, card).toDataURL('image/png'), 'amber-frontier-visita.png', 'toast.postcardSaved')
  },
  tabletOpened: () => undefined,
  showTab: (id, anchor) => tablet.show(id, anchor),
  applyProfile: (id) => {
    changeSettings(WINDOW_PROFILES[id])
    tablet.rebuild()
    relabelBars()
  },
  power: () => ({ battery: onBattery, saving: world.lowPower }),
  meetingKeyFree: () => meetingKeyFree,
  duckKeyFree: () => duckKeyFree,
  extraKeysFree: () => extraKeys,
  save: persist,
  // (L5·79) En la app lo escribe el proceso principal donde diga el jugador; en el navegador se descarga.
  exportFocus: () => {
    const rows = focusRows(world.focusLog.days, world.dayLog.days, [t('csv.date'), t('csv.minutes'), t('csv.tag'), t('csv.pomodoros')], (tag) => t(`focus.${tag}`))
    const done = (ok: boolean): void => {
      if (ok) world.toasts.push(t('toast.csvSaved'), '', '#f59e0b', 3)
    }
    if (typeof bridge?.exportCsv === 'function') {
      void bridge.exportCsv(rows).then(done)
      return
    }
    const a = document.createElement('a')
    const url = URL.createObjectURL(new Blob([toCsv(rows)], { type: 'text/csv;charset=utf-8' }))
    a.href = url
    a.download = 'amber-frontier-enfoque.csv'
    a.click()
    window.setTimeout(() => URL.revokeObjectURL(url), 10000)
    done(true)
  },
  steamStatus: () => (bridge ? steam.status : STEAM_OFFLINE),
  diagnostic,
  desktop: bridge !== undefined,
  reloadPacks,
  openPacks: () => {
    void bridge?.openPacksFolder().then((ok) => {
      if (!ok) world.toasts.push(t('toast.packsFolder'), '', '#fb923c', 4)
      return reloadPacks()
    })
  },
}

// ---------- (L5·10) Paquetes cosméticos ----------
/** Lo leído por el proceso principal se vuelve a comprobar aquí antes de usarlo. */
function wearPacks(files: readonly PackFile[]): void {
  world.loadPacks(files)
  setPackUniforms(world.packs.looks)
  applyLayout()
  tablet.rebuild()
}
async function reloadPacks(): Promise<void> {
  if (typeof bridge?.listPacks !== 'function') return
  try {
    wearPacks(await bridge.listPacks())
  } catch {
    // Sin carpeta de paquetes se juega con lo de serie.
  }
}
if (DEBUG) (window as unknown as { amberPacks: typeof wearPacks }).amberPacks = wearPacks

const hud = new Hud(uiRoot, world, { tablet: () => tablet.toggle(), photo: () => openPhoto(), set: (patch) => changeSettings(patch) })
const attack = new AttackPrompt(uiRoot, world)
const fork = new ForkPrompt(uiRoot, world)
const playing = new NowPlaying(uiRoot)
const winBar = new WindowBar(uiRoot, world, {
  set: (patch) => changeSettings(patch),
  act: typeof bridge?.windowAction === 'function' ? (action) => bridge.windowAction(action) : null,
  more: () => tablet.show('settings', 'window'),
})
const miniBar = new MiniBar(uiRoot, world, { grow: growStrip, tablet: () => tablet.toggle(), win: bridge ? { minimize: () => winBar.minimize(), close: () => winBar.askClose() } : null })
const parkNav = new ParkNav(uiRoot, world, (patch) => changeSettings(patch), () => actions.exportVisitPostcard())
const islandNav = new IslandNav(uiRoot, world)
const mineNav = new MineNav(uiRoot, world)
const skyNav = new SkyNav(uiRoot, world)
const commandBar = new CommandBar(uiRoot, world)
const navBars = [parkNav, islandNav, mineNav, skyNav] as const
function relabelBars(): void {
  hud.relabel()
  miniBar.relabel()
  attack.relabel()
  fork.relabel()
  parkNav.relabel()
  islandNav.relabel()
  mineNav.relabel()
  skyNav.relabel()
  commandBar.relabel()
  winBar.relabel()
}
const tablet = new Tablet(uiRoot, { world, actions }, (open) => {
  hud.setTabletOpen(open)
  // Quien abre la Tableta va a otra cosa: el equipo sigue solo.
  if (open) world.releaseCommand()
  if (open) actions.tabletOpened()
})
const coach = new Coach(uiRoot, world)
const returnCard = new ReturnCard(uiRoot, world)
const doctorCard = new DoctorCard(uiRoot, world, {
  // En una ventana pequeña ocupa el sitio de la Tableta: espera a que se cierre.
  busy: () => isMini() || !coach.root.classList.contains('hidden') || returnCard.isOpen || photo.isOpen || uiRoot.querySelector('.tb-dialog') !== null || (tablet.isOpen && document.documentElement.classList.contains('snug')),
  show: (tab, anchor) => tablet.show(tab, anchor),
})

// ---------- (L3·42) Modo Fotografía ----------
let photoFromTablet = false
/** Portapapeles: el puente nativo o el del navegador; null si ninguno admite imágenes. */
function photoCopier(): ((c: HTMLCanvasElement) => Promise<boolean>) | null {
  if (bridge) return (c) => bridge.copyImage(c.toDataURL('image/png'))
  if (typeof ClipboardItem === 'undefined' || !navigator.clipboard?.write) return null
  return async (c) => {
    try {
      const blob = await new Promise<Blob | null>((r) => c.toBlob(r, 'image/png'))
      if (!blob) return false
      await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })])
      return true
    } catch {
      return false
    }
  }
}
const photo = new PhotoMode(uiRoot, {
  world,
  capture: () => renderer.photo(world),
  save: (url) => savePngTo(url, 'amber-frontier-foto.png', null),
  copy: photoCopier(),
  chooseFrame: (id) => changeSettings({ photoFrame: id }),
  chooseStickers: (list) => changeSettings({ photoStickers: list }),
  closed: () => {
    if (photoFromTablet) tablet.root.querySelector<HTMLElement>('.tablet-tab.active')?.focus()
    photoFromTablet = false
  },
})
function openPhoto(): void {
  photoFromTablet = tablet.isOpen
  if (world.mode !== 'park') world.setMode('park')
  if (!photo.open()) world.toasts.push(t('photo.none'), '', '#fb923c', 4)
}
// ---------- (L4·88) Ayudas y teclado ----------
const tooltip = new Tooltip(uiRoot)
/** Paneles que pueden usar el teclado: la Tableta, la cámara y los diálogos. */
const panelOpen = (): boolean => uiRoot.querySelector('.tablet:not([hidden])') !== null
const modalOpen = (): boolean => photo.isOpen || uiRoot.querySelector('.tb-dialog') !== null
// (El mando va primero: mientras se lleva a alguien, Escape lo suelta.)
bindCommand(world, modalOpen)
bindKeys({
  tablet,
  modal: modalOpen,
  dismiss: () => {
    if (winBar.dismiss() || hud.dismiss()) return true
    if (doctorCard.isOpen) {
      doctorCard.close()
      return true
    }
    if (!returnCard.isOpen) return false
    returnCard.close()
    return true
  },
})
// La ventana no tiene el foco (no molesta a quien trabaja) hasta que se hace clic dentro de un panel; al cerrarlo lo suelta.
let keyboardOn = false
function setKeyboard(on: boolean): void {
  if (on === keyboardOn) return
  keyboardOn = on
  if (typeof bridge?.setKeyboard === 'function') bridge.setKeyboard(on)
}
// Se pide al terminar el clic, nunca en medio: cambiar quién tiene el foco entre pulsar y soltar podía llevarse el clic.
let wantsKeyboard = false
uiRoot.addEventListener('pointerdown', (e) => {
  wantsKeyboard = e.target instanceof Element && e.target.closest('.tablet') !== null
}, { capture: true })
window.addEventListener('pointerup', () => {
  if (!wantsKeyboard) return
  wantsKeyboard = false
  // Después del propio clic: si ha cerrado la Tableta, ya no hace falta.
  window.setTimeout(() => {
    if (panelOpen()) setKeyboard(true)
  })
}, { capture: true })
// Lo que cambia un clic se ve en el fotograma siguiente, no en la próxima pasada de la interfaz.
window.addEventListener('click', () => {
  uiTimer = 1
})
// Se ha ido a otra aplicación: la próxima vez hay que volver a pedirlo.
window.addEventListener('blur', () => {
  world.releaseCommand()
  setKeyboard(false)
})
/** El jugador toma el mando o lo suelta: solo mientras lo tiene llegan aquí las teclas. */
function syncCommand(on: boolean): void {
  // Un botón con el foco se quedaría con la barra espaciadora.
  if (on && document.activeElement instanceof HTMLElement) document.activeElement.blur()
  document.documentElement.classList.toggle('leading', on)
  if (on || !panelOpen()) setKeyboard(on)
  uiTimer = 1
}

onLocaleChange((l) => {
  document.documentElement.lang = LOCALE_INFO[l].htmlLang
  tablet.rebuild()
  relabelBars()
  coach.relabel()
  returnCard.relabel()
  doctorCard.relabel()
})

applySettings()
rebuildTracks()
syncMain()
void reloadPacks()
if (!world.settings.musicMuted) music.play()
// (F6·45/46) Ajustes de ventana desde la bandeja: se aplican y guardan aquí y vuelven al proceso principal.
if (typeof bridge?.onTrayPref === 'function') {
  bridge.onTrayPref((p: TrayPref) => {
    if (p.kind === 'anchor') changeSettings({ anchor: p.value })
    else if (p.kind === 'focusView') changeSettings({ viewMode: p.value ? 'focus' : 'diorama' })
    else if (p.kind === 'strip') changeSettings({ strip: p.value })
    else if (p.kind === 'edge') changeSettings({ edge: p.value })
    else if (p.kind === 'peaceful') changeSettings({ peaceful: p.value })
    else if (p.kind === 'meeting') changeSettings({ meeting: p.value })
    else if (p.kind === 'ducked') changeSettings({ ducked: p.value })
    else changeSettings({ autoHideFullscreen: p.value })
    tablet.rebuild()
    relabelBars()
  })
}
// (L3·37) El atajo elegido lo tiene otra aplicación: se avisa y Ajustes lo muestra.
let meetingKeyFree = true
if (typeof bridge?.onMeetingKeyStatus === 'function') {
  bridge.onMeetingKeyStatus((ok) => {
    meetingKeyFree = ok
    if (!ok) world.toasts.push(t('toast.keyTaken'), t('toast.keyTakenText'), '#fb923c', 6)
  })
}
let duckKeyFree = true
if (typeof bridge?.onDuckKeyStatus === 'function') {
  bridge.onDuckKeyStatus((ok) => {
    duckKeyFree = ok
    if (!ok) world.toasts.push(t('toast.keyTaken'), t('toast.keyTakenText'), '#fb923c', 6)
  })
}
// (L5·77) Los otros dos atajos: el Pomodoro y la postal.
let extraKeys: ExtraKeyStatus = { pomo: true, shot: true }
if (typeof bridge?.onExtraKeyStatus === 'function') {
  bridge.onExtraKeyStatus((s) => {
    const taken = (!s.pomo && extraKeys.pomo) || (!s.shot && extraKeys.shot)
    extraKeys = s
    if (taken) world.toasts.push(t('toast.keyTaken'), t('toast.keyTakenText'), '#fb923c', 6)
  })
}
const POMO_TOAST = { start: 'toast.pomoStarted', pause: 'toast.pomoPaused', resume: 'toast.pomoResumed' } as const
if (typeof bridge?.onPomodoroKey === 'function') {
  bridge.onPomodoroKey(() => {
    world.toasts.push(t(POMO_TOAST[world.pomodoroToggle(Date.now())]), '', '#f59e0b', 3)
    sound.play('click', world.settings.officeMode)
    uiTimer = 1
  })
}
function shotToast(ok: boolean, key: 'toast.shotSaved' | 'toast.shotFailed' | 'toast.cleanSaved' | 'toast.cleanFailed'): void {
  world.toasts.push(t(key), '', ok ? '#f59e0b' : '#f87171', 4)
  if (ok) sound.play('shutter', world.settings.officeMode)
}
/** (L5·95) La escena de ahora mismo, sin barras ni avisos: a Imágenes en el escritorio, como descarga en el navegador. */
function cleanShot(): void {
  const url = renderer.snapshot(world).toDataURL('image/png')
  if (bridge) void bridge.saveShot(url, 'captura').then((ok) => shotToast(ok, ok ? 'toast.cleanSaved' : 'toast.cleanFailed'))
  else void savePngTo(url, 'amber-frontier-captura.png', null)
}
if (DEBUG) (window as unknown as { amberShot: () => void }).amberShot = cleanShot
if (typeof bridge?.onShotKey === 'function') {
  bridge.onShotKey(() => {
    if (world.settings.streamer) cleanShot()
    else void bridge.saveShot(renderer.postcard(world).toDataURL('image/png'), 'postal').then((ok) => shotToast(ok, ok ? 'toast.shotSaved' : 'toast.shotFailed'))
  })
}
if (typeof bridge?.onMusicToggle === 'function') {
  bridge.onMusicToggle(() => {
    music.applyPrefs(world.settings)
    music.toggle()
  })
}
if (carried) world.toasts.push(t('toast.slot', { n: saveStore.slot }), t(loaded ? 'toast.slotBack' : 'toast.slotNew'), '#f59e0b', 5)
if (stored?.recovered && loaded) world.toasts.push(t('save.recoveredTitle'), t('save.recoveredText'), '#fb923c', 8)

// ---------- Entrada y click-through ----------
const clickThrough = new ClickThroughController((interactive) => bridge?.setInteractive(interactive), (x, y) => {
  const at = document.elementFromPoint(x, y)
  if (at === canvas) clickScene(x * toGame(), (y - gameTop()) * toGame())
  else at?.closest('button')?.click()
})
if (typeof bridge?.onCursor === 'function') bridge.onCursor((at) => clickThrough.spot(at))
const gameTop = (): number => (world.settings.edge === 'top' ? 0 : window.innerHeight - strip)
clickThrough.addHitTester((x, y) => !isMini() && y >= gameTop() && y < gameTop() + strip && !photo.isOpen && world.isInteractiveAt(x * toGame(), (y - gameTop()) * toGame()))
const clickScene = (x: number, y: number): void => {
  if (!photo.isOpen && !isMini()) world.click(x, y)
}
new PointerInput(canvas, clickScene, {
  can: (x, y) => !photo.isOpen && !isMini() && world.canPan(x, y),
  move: (dx) => world.pan(-dx),
}, toGame)
bridge?.onActivityPulse(() => {
  world.presence.seen()
  world.activityPulse()
})
// La historia solo avanza con la computadora en uso. En Windows lo dice el sistema (también si la sesión se bloquea);
// en el navegador, los movimientos sobre la página. Si el sistema no lo sabe, se da por hecho que hay alguien.
if (typeof bridge?.onPresence === 'function') {
  const onPresence = (r: PresenceReport): void => {
    world.presence.armed = true
    world.presence.report(r.idle, r.locked)
  }
  bridge.onPresence(onPresence)
  void bridge.presence().then((r) => {
    if (r) onPresence(r)
  })
} else if (!bridge && !TRAILER && !DEBUG) {
  world.presence.armed = true
  for (const type of ['pointermove', 'pointerdown', 'keydown', 'wheel'] as const) window.addEventListener(type, () => world.presence.seen(), { passive: true, capture: true })
}

/**
 * Con el cursor encima de la franja, sin nada clicable debajo y con la Tableta cerrada: se atenúa entera o (L5·78) se abre un
 * claro a su alrededor.
 */
function updateDim(): void {
  const c = clickThrough.cursorPos
  const how = world.settings.hoverDim
  const over = how !== 'off' && !tablet.isOpen && c !== null && c.y >= gameTop() && c.y < gameTop() + strip && !clickThrough.isInteractive
  const dim = over && how === 'strip'
  if (canvas.classList.contains('dimmed') !== dim) canvas.classList.toggle('dimmed', dim)
  const k = isMini() ? MINI_STRIP.density : toGame()
  if (over && how === 'spot' && c !== null) renderer.spot(c.x * k, (c.y - gameTop()) * k)
  else renderer.spot(null)
}

function handleEvent(e: FxEvent): void {
  renderer.onEvent(e)
  tablet.onEvent(e)
  if (e.type === 'vocal') sound.vocalize(e.family, world.settings.officeMode)
  if (e.type === 'choir') sound.choir(e.part, e.pan)
  if (e.type === 'command') syncCommand(e.on)
  // (L5·87) Algo nuevo: caen unos pétalos junto a la Tableta y su botón brilla un momento.
  if (e.type === 'unlock') {
    if (world.celebrate(e.what, hud.tabletX * toGame())) hud.shine()
    else if (isMini() && !isCalm(world.settings)) miniBar.shine()
  }
  const s = soundFor(e)
  if (s) {
    // Cuanto más cerca de que los descubran, más fuerte late y más deprisa.
    const dread = e.type === 'stalk' ? world.expedition.stalk.dread : 0
    sound.play(s, world.settings.officeMode, s === 'heart' ? 0.35 + 0.65 * dread : s === 'breath' ? 0.5 + 0.5 * dread : 1, e.type === 'station' && e.stage === 'work' ? SITE_PITCH[siteOf(world.expedition.biome)] : s === 'heart' ? 0.96 + 0.16 * dread : 1)
  }
  // Se acabó el descanso: la misma campana, más lejos.
  if (e.type === 'breakOver') sound.play(BELL_SOUND[world.settings.pomoBell], false, 0.55)
  // La música también lo celebra, en su propia tonalidad.
  if (e.type === 'complete' || e.type === 'skeletonDone' || e.type === 'hatch') musicPlayer.flourish()
  if (e.type === 'achievement') for (const fn of achievementListeners) fn(e.id)
  quietEvents(e)
}

/** (L5·73–74) Lo que también vale con la ventana oculta: la franja tranquila que empieza o acaba y el boletín del lunes. */
function quietEvents(e: FxEvent): void {
  if (e.type === 'quietHours') {
    applySettings()
    applyPower()
    if (world.settings.meeting) enterMeeting()
    syncMain()
    persist()
    tablet.rebuild()
    relabelBars()
  } else if (e.type === 'bulletin') {
    persist()
    if (tablet.isOpen) tablet.rebuild()
  }
}

/** HUD y barra de recorrido al día. En una ventana pequeña comparten la fila: el HUD se recoge en lo que la barra le deja. */
function updateBars(): { readonly root: HTMLElement } | null {
  winBar.update()
  if (isMini()) {
    miniBar.update()
    const { scale, reach } = renderer.miniStar
    const edge = MINI_STRIP.room + reach
    world.mini.room(miniBar.right * MINI_STRIP.density + edge, canvas.width - edge)
    world.mini.scale = scale
    return null
  }
  const snug = document.documentElement.classList.contains('snug')
  hud.side = winBar.room
  if (!snug) {
    hud.reserve = 0
    hud.update()
  }
  for (const b of navBars) b.update(hud.right)
  const nav = navBars.find((b) => b.open) ?? null
  if (snug) {
    hud.reserve = nav === null ? 1 : Math.ceil(nav.root.getBoundingClientRect().width) + 14
    hud.update()
    nav?.update(hud.right)
  }
  attack.update()
  fork.update()
  renderer.hudRight = hud.right * toGame()
  return nav
}

// ---------- Bucle ----------
let saveTimer = 0
/** Lugar que enseña la interfaz: al cambiar, HUD y barra se ponen al día en el mismo fotograma. */
let uiPlace = ''
let audioTimer = 0
let hidden = false
let onBattery = false
/** Último estado de descanso aplicado a la ventana (sonido, cadencia y guardado). */
let atBase = false
/** El equipo acaba de irse a la base o de salir de ella. */
function syncRest(): void {
  if (world.resting === atBase) return
  atBase = world.resting
  applyPower()
  tickAudio()
  // Nada cambia mientras descansan: se guarda al entrar y no hace falta volver a hacerlo.
  if (atBase) persist()
  saveTimer = 0
  uiTimer = 1
}
/** (L5·98) Lo que se copia para soporte. Ni nombre de Steam, ni rutas, ni nada escrito a mano. */
async function diagnostic(): Promise<string> {
  const s = world.settings
  const st = steam.status
  const flags = Object.entries({ streamer: s.streamer, still: world.still, cleanFont: s.cleanFont, colorblind: s.colorblind, night: s.softNight, peaceful: s.peaceful, meeting: s.meeting, packs: world.packs.packs.length > 0 })
  const system = (await bridge?.systemInfo().catch(() => null)) ?? null
  return diagnosticText({
    version: APP_VERSION, store: STORE, demo: DEMO_MODE, system,
    screen: { w: window.screen.width, h: window.screen.height, ratio: window.devicePixelRatio },
    window: { w: window.innerWidth, h: window.innerHeight },
    canvas: { w: canvas.width, h: canvas.height },
    locale: getLocale(), strip: s.strip, anchor: s.anchor, edge: s.edge, uiScale: s.uiScale,
    flags: flags.filter(([, on]) => on).map(([id]) => id),
    fps: { mean: fps.mean, slow: fps.slow, target: world.lowPower || world.resting ? BATTERY_FPS : TARGET_FPS },
    battery: onBattery,
    steam: { on: st.available, cloud: st.cloudEnabled, failed: st.cloudFailed },
    save: { version: SAVE.version, slot: saveStore.slot, failing: saveStore.failure !== null },
    minutes: Math.round(performance.now() / 60_000), now: Date.now(), errors,
  })
}

const loop = new GameLoop({
  update: (dt) => {
    world.update(dt, Date.now())
    // Vale por un fotograma: con el juego oculto nada se dibuja y los avisos siguen su curso.
    world.toasts.waiting = false
    syncRest()
    for (const e of world.events.drain()) handleEvent(e)
    if (!world.resting) saveTimer += dt
    if (saveTimer >= SAVE.intervalSeconds) {
      saveTimer = 0
      persist()
    }
    uiTimer += dt
    const place = world.visit.on ? 'visit' : world.mode === 'park' ? world.settings.parkView : 'expedition'
    if (uiTimer >= 0.25 || place !== uiPlace) {
      uiTimer = 0
      uiPlace = place
      const nav = updateBars()
      renderer.hudBottom = (hud.root.getBoundingClientRect().bottom - gameTop()) * toGame()
      renderer.navBottom = nav === null ? 0 : Math.max(0, nav.root.getBoundingClientRect().bottom - gameTop()) * toGame()
      document.documentElement.classList.toggle('soft-night', world.softLight)
      // (L5·74) Mientras se eligen las horas, la franja nueva no apaga ni enciende nada.
      world.quietHold = tablet.isOpen && tablet.tab === 'settings'
      coach.update()
      if (!isMini()) returnCard.tick(0.25)
      doctorCard.tick(0.25)
      tablet.tick(clickThrough.moving)
      tooltip.tick()
      if (keyboardOn && !panelOpen() && !world.command.on) setKeyboard(false)
    }
    audioTimer += dt
    if (audioTimer >= 0.2) {
      audioTimer = 0
      tickAudio()
      steam.updatePresence(steamSource, Date.now())
      steam.syncStats(steamSource, Date.now())
    }
    clickThrough.evaluate()
    updateDim()
  },
  // (L3·42) Con la cámara abierta la franja se queda congelada en el último fotograma.
  render: () => {
    fps.frame(performance.now())
    if (photo.isOpen && !canvasCleared) return
    canvasCleared = false
    if (isMini()) {
      renderer.drawMini(ctx, world)
      return
    }
    renderer.draw(ctx, world)
    world.toasts.waiting = renderer.signUp
    parkNav.follow()
    islandNav.follow()
    mineNav.follow()
    skyNav.follow()
    commandBar.follow()
    if (import.meta.env.DEV) trailer?.afterDraw()
  },
})

/** (L5·81) Con música no se oye a nadie a lo lejos. */
const NOBODY: readonly VocalFamily[] = []
/** Travesía por mar: las olas, y ninguna otra capa. */
const voyageSea: StudyLevels = [0, 0, 0.6, 0, 0]
/** (L5·9) Hasta cuándo se oye la mesa por haberla tocado. */
const STUDY_PREVIEW_MS = 8000
let studyUntil = 0

/** Pieza o pista que toca ahora ('' en silencio o en «Solo naturaleza»). */
function nowPlaying(): string {
  const s = world.settings
  return music.playing && !s.musicMuted && !s.natureOnly && !isQuiet(s) ? music.trackName : ''
}

/** (L5·83) La acústica de lo que se está viendo: el pozo, el aire entre los pilares, el agua o el campo abierto. */
function soundPlace(): SoundPlace {
  if (world.resting || world.voyage.on) return 'open'
  if (world.mode === 'park') return world.tourShown && world.tour.env === 'aquatic' && world.tour.phase !== 'drive' ? 'sea' : 'open'
  return world.mineShown ? 'mine' : world.skyShown ? 'sky' : isSea(world.expedition.biome) ? 'sea' : 'open'
}

let audioAt = 0
function tickAudio(): void {
  const s = world.settings
  music.applyPrefs(s)
  music.syncPomodoro(world.pomodoro.state)
  const inPark = world.mode === 'park'
  // Una contención a la vista (o un Apex de la Arena) es la única escena con música de pelea; el campo es para explorar.
  const fight = world.realCombat
  const now = performance.now() / 1000
  const corner = !inPark ? null : world.tourShown ? 'safari' : world.park.place === 'lagoon' ? 'oceanarium' : 'park'
  music.settle(corner, world.expedition.biome, now)
  const pulse = world.scenePulse
  const night = world.scenePhase === 'night'
  const mood = music.moodFor({ park: inPark && !world.emergencyShown, boss: fight, peaceful: isCalm(s), focus: world.pomodoro.state === 'focus' }, now)
  musicPlayer.mood = mood
  musicPlayer.scene = music.choose(mood, night)
  musicPlayer.tension = music.feel(pulse, now)
  // (L4·82) El Hito Apex a la vista: bajo y percusión lo-fi muy suaves por encima de lo que suene.
  musicPlayer.apex = music.swell(!inPark && !fight && pulse.boss && !pulse.destination, now)
  // (L5·82) En las Puertas Abiertas, la fiesta suena entera; con el festival de la estación, a medias.
  air.rain = world.weather.raining
  air.fest = Math.max(world.park.openLevel, world.festival !== null ? 0.5 : 0)
  musicPlayer.air = air
  musicPlayer.upNext = music.upNext
  musicPlayer.chime = s.volume <= 0
  musicPlayer.light = world.lowPower
  musicPlayer.sync(music, night, isQuiet(s) || paused || world.resting)
  soundscape.update({
    biome: world.mode === 'park' || world.voyage.on ? 'park' : world.mineShown ? 'mine' : world.skyShown ? 'sky' : world.expedition.biome,
    weather: world.weather.kind,
    night,
    enabled: s.ambientOn || s.natureOnly,
    far: s.natureOnly ? world.farVoices() : NOBODY,
    muted: isQuiet(s),
    volume: s.ambientVolume,
    quiet: paused || hidden || world.resting || world.pomodoro.state === 'break',
    // En la travesía por mar siempre se oyen las olas.
    study: world.voyage.on ? voyageSea : studyLevels(s),
    studyOn: world.voyage.on || s.mixWhen === 'always' || s.viewMode === 'focus' || world.pomodoro.state !== 'idle' || performance.now() < studyUntil,
    duck: s.ducked ? DUCK.level : 1,
    still: paused || world.resting,
    light: world.lowPower,
  })
  sound.setPlace(soundPlace(), world.lowPower)
  sound.ride(paused ? null : world.riding, s.officeMode)
  // (L5·90) El techo se reparte según lo que pueda sonar. Sin efectos, la campana del Pomodoro la pone la música: se le guarda sitio.
  const quiet = isQuiet(s)
  const dim = s.ducked ? DUCK.level : 1
  outputs.music = quiet || s.musicMuted || (s.natureOnly && s.volume > 0) ? 0 : s.musicVolume * dim * (fight ? PEAK.battle : PEAK.music)
  outputs.fx = quiet ? 0 : s.volume * dim * PEAK.fx
  outputs.nature = quiet ? 0 : Math.max(s.ambientOn || s.natureOnly ? s.ambientVolume : 0, ...studyLevels(s)) * dim * PEAK.nature
  const tops = shares.update(outputs, Math.min(1, now - audioAt))
  audioAt = now
  musicPlayer.ceiling = tops.music
  sound.ceiling = tops.fx
  soundscape.ceiling = tops.nature
  const piece = nowPlaying()
  playing.update(piece !== '' && music.source === 'generative' ? (musicPlayer.sounding ? t(`music.piece.${musicPlayer.sounding}`) : '') : piece, s, performance.now())
}

// ---------- (L3·39) Ahorro de batería ----------
function applyPower(): void {
  world.lowPower = onBattery && world.settings.batterySaver
  // En la base solo respiran la hoguera y el equipo: basta la cadencia de ahorro.
  loop.setFps(world.lowPower || world.resting ? BATTERY_FPS : TARGET_FPS)
}
function setOnBattery(v: boolean): void {
  onBattery = v
  applyPower()
}
if (DEBUG) (window as unknown as { amberBattery: typeof setOnBattery }).amberBattery = setOnBattery
if (typeof bridge?.isOnBattery === 'function') {
  bridge.onPowerChange(setOnBattery)
  void bridge.isOnBattery().then(setOnBattery)
}
applyPower()

function resize(): void {
  document.documentElement.classList.toggle('snug', window.innerWidth / world.settings.uiScale < SNUG)
  if (isMini()) {
    // (L5·76) La cinta tiene su propia densidad; el mundo conserva el ancho que tendrá al volver al alto de antes.
    const k = MINI_STRIP.density
    if (canvas.width !== window.innerWidth * k || canvas.height !== strip * k) {
      canvas.width = window.innerWidth * k
      canvas.height = strip * k
      canvasCleared = true
    }
    world.resize(Math.round((window.innerWidth * GAME_HEIGHT) / STRIP_HEIGHTS[world.settings.stripBack]))
    uiTimer = 1
    return
  }
  // Asignar el tamaño borra el lienzo: si no cambia, no se toca (evita el parpadeo al cambiar un ajuste).
  // El lienzo lleva un número entero de píxeles por cada píxel del juego y el navegador lo ajusta al tamaño real:
  // así el dibujo y las letras se ven nítidos en cualquier tamaño de franja y con la pantalla a 125 o 150 %.
  const width = Math.round(window.innerWidth * toGame())
  const k = densityFor(strip * window.devicePixelRatio)
  if (canvas.width === width * k && canvas.height === GAME_HEIGHT * k) return
  canvas.width = width * k
  canvas.height = GAME_HEIGHT * k
  canvasCleared = true
  ctx.imageSmoothingEnabled = false
  world.resize(width)
  uiTimer = 1
}
window.addEventListener('resize', resize)
resize()

// ---------- Oculto (Ctrl+Shift+H) / pausa: tick de 1 Hz sin dibujar ----------
let hiddenTimer: number | null = null
let paused = false
function applyRunState(): void {
  const visible = document.visibilityState === 'visible' && !hidden
  clickThrough.setEnabled(!paused && !hidden)
  if (!paused && visible) loop.start()
  else loop.stop()
  if (!paused && !visible && hiddenTimer === null) {
    hiddenTimer = window.setInterval(() => {
      world.hiddenTick(HIDDEN_TICK_MS / 1000, Date.now())
      syncRest()
      for (const e of world.events.drain()) {
        if (e.type === 'achievement') for (const fn of achievementListeners) fn(e.id)
        else if (e.type === 'quietHours' || e.type === 'bulletin') quietEvents(e)
        // (L3·40) Fin de Pomodoro con la ventana oculta: aviso nativo si el jugador lo activó.
        // (L4·86) La campana suena igual: quien esconde la franja sigue contando con el temporizador.
        else if (e.type === 'breakOver') sound.play(BELL_SOUND[world.settings.pomoBell], false, 0.55)
        else if (e.type === 'pomodoroDone') {
          sound.play(BELL_SOUND[world.settings.pomoBell])
          if (hidden && world.settings.pomoNotify && !world.settings.meeting && !world.settings.streamer && typeof bridge?.notifyPomodoro === 'function') bridge.notifyPomodoro()
        }
      }
      tickAudio()
    }, HIDDEN_TICK_MS)
  } else if ((paused || visible) && hiddenTimer !== null) {
    window.clearInterval(hiddenTimer)
    hiddenTimer = null
  }
}
bridge?.onSetPaused((v) => {
  paused = v
  if (!v) world.endPause(Date.now())
  applyRunState()
  tickAudio()
})
bridge?.onSetHidden((v) => {
  hidden = v
  if (v) tablet.close()
  applyRunState()
  tickAudio()
})
bridge?.onSetMuted((muted) => {
  world.settings = { ...world.settings, muted }
  applySettings()
  persist()
})
document.addEventListener('visibilitychange', applyRunState)
window.addEventListener('beforeunload', () => {
  if (!TRAILER) saveStore.writeNow(saveText())
})
applyRunState()
if (carried) requestAnimationFrame(() => requestAnimationFrame(() => document.documentElement.classList.remove('leaving')))

// (L3·50) Import dinámico dentro de DEV: la compilación de producción no contiene este módulo.
if (import.meta.env.DEV && TRAILER) {
  const { Trailer } = await import('./trailer/Trailer')
  trailer = new Trailer({ world, canvas, setSettings: (p) => changeSettings(p), setNotices: (v) => { renderer.notices = v }, showTablet: (tab, anchor) => tablet.show(tab, anchor), closeTablet: () => tablet.close() })
}
