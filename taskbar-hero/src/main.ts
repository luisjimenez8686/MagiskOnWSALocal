import './style.css'
import './ui/ui.css'
import { AmbientSoundscape } from './audio/AmbientSoundscape'
import { SoundSystem, type SoundName } from './audio/SoundSystem'
import { GameLoop } from './engine/GameLoop'
import { GAME_HEIGHT, MAX_DT, SAVE } from './game/config'
import type { GameEvent } from './game/events/FxEvents'
import { GameWorld } from './game/GameWorld'
import { parseSaveText } from './game/SaveSystem'
import type { Settings } from './game/Settings'
import { ClickThroughController } from './input/ClickThroughController'
import { PointerInput } from './input/PointerInput'
import { Renderer } from './render/Renderer'
import { UltimateRenderer } from './render/UltimateRenderer'
import { MusicPlayer } from './audio/MusicPlayer'
import { isAudioFileName, trackNameFromPath, type MusicTrack } from './game/audio/MusicSystem'
import { createProceduralLibrary, loadExternalSprites } from './render/sprites/AssetLoader'
import { MenuPanel } from './ui/MenuPanel'
import { ModalHost } from './ui/Modal'
import { showMerchantModal, showOfflineModal } from './ui/WorldModals'
import { AltarPopover } from './ui/AltarPopover'
import { RelicPopover } from './ui/RelicPopover'
import { showStoryModal } from './ui/StoryModal'
import { showStatsCardModal } from './ui/StatsCardModal'
import type { TwitchControl } from './ui/types'
import type { TwitchStatus } from '../shared/ipc'
import { createSteamBridge } from './platform/SteamBridge'
import { createSaveStore } from './platform/SaveStore'
import { getLocale, LOCALE_INFO, onLocaleChange, resolveLocale, setLocale, t } from './i18n'

/**
 * Bootstrap del renderer: conecta lógica (src/game) + render + audio + UI + input + loop.
 * Aquí viven los efectos del navegador (localStorage, IPC); la lógica no los conoce.
 */
const canvas = document.querySelector<HTMLCanvasElement>('#game')
const uiRoot = document.querySelector<HTMLElement>('#ui-root')
if (!canvas || !uiRoot) throw new Error('Falta #game o #ui-root en index.html')
canvas.style.height = `${GAME_HEIGHT}px`

const bridge = window.taskbarHero

// ---------- Estado y guardado ----------
const world = new GameWorld()
// Escritorio: archivo userData/saves/save.json (+ copias). Navegador: localStorage.
const saveStore = createSaveStore(bridge, window.localStorage, SAVE.key)
const saveOutcome = await saveStore.load()
const loaded = parseSaveText(saveOutcome.text)
if (loaded) {
  world.load(loaded)
  // Progreso offline: se calcula con el DPS actual y se reclama desde el modal de bienvenida.
  world.computeOffline(loaded.lastSavedTimestamp)
}

// Idioma: el elegido en Ajustes o, si nunca se eligió, el del sistema (en* → inglés, resto → español).
setLocale(resolveLocale(world.settings.locale, navigator.language))

// Steam: logros (vía GameEventBus) y Rich Presence; Steam Cloud va en el proceso principal. Sin Steam, no-op.
const steam = createSteamBridge(bridge)
void steam.attach(world)

/** Tras importar una partida no se debe volver a guardar la actual al recargar. */
let persistLocked = false
/** Guardado inmediato pendiente (Ascensión): se hace al terminar el frame. */
let criticalSave = false

function persist(): void {
  if (persistLocked) return
  const data = world.toSaveData()
  saveStore.write(JSON.stringify(data))
  world.markSaved()
}

/** Guardado bloqueante: cierre de la app, Ascensión e importación. */
function persistNow(): void {
  if (persistLocked) return
  const data = world.toSaveData()
  saveStore.writeNow(JSON.stringify(data))
  world.markSaved()
}

world.fx.bus.on('ascension', () => {
  criticalSave = true
})

// Migración desde localStorage: escribir ya en archivo (pasado por migrateSave) y respaldar la clave antigua.
if (saveOutcome.migratedFromLocal && loaded) {
  persistNow()
  saveStore.finishLocalMigration()
  console.info('[guardado] partida migrada de localStorage a saves/save.json')
}
if (saveOutcome.recovered) {
  world.toasts.push(t('save.recoveredTitle'), t('save.recoveredText'), 6, '#facc15')
}

// ---------- Audio y ajustes ----------
const sound = new SoundSystem()
const ambient = new AmbientSoundscape()

function applySettings(s: Settings): void {
  sound.setVolume(s.volume)
  sound.setMuted(s.muted)
  bridge?.syncSettings({ muted: s.muted, activityEnabled: s.activityEnabled, openAtLogin: s.openAtLogin, locale: getLocale() })
}

