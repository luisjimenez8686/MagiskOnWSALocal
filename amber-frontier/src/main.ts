import './style.css'
import './ui/ui.css'
import { STEAM_OFFLINE, stripHeight, type TrayPref, type WindowPrefs } from '../shared/ipc'
import { AmbientSoundscape } from './audio/AmbientSoundscape'
import { MusicPlayer } from './audio/MusicPlayer'
import { SoundSystem, type SoundName } from './audio/SoundSystem'
import { GameLoop } from './engine/GameLoop'
import { MusicSystem, trackNameFromPath, type MusicTrack } from './game/audio/MusicSystem'
import { BATTERY_FPS, GAME_HEIGHT, HIDDEN_TICK_MS, SAVE, TARGET_FPS } from './game/config'
import type { GameEvent as FxEvent } from './game/events/FxEvents'
import { GameWorld } from './game/GameWorld'
import { setRarityMarks } from './game/speciesCatalog'
import { parseSaveText } from './game/SaveSystem'
import { isQuiet, WINDOW_PROFILES, type Settings } from './game/Settings'
import { BIOMES } from './game/world/biomes'
import { getLocale, LOCALE_INFO, onLocaleChange, resolveLocale, setLocale, t } from './i18n'
import { ClickThroughController } from './input/ClickThroughController'
import { PointerInput } from './input/PointerInput'
import { createSaveStore } from './platform/SaveStore'
import { createPlatformBridge, type PlatformSource } from './platform/PlatformBridge'
import { Renderer } from './render/Renderer'
import { renderStatsCard } from './render/StatsCard'
import { Coach } from './ui/Coach'
import { Hud } from './ui/Hud'
import { Tablet } from './ui/Tablet'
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
const world = new GameWorld()
const renderer = new Renderer()
// Depuración local: `?debug` expone el mundo en la consola (nunca en uso normal).
const DEBUG = new URLSearchParams(location.search).has('debug')
if (DEBUG) (window as unknown as { amberDebug: GameWorld }).amberDebug = world
const loaded = parseSaveText((await saveStore.load()).text)
if (loaded) world.load(loaded, Date.now())
setLocale(resolveLocale(world.settings.locale, navigator.language))
document.documentElement.lang = LOCALE_INFO[getLocale()].htmlLang

function saveText(): string {
  return JSON.stringify(world.toSaveData(Date.now()))
}
function persist(): void {
  saveStore.write(saveText())
}
function windowPrefsOf(s: Settings): WindowPrefs {
  return { compact: s.compact, anchor: s.anchor, uiScale: s.uiScale, autoHideFullscreen: s.autoHideFullscreen, focusView: s.viewMode === 'focus', edge: s.edge, peaceful: s.peaceful, meeting: s.meeting, meetingKey: s.meetingKey }
}
const syncMain = (): void => {
  const s = world.settings
  bridge?.syncSettings({ muted: s.muted, activityEnabled: s.activityEnabled, openAtLogin: s.openAtLogin, locale: getLocale(), window: windowPrefsOf(s) })
}
/** (F6·46/50) Alto visible de la franja (140 o 96 px) y escala de la UI, como variables CSS. */
let strip = GAME_HEIGHT
function applyLayout(): void {
  const s = world.settings
  strip = stripHeight(windowPrefsOf(s))
  const root = document.documentElement.style
  root.setProperty('--strip', `${strip}px`)
  root.setProperty('--ui-scale', String(s.uiScale))
  canvas.style.height = `${strip}px`
  document.documentElement.classList.toggle('edge-top', s.edge === 'top')
  // (L3·37) Modo Reunión: franja y HUD al 40 % (solo CSS).
  document.documentElement.classList.toggle('meeting', s.meeting)
  setRarityMarks(s.colorblind)
  resize()
}

