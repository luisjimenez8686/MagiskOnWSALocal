import './style.css'
import './ui/ui.css'
import { SoundSystem, type SoundName } from './audio/SoundSystem'
import { GameLoop } from './engine/GameLoop'
import { GAME_HEIGHT, SAVE } from './game/config'
import type { GameEvent } from './game/events/FxEvents'
import { GameWorld } from './game/GameWorld'
import { SaveSystem } from './game/SaveSystem'
import type { Settings } from './game/Settings'
import { ClickThroughController } from './input/ClickThroughController'
import { PointerInput } from './input/PointerInput'
import { Renderer } from './render/Renderer'
import { createProceduralLibrary, loadExternalSprites } from './render/sprites/AssetLoader'
import { MenuPanel } from './ui/MenuPanel'
import { ModalHost } from './ui/Modal'
import { showMerchantModal, showOfflineModal } from './ui/WorldModals'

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
const saves = new SaveSystem(window.localStorage, SAVE.key)
const loaded = saves.load()
if (loaded) {
  world.load(loaded)
  // Progreso offline: se calcula con el DPS actual y se reclama desde el modal de bienvenida.
  world.computeOffline(loaded.lastSavedTimestamp)
}

function persist(): void {
  saves.save(world.toSaveData())
  world.markSaved()
}

// ---------- Audio y ajustes ----------
const sound = new SoundSystem()

function applySettings(s: Settings): void {
  sound.setVolume(s.volume)
  sound.setMuted(s.muted)
  bridge?.syncSettings({ muted: s.muted, activityEnabled: s.activityEnabled, openAtLogin: s.openAtLogin })
}

function changeSettings(patch: Partial<Settings>): void {
  world.updateSettings(patch)
  applySettings(world.settings)
  persist()
  menu.refresh()
}

applySettings(world.settings)

// ---------- Render ----------
const sprites = createProceduralLibrary()
const renderer = new Renderer(canvas, sprites)
void loadExternalSprites(sprites).then((replaced) => {
  if (replaced.length > 0) console.info('[sprites] PNG externos cargados:', replaced.join(', '))
})

// ---------- UI ----------
const menu = new MenuPanel(uiRoot, world, {
  onSettingsChange: changeSettings,
  onResetGame: () => {
    world.reset()
    persist()
    menu.refresh()
  },
  playClick: () => sound.play('click'),
})

const modal = new ModalHost(uiRoot)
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
  frenzy: 'frenzy',
  loot: 'loot',
  boost: 'click',
  eventSpawned: 'loot',
  merchantOpened: 'click',
  achievement: 'levelUp',
}

function handleEvents(): void {
  for (const e of world.fx.events.drain()) {
    if (e.type === 'hit') {
      if (e.target === 'enemy') sound.play(e.crit ? 'crit' : 'hit')
      continue
    }
    if (e.type === 'merchantOpened') showMerchantModal(modal, world, playClick)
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
    if (world.saveRequested) persist()
    // Las entidades se mueven bajo un cursor quieto: reevaluar el click-through cada frame.
    clickThrough.evaluate()
    uiTimer += dt
    if (uiTimer >= 0.2) {
      uiTimer = 0
      menu.refresh()
      // El mercader se fue con el modal abierto.
      if (modal.current === 'merchant' && !world.worldEvents.merchant) modal.hide()
    }
  },
  render: () => {
    menu.setButtonLeft(renderer.render(world) + 4)
  },
})

function resize(): void {
  const width = window.innerWidth
  canvasTop = window.innerHeight - GAME_HEIGHT
  renderer.resize(width, GAME_HEIGHT, window.devicePixelRatio || 1)
  world.resize(width)
  menu.setButtonLeft(renderer.render(world) + 4)
}
window.addEventListener('resize', resize)
resize()

// ---------- Pausa (bandeja) y visibilidad ----------
let paused = false
function applyRunState(): void {
  const shouldRun = !paused && document.visibilityState === 'visible'
  clickThrough.setEnabled(!paused)
  menu.setVisible(!paused)
  if (shouldRun) loop.start()
  else loop.stop()
}

bridge?.onSetPaused((value) => {
  paused = value
  if (paused) persist()
  applyRunState()
})
bridge?.onSetMuted((muted) => changeSettings({ muted }))
bridge?.onActivityPulse(() => {
  if (world.settings.activityEnabled && !paused) world.activityPulse()
})
document.addEventListener('visibilitychange', applyRunState)
window.addEventListener('beforeunload', persist)

applyRunState()