function changeSettings(patch: Partial<Settings>): void {
  world.updateSettings(patch)
  if (patch.locale) setLocale(patch.locale)
  applySettings(world.settings)
  persist()
  menu.refresh()
}

applySettings(world.settings)

// ---------- Render ----------
const sprites = createProceduralLibrary()
const renderer = new Renderer(canvas, sprites)
// Capa de altura completa para las Definitivas (transparente y sin capturar clics).
const ultCanvas = document.createElement('canvas')
ultCanvas.id = 'ult-layer'
canvas.after(ultCanvas)
const ultRenderer = new UltimateRenderer(ultCanvas)
void loadExternalSprites(sprites).then((replaced) => {
  if (replaced.length > 0) {
    console.info('[sprites] PNG externos cargados:', replaced.join(', '))
    renderer.setSprites(sprites) // invalida la caché del Paper-Doll (el PNG tiene prioridad)
  }
})
void renderer.background.loadExternal()
void renderer.bastion.loadExternal().then((loaded) => {
  if (loaded.length > 0) console.info('[bastión] PNG externos cargados:', loaded.join(', '))
})

// ---------- Twitch (solo lectura, vía proceso principal) ----------
let twitchStatus: TwitchStatus = { state: 'disconnected', channel: null, message: null }
const twitch: TwitchControl | null = bridge
  ? {
      connect: (channel) => bridge.twitchConnect(channel),
      disconnect: () => bridge.twitchDisconnect(),
      status: () => twitchStatus,
    }
  : null
bridge?.onTwitchStatus((st) => {
  twitchStatus = st
})
bridge?.onTwitchCommand((cmd) => {
  if (!paused) world.chatCommand(cmd.user, cmd.command)
})

// ---------- Música (bus propio, independiente de los efectos) ----------
const musicReader = typeof bridge?.readMusicFile === 'function' ? (p: string) => bridge.readMusicFile(p) : null
const musicPlayer = new MusicPlayer(musicReader, (track) => world.music.dropTrack(track.id))
let bundledTracks: string[] = []
function rebuildTracks(): void {
  const bundled: MusicTrack[] = bundledTracks.map((f) => ({ id: `b:${f}`, name: trackNameFromPath(f), kind: 'bundled', ref: f }))
  const custom: MusicTrack[] = musicReader
    ? world.settings.musicTracks.map((p) => ({ id: `c:${p}`, name: trackNameFromPath(p), kind: 'custom', ref: p }))
    : []
  world.music.setTracks([...bundled, ...custom])
}
function syncMusic(): void {
  musicPlayer.sync(world.music, world.dayNight.isNight, world.settings.muted)
}
// Pistas incluidas en el .exe: public/assets/music/playlist.json (lista de nombres de archivo).
void fetch(`${import.meta.env.BASE_URL}assets/music/playlist.json`)
  .then((r) => (r.ok ? r.json() : []))
  .then((list: unknown) => {
    bundledTracks = Array.isArray(list) ? list.filter((f): f is string => typeof f === 'string' && isAudioFileName(f)).slice(0, 40) : []
    rebuildTracks()
  })
  .catch(() => undefined)
rebuildTracks()
const addMusicFiles =
  typeof bridge?.pickMusicFiles === 'function'
    ? async (): Promise<void> => {
        const picked = await bridge.pickMusicFiles()
        if (picked.length === 0) return
        const merged = [...new Set([...world.settings.musicTracks, ...picked])]
        changeSettings({ musicTracks: merged, musicSource: 'local' })
        rebuildTracks()
        world.music.play()
        syncMusic()
      }
    : null
if (typeof bridge?.onMusicToggle === 'function') {
  bridge.onMusicToggle(() => {
    world.music.applyPrefs(world.settings)
    world.music.toggle()
    syncMusic()
    menu.updateHud(world)
  })
}

// ---------- UI ----------
const menu = new MenuPanel(uiRoot, world, {
  addMusicFiles,
  openStatsCard: () => {
    sound.play('click')
    showStatsCardModal(modal, world, sprites, bridge ? { copyImage: bridge.copyImage, savePng: bridge.savePng } : null, playClick)
  },
  openDayScroll: () => {
    sound.play('click')
    showStatsCardModal(modal, world, sprites, bridge ? { copyImage: bridge.copyImage, savePng: bridge.savePng } : null, playClick, 'dayScroll')
  },
  openStory: (actId) => {
    sound.play('click')
    showStoryModal(modal, world, actId, playClick)
  },
  twitch,
  onSettingsChange: changeSettings,
  onResetGame: () => {
    world.reset()
    persist()
    menu.refresh()
  },
  playClick: () => sound.play('click'),
  steamStatus: () => steam.status,
  heroPreview: (classId) => renderer.heroPreviewSheet(world, classId),
  exportSave: async () => {
    const r = await saveStore.exportSave(JSON.stringify(world.toSaveData()))
    return r.ok ? 'exported' : r.canceled ? 'canceled' : 'error'
  },
  importSave: async () => {
    const r = await saveStore.importSave()
    if (!r.ok || r.data === null) return r.canceled ? 'canceled' : 'invalid'
    if (!parseSaveText(r.data)) return 'invalid'
    // Se escribe la partida importada (se migra al cargar) y se recarga el renderer limpiamente,
    // sin volver a guardar la partida actual encima.
    if (!saveStore.writeNow(r.data)) return 'error'
    persistLocked = true
    window.location.reload()
    return 'imported'
  },
})