// ---------- Audio ----------
const sound = new SoundSystem()
const soundscape = new AmbientSoundscape()
const music = new MusicSystem(world.rng)
const musicReader = typeof bridge?.readMusicFile === 'function' ? (p: string) => bridge.readMusicFile(p) : null
const musicPlayer = new MusicPlayer(musicReader, (track) => music.dropTrack(track.id))
function rebuildTracks(): void {
  const custom: MusicTrack[] = musicReader
    ? world.settings.musicTracks.map((p) => ({ id: `c:${p}`, name: trackNameFromPath(p), kind: 'custom', ref: p }))
    : []
  music.setTracks(custom)
}

const ABILITY_SOUND: Readonly<Record<string, SoundName>> = { flare: 'ultHoly', calmProtocol: 'bardSong', burst: 'ultArrowRain', scan: 'telegraph', perimeter: 'bardSong' }
function soundFor(e: FxEvent): SoundName | null {
  switch (e.type) {
    case 'click': return 'click'
    case 'track': return 'pickup'
    case 'dna': return 'pickup'
    case 'photo': return 'shutter'
    case 'tour': return 'questReady'
    case 'sonar': return 'sonar'
    case 'flow': return 'flow'
    case 'rescue': return 'loot'
    case 'hatch': return 'eggCrack'
    case 'levelUp': return 'levelUp'
    case 'ability': return ABILITY_SOUND[e.id] ?? null
    case 'incident': return 'telegraph'
    case 'incidentResolved': return 'parryPerfect'
    case 'coin': return 'coin'
    case 'complete': return 'guildChest'
    case 'achievement': return 'questReady'
    case 'pomodoroDone': return 'pomodoroBoss'
    default: return null
  }
}

/** Aplica los ajustes a todo lo que no es lógica (audio, render, CSS). */
function applySettings(): void {
  const s = world.settings
  sound.setVolume(s.volume)
  sound.setMuted(isQuiet(s))
  music.applyPrefs(s)
  renderer.debugHitboxes = s.debugHitboxes
  if (s.muted || s.musicMuted) music.pause()
  applyLayout()
}

// ---------- Steam ----------
const steam = createPlatformBridge(bridge)
const achievementListeners: ((id: string) => void)[] = []
const steamSource: PlatformSource = {
  unlockedAchievements: () => world.achievements.list(),
  onAchievement: (fn) => achievementListeners.push(fn),
  presence: () => {
    const biome = BIOMES[world.expedition.biome].name
    return {
      statusText: world.pomodoro.isFocus
        ? t('steam.presence.pomodoro', { biome })
        : world.mode === 'park'
          ? t('steam.presence.park', { level: world.park.state.level })
          : t('steam.presence.expedition', { biome, stage: world.expedition.state.stage }),
      // (L2·50) Rich Presence localizada por Steam (tokens en docs/steam_rich_presence_loc.vdf).
      details: {
        steam_display: world.pomodoro.isFocus ? '#Status_Pomodoro' : world.mode === 'park' ? '#Status_Park' : '#Status_Expedition',
        biome: world.expedition.biome,
        stage: String(world.expedition.state.stage),
        level: String(world.park.state.level),
      },
    }
  },
}
void steam.attach(steamSource)

// ---------- UI: Tableta de Campo + HUD ----------
if (DEBUG) (window as unknown as { amberSetSettings: typeof changeSettings }).amberSetSettings = changeSettings
function changeSettings(patch: Partial<Settings>): void {
  const prevLocale = world.settings.locale
  const wasMeeting = world.settings.meeting
  world.settings = { ...world.settings, ...patch }
  applySettings()
  applyPower()
  if (world.settings.meeting && !wasMeeting) {
    // (L3·37) En una reunión no debe quedar nada abierto ni ningún aviso a medias.
    tablet.close()
    world.toasts.items.length = 0
  }
  if (patch.locale !== undefined && patch.locale !== prevLocale && patch.locale !== null) setLocale(patch.locale)
  syncMain()
  persist()
}

