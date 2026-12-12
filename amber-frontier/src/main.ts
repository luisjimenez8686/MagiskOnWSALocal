import './style.css'
import { GameLoop } from './engine/GameLoop'
import { GAME_HEIGHT, HIDDEN_TICK_MS, MAX_DT, SAVE } from './game/config'
import { parseSaveText, serialize } from './game/SaveSystem'
import { DEFAULT_SETTINGS, type Settings } from './game/Settings'
import { getLocale, LOCALE_INFO, resolveLocale, setLocale } from './i18n'
import { ClickThroughController } from './input/ClickThroughController'
import { createSaveStore } from './platform/SaveStore'

/**
 * Fase 0: esqueleto heredado (ventana transparente de 420 px, loop a 30 FPS, tick oculto a 1 Hz,
 * click-through y guardado atómico v1). El juego llega en la Fase 1.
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
const loaded = parseSaveText((await saveStore.load()).text)
let settings: Settings = loaded ? loaded.settings : { ...DEFAULT_SETTINGS }
setLocale(resolveLocale(settings.locale, navigator.language))
document.documentElement.lang = LOCALE_INFO[getLocale()].htmlLang
bridge?.syncSettings({ muted: settings.muted, activityEnabled: settings.activityEnabled, openAtLogin: settings.openAtLogin, locale: getLocale() })

let saveTimer = 0
function persist(): void {
  saveStore.write(JSON.stringify(serialize(settings, Date.now())))
}

const clickThrough = new ClickThroughController((interactive) => bridge?.setInteractive(interactive))
let time = 0
const loop = new GameLoop({
  update: (dt) => {
    time += dt
    saveTimer += dt
    if (saveTimer >= SAVE.intervalSeconds) {
      saveTimer = 0
      persist()
    }
    clickThrough.evaluate()
  },
  render: () => {
    const w = canvas.width
    ctx.clearRect(0, 0, w, GAME_HEIGHT)
    ctx.fillStyle = '#3f6212'
    ctx.fillRect(0, GAME_HEIGHT - 12, w, 12)
    ctx.fillStyle = '#f59e0b'
    ctx.fillRect(Math.round((time * 30) % w), GAME_HEIGHT - 16, 4, 4)
  },
})

function resize(): void {
  canvas.width = window.innerWidth
  canvas.height = GAME_HEIGHT
  ctx.imageSmoothingEnabled = false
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
      time += MAX_DT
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
  settings = { ...settings, muted }
  persist()
})
document.addEventListener('visibilitychange', applyRunState)
window.addEventListener('beforeunload', () => saveStore.writeNow(JSON.stringify(serialize(settings, Date.now()))))
applyRunState()