// Cambio de idioma: repinta los textos de la UI (el HUD del canvas se rehace solo cada frame).
document.documentElement.lang = LOCALE_INFO[getLocale()].htmlLang
onLocaleChange((locale) => {
  document.documentElement.lang = LOCALE_INFO[locale].htmlLang
  menu.relocalize(world)
  applySettings(world.settings)
})

const modal: ModalHost = new ModalHost(uiRoot)
const altarPopover = new AltarPopover(uiRoot, world, () => playClick())
const relicPopover = new RelicPopover(uiRoot, world, () => playClick())
menu.onRelicChip = () => {
  playClick()
  if (relicPopover.open) relicPopover.hide()
  else relicPopover.show(canvasTop)
}
const playClick = (): void => sound.play('click')
if (world.pendingOffline) showOfflineModal(modal, world, world.pendingOffline, playClick)

// ---------- Input y click-through ----------
let canvasTop = 0
const clickThrough = new ClickThroughController((interactive) => bridge?.setInteractive(interactive))
clickThrough.addHitTester((x, y) => world.isInteractiveAt(x, y - canvasTop))
new PointerInput(canvas, (x, y) => {
  world.click(x, y)
})

// ---------- Eventos de la lógica → audio / guardado ----------
const EVENT_SOUND: Partial<Record<GameEvent['type'], SoundName>> = {
  manualHit: 'hit',
  coin: 'coin',
  levelUp: 'levelUp',
  pomodoroBoss: 'pomodoroBoss',
  heroDown: 'heroDown',
  loot: 'loot',
  boost: 'click',
  eventSpawned: 'loot',
  merchantOpened: 'click',
  achievement: 'levelUp',
  questReady: 'questReady',
  guildChest: 'guildChest',
  bastionBuilt: 'build',
  thunder: 'thunder',
  bossTelegraph: 'telegraph',
  dropCollected: 'pickup',
}

function handleEvents(): void {
  for (const e of world.fx.events.drain()) {
    if (e.type === 'hit') {
      if (e.target === 'enemy') sound.play(e.crit ? 'crit' : 'hit')
      continue
    }
    if (e.type === 'merchantOpened') showMerchantModal(modal, world, playClick)
    if (e.type === 'altarOpened') {
      sound.play('click')
      altarPopover.show(e.x, e.y, canvasTop)
      continue
    }
    if (e.type === 'relicOffer') {
      sound.play('questReady')
      relicPopover.show(canvasTop)
      continue
    }
    if (e.type === 'ultimate') {
      sound.play(e.kind === 'holy' || e.kind === 'banner' ? 'ultHoly' : e.kind === 'arrowRain' || e.kind === 'hunterShot' ? 'ultArrowRain' : 'ultMeteor')
      continue
    }
    if (e.type === 'parry') {
      sound.play(e.perfect ? 'parryPerfect' : 'parry')
      continue
    }
    if (e.type === 'roadEvent') {
      sound.play(e.kind === 'bard' ? 'bardSong' : 'questReady')
      continue
    }
    if (e.type === 'rareDrop') {
      sound.playRareDrop(e.rarity)
      continue
    }
    const name = EVENT_SOUND[e.type]
    if (name) sound.play(name)
  }
}

// ---------- Bucle ----------
let uiTimer = 0
const loop = new GameLoop({
  update: (dt) => {
    world.update(dt)
    handleEvents()
    // Guardado cada 10 s y en cada enemigo derrotado / compra.
    if (criticalSave) {
      criticalSave = false
      persistNow()
    } else if (world.saveRequested) persist()
    // Las entidades se mueven bajo un cursor quieto: reevaluar el click-through cada frame.
    clickThrough.evaluate()
    updateDim()
    uiTimer += dt
    if (uiTimer >= 0.2) {
      uiTimer = 0
      menu.refresh()
      menu.setAlert(world.quests.hasClaimable, world.storyUnread)
      menu.updateHud(world)
      steam.updatePresence(world, Date.now())
      syncMusic()
      // El mercader se fue con el modal abierto.
      if (modal.current === 'merchant' && !world.worldEvents.merchant) modal.hide()
      altarPopover.sync()
      relicPopover.sync()
      syncAmbient()
    }
  },
  render: () => {
    menu.setButtonLeft(renderer.render(world) + 4)
    ultRenderer.render(world)
  },
})

