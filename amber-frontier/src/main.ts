import './style.css'
import { GameLoop } from './engine/GameLoop'
import { GAME_HEIGHT, HIDDEN_TICK_MS, SAVE } from './game/config'
import { GameWorld } from './game/GameWorld'
import { parseSaveText } from './game/SaveSystem'
import { getLocale, LOCALE_INFO, resolveLocale, setLocale, t } from './i18n'
import { ClickThroughController } from './input/ClickThroughController'
import { PointerInput } from './input/PointerInput'
import { createSaveStore } from './platform/SaveStore'
import { Renderer } from './render/Renderer'

/**
 * Fase 1: la simulación completa (GameWorld) conectada al bucle, al guardado y al click-through.
 * Fase 2: el dibujo lo hace `Renderer` (escenarios, especialistas paper-doll, dinosaurios HD, parque).
 */
const found = document.querySelector<HTMLCanvasElement>('#game')
if (!found) throw new Error('Falta #game en index.html')
const canvas: HTMLCanvasElement = found
canvas.style.height = `${GAME_HEIGHT}px`
const ctx2d = canvas.getContext('2d')
if (!ctx2d) throw new Error('Canvas 2D no disponible')
const ctx: CanvasRenderingContext2D = ctx2d

const bridge = window.amberFrontier
const saveStore = createSaveStore(bridge, window.localStorage, SAVE.key)
const world = new GameWorld()
const renderer = new Renderer()
// Depuración local: `?debug` expone el mundo en la consola (nunca en uso normal).
if (new URLSearchParams(location.search).has('debug')) (window as unknown as { amberDebug: GameWorld }).amberDebug = world
const loaded = parseSaveText((await saveStore.load()).text)
if (loaded) world.load(loaded, Date.now())
setLocale(resolveLocale(world.settings.locale, navigator.language))
document.documentElement.lang = LOCALE_INFO[getLocale()].htmlLang
const syncMain = (): void => {
  const s = world.settings
  bridge?.syncSettings({ muted: s.muted, activityEnabled: s.activityEnabled, openAtLogin: s.openAtLogin, locale: getLocale() })
}
syncMain()
if (world.offlineReport) world.toasts.push(t('toast.offline'), t('toast.offlineText', { n: Math.floor(world.offlineReport.funds) }), '#f59e0b', 8)

function saveText(): string {
  return JSON.stringify(world.toSaveData(Date.now()))
}
function persist(): void {
  saveStore.write(saveText())
}

// Botón provisional de modo (la Tableta de Campo llega en la Fase 3).
const uiRoot = document.querySelector<HTMLDivElement>('#ui-root')
const modeBtn = document.createElement('button')
modeBtn.className = 'af-mode-btn'
modeBtn.setAttribute('data-interactive', '')
const refreshModeBtn = (): void => {
  modeBtn.textContent = t(world.mode === 'expedition' ? 'mode.park' : 'mode.expedition')
}
modeBtn.addEventListener('click', () => {
  world.toggleMode()
  refreshModeBtn()
})
refreshModeBtn()
uiRoot?.append(modeBtn)

const clickThrough = new ClickThroughController((interactive) => bridge?.setInteractive(interactive))
const gameTop = (): number => window.innerHeight - GAME_HEIGHT
clickThrough.addHitTester((x, y) => y >= gameTop() && world.isInteractiveAt(x, y - gameTop()))
new PointerInput(canvas, (x, y) => world.click(x, y))
bridge?.onActivityPulse(() => world.activityPulse())

let saveTimer = 0
const loop = new GameLoop({
  update: (dt) => {
    world.update(dt, Date.now())
    for (const e of world.events.drain()) renderer.onEvent(e)
    saveTimer += dt
    if (saveTimer >= SAVE.intervalSeconds) {
      saveTimer = 0
      persist()
    }
    clickThrough.evaluate()
  },
  render: () => draw(),
})

function draw(): void {
  renderer.draw(ctx, world)
}

function resize(): void {
  canvas.width = window.innerWidth
  canvas.height = GAME_HEIGHT
  ctx.imageSmoothingEnabled = false
  world.resize(canvas.width)
}
window.addEventListener('resize', resize)
resize()

let hiddenTimer: number | null = null
let paused = false
function applyRunState(): void {
  const visible = document.visibilityState === 'visible'
  clickThrough.setEnabled(!paused)
  if (!paused && visible) loop.start()
  else loop.stop()
  if (!paused && !visible && hiddenTimer === null) {
    hiddenTimer = window.setInterval(() => {
      world.hiddenTick(HIDDEN_TICK_MS / 1000, Date.now())
      world.events.drain()
    }, HIDDEN_TICK_MS)
  } else if ((paused || visible) && hiddenTimer !== null) {
    window.clearInterval(hiddenTimer)
    hiddenTimer = null
  }
}
bridge?.onSetPaused((v) => {
  paused = v
  applyRunState()
})
bridge?.onSetMuted((muted) => {
  world.settings = { ...world.settings, muted }
  persist()
})
document.addEventListener('visibilitychange', applyRunState)
window.addEventListener('beforeunload', () => saveStore.writeNow(saveText()))
applyRunState()