async function importSave(): Promise<void> {
  const r = await saveStore.importSave()
  if (r.canceled) return
  const g = r.ok ? parseSaveText(r.data) : null
  if (!g) {
    world.toasts.push(t('toast.importFailed'), t('toast.importFailedText'), '#f87171', 5)
    return
  }
  world.load(g, Date.now())
  world.offlineReport = null
  setLocale(resolveLocale(world.settings.locale, navigator.language))
  applySettings()
  applyPower()
  rebuildTracks()
  syncMain()
  saveStore.writeNow(saveText())
  tablet.rebuild()
  hud.relabel()
  world.toasts.push(t('toast.imported'), '', '#f59e0b', 4)
}

function savePngTo(url: string, name: string, toastKey: 'toast.cardSaved' | 'toast.postcardSaved'): void {
  if (bridge) {
    void bridge.savePng(url, name).then((ok) => {
      if (ok) world.toasts.push(t(toastKey), '', '#f59e0b', 3)
    })
  } else {
    const a = document.createElement('a')
    a.href = url
    a.download = name
    a.click()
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
  exportCard: () => {
    const url = cardDataUrl()
    if (bridge) {
      void bridge.savePng(url, 'amber-frontier-card.png').then((ok) => {
        if (ok) world.toasts.push(t('toast.cardSaved'), '', '#f59e0b', 3)
      })
    } else {
      const a = document.createElement('a')
      a.href = url
      a.download = 'amber-frontier-card.png'
      a.click()
    }
  },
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
  exportPostcard: () => savePngTo(renderer.postcard(world).toDataURL('image/png'), 'amber-frontier-postal.png', 'toast.postcardSaved'),
  tabletOpened: () => undefined,
  applyProfile: (id) => {
    changeSettings(WINDOW_PROFILES[id])
    tablet.rebuild()
    hud.relabel()
  },
  power: () => ({ battery: onBattery, saving: world.lowPower }),
  meetingKeyFree: () => meetingKeyFree,
  steamStatus: () => (bridge ? steam.status : STEAM_OFFLINE),
  desktop: bridge !== undefined,
}

const hud = new Hud(uiRoot, world, () => tablet.toggle(), (patch) => changeSettings(patch))
const tablet = new Tablet(uiRoot, { world, actions }, (open) => {
  hud.setTabletOpen(open)
  if (open) actions.tabletOpened()
})
const coach = new Coach(uiRoot, world)
onLocaleChange((l) => {
  document.documentElement.lang = LOCALE_INFO[l].htmlLang
  tablet.rebuild()
  hud.relabel()
  coach.relabel()
})

applySettings()
rebuildTracks()
syncMain()
if (!world.settings.muted && !world.settings.musicMuted) music.play()
// (F6·45/46) Ajustes de ventana desde la bandeja: se aplican y guardan aquí y vuelven al proceso principal.
if (typeof bridge?.onTrayPref === 'function') {
  bridge.onTrayPref((p: TrayPref) => {
    if (p.kind === 'anchor') changeSettings({ anchor: p.value })
    else if (p.kind === 'focusView') changeSettings({ viewMode: p.value ? 'focus' : 'diorama' })
    else if (p.kind === 'compact') changeSettings({ compact: p.value })
    else if (p.kind === 'edge') changeSettings({ edge: p.value })
    else if (p.kind === 'peaceful') changeSettings({ peaceful: p.value })
    else if (p.kind === 'meeting') changeSettings({ meeting: p.value })
    else changeSettings({ autoHideFullscreen: p.value })
    tablet.rebuild()
    hud.relabel()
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
if (typeof bridge?.onMusicToggle === 'function') {
  bridge.onMusicToggle(() => {
    music.applyPrefs(world.settings)
    music.toggle()
  })
}
if (world.offlineReport) world.toasts.push(t('toast.offline'), t('toast.offlineText', { n: Math.floor(world.offlineReport.funds) }), '#f59e0b', 8)
if (world.offlineReport && world.offlineReport.defeats > 0) {
  const r = world.offlineReport
  world.toasts.push(t('toast.offlineCombat'), t('toast.offlineCombatText', { n: r.defeats, dna: r.dna, u: r.unlocked }), '#a3e635', 8)
}

// ---------- Entrada y click-through ----------
const clickThrough = new ClickThroughController((interactive) => bridge?.setInteractive(interactive))
const gameTop = (): number => (world.settings.edge === 'top' ? 0 : window.innerHeight - strip)
/** Pantalla → coordenadas lógicas de la franja (en modo compacto la franja de 140 px se ve a 96). */
const toGame = (): number => GAME_HEIGHT / strip
clickThrough.addHitTester((x, y) => y >= gameTop() && y < gameTop() + strip && world.isInteractiveAt(x * toGame(), (y - gameTop()) * toGame()))
new PointerInput(canvas, (x, y) => world.click(x, y))
bridge?.onActivityPulse(() => world.activityPulse())

/** Atenuar con el cursor encima de la franja, sin nada clicable debajo y con la Tableta cerrada. */
function updateDim(): void {
  const c = clickThrough.cursorPos
  const dim = world.settings.dimOnHover && !tablet.isOpen && c !== null && c.y >= gameTop() && c.y < gameTop() + strip && !clickThrough.isInteractive
  if (canvas.classList.contains('dimmed') !== dim) canvas.classList.toggle('dimmed', dim)
}

function handleEvent(e: FxEvent): void {
  renderer.onEvent(e)
  tablet.onEvent(e)
  if (e.type === 'vocal') sound.vocalize(e.family, world.settings.officeMode)
  const s = soundFor(e)
  if (s) sound.play(s)
  if (e.type === 'achievement') for (const fn of achievementListeners) fn(e.id)
}

// ---------- Bucle ----------
let saveTimer = 0
let uiTimer = 0
let audioTimer = 0
let hidden = false
let onBattery = false
const loop = new GameLoop({
  update: (dt) => {
    world.update(dt, Date.now())
    for (const e of world.events.drain()) handleEvent(e)
    saveTimer += dt
    if (saveTimer >= SAVE.intervalSeconds) {
      saveTimer = 0
      persist()
    }
    uiTimer += dt
    if (uiTimer >= 0.25) {
      uiTimer = 0
      hud.update()
      renderer.hudRight = hud.right * toGame()
      coach.update()
      tablet.tick()
    }
    audioTimer += dt
    if (audioTimer >= 0.2) {
      audioTimer = 0
      tickAudio()
      steam.updatePresence(steamSource, Date.now())
    }
    clickThrough.evaluate()
    updateDim()
  },
  render: () => renderer.draw(ctx, world),
})

function tickAudio(): void {
  const s = world.settings
  music.applyPrefs(s)
  music.syncPomodoro(world.pomodoro.state)
  musicPlayer.mood = world.mode === 'expedition' ? 'explore' : 'park'
  musicPlayer.sync(music, world.dayNight.isNight, isQuiet(s) || paused)
  soundscape.update({
    biome: world.mode === 'park' ? 'park' : world.expedition.biome,
    weather: world.weather.kind,
    night: world.dayNight.isNight,
    enabled: s.ambientOn,
    muted: isQuiet(s),
    volume: s.ambientVolume,
    quiet: paused || hidden || world.pomodoro.state === 'break',
  })
}

// ---------- (L3·39) Ahorro de batería ----------
function applyPower(): void {
  world.lowPower = onBattery && world.settings.batterySaver
  loop.setFps(world.lowPower ? BATTERY_FPS : TARGET_FPS)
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
  canvas.width = Math.round(window.innerWidth * (GAME_HEIGHT / strip))
  canvas.height = GAME_HEIGHT
  ctx.imageSmoothingEnabled = false
  world.resize(canvas.width)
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
      for (const e of world.events.drain()) {
        if (e.type === 'achievement') for (const fn of achievementListeners) fn(e.id)
        // (L3·40) Fin de Pomodoro con la ventana oculta: aviso nativo si el jugador lo activó.
        else if (e.type === 'pomodoroDone' && hidden && world.settings.pomoNotify && !world.settings.meeting && typeof bridge?.notifyPomodoro === 'function') bridge.notifyPomodoro()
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
window.addEventListener('beforeunload', () => saveStore.writeNow(saveText()))
applyRunState()