function resize(): void {
  const width = window.innerWidth
  canvasTop = window.innerHeight - GAME_HEIGHT
  renderer.resize(width, GAME_HEIGHT, window.devicePixelRatio || 1)
  ultRenderer.resize(width, window.innerHeight, canvasTop, window.devicePixelRatio || 1)
  world.resize(width)
  menu.setButtonLeft(renderer.render(world) + 4)
}
window.addEventListener('resize', resize)
resize()

// ---------- Pausa (bandeja) y visibilidad ----------
/**
 * Con la ventana oculta (tecla del jefe) la simulación NO se pausa: avanza con un tick de
 * 1 Hz sin dibujar ni sonar, en pasos de MAX_DT. Pausado (bandeja) = todo se detiene.
 */
const HIDDEN_TICK_MS = 1000
let hiddenTimer: number | null = null
let hiddenLast = 0
function hiddenTick(): void {
  const now = performance.now()
  // Aunque el sistema retrase el timer, se simula el tiempo real transcurrido (máx. 60 s por tick).
  let remaining = Math.min(60, (now - hiddenLast) / 1000)
  hiddenLast = now
  while (remaining > 0) {
    const dt = Math.min(MAX_DT, remaining)
    // Oculto (1 Hz): el hitstop nunca frena la simulación.
    world.fx.hitstopFrames = 0
    world.update(dt)
    remaining -= dt
  }
  world.fx.events.drain()
  if (criticalSave) {
    criticalSave = false
    persistNow()
  } else if (world.saveRequested) persist()
}

function setHiddenTicker(on: boolean): void {
  // Oculta (tecla del jefe / minimizada): los Encuentros de Camino congelan sus temporizadores.
  world.backgrounded = on
  if (on) altarPopover.hide()
  if (on && hiddenTimer === null) {
    hiddenLast = performance.now()
    hiddenTimer = window.setInterval(hiddenTick, HIDDEN_TICK_MS)
  } else if (!on && hiddenTimer !== null) {
    window.clearInterval(hiddenTimer)
    hiddenTimer = null
  }
}

/** Paisajes sonoros: siguen bioma/clima; silencio con mute, en el descanso del Pomodoro y oculto/pausado. */
function syncAmbient(quiet = false): void {
  const s = world.settings
  ambient.update({
    biome: world.biome.current.id,
    weather: world.weather.enabled ? world.weather.kind : 'clear',
    enabled: s.ambientOn,
    muted: s.muted,
    volume: s.ambientVolume,
    quiet: quiet || world.pomodoroBreak,
  })
}

/** "Atenuar al pasar el cursor": canvas al 30% sobre la franja si no hay nada clicable y el panel está cerrado. */
let dimmed = false
const gameCanvas: HTMLCanvasElement = canvas
function updateDim(): void {
  const c = clickThrough.cursorPos
  const want =
    world.settings.dimOnHover && !menu.isOpen && c !== null && c.y >= canvasTop && c.y <= canvasTop + gameCanvas.clientHeight && !clickThrough.isInteractive
  if (want === dimmed) return
  dimmed = want
  gameCanvas.classList.toggle('dimmed', want)
}

let paused = false
/** Oculta por la tecla del jefe (aviso explícito del proceso principal). */
let hiddenByBossKey = false
function applyRunState(): void {
  const visible = document.visibilityState === 'visible' && !hiddenByBossKey
  const shouldRun = !paused && visible
  clickThrough.setEnabled(!paused)
  menu.setVisible(!paused)
  setHiddenTicker(!paused && !visible)
  if (shouldRun) loop.start()
  else loop.stop()
  syncAmbient(!shouldRun)
}

bridge?.onSetPaused((value) => {
  paused = value
  if (paused) persist()
  applyRunState()
})
bridge?.onSetMuted((muted) => changeSettings({ muted }))
bridge?.onSetHidden((hidden) => {
  hiddenByBossKey = hidden
  if (hidden) persist()
  applyRunState()
})
bridge?.onActivityPulse(() => {
  if (world.settings.activityEnabled && !paused) world.activityPulse()
})
document.addEventListener('visibilitychange', applyRunState)
window.addEventListener('beforeunload', persistNow)

applyRunState()

// Reconecta automáticamente al canal guardado.
if (twitch && world.settings.twitchChannel) twitch.connect(world.settings.twitchChannel)
