import './style.css'
import { GameLoop } from './engine/GameLoop'
import { GAME_HEIGHT, GROUND_Y, HIDDEN_TICK_MS, SAVE } from './game/config'
import { DINO_BOX, GameWorld } from './game/GameWorld'
import { parseSaveText } from './game/SaveSystem'
import { SPECIALIST_COLOR } from './game/SpecialistSystem'
import { RARITY_COLOR, SPECIES } from './game/speciesCatalog'
import { getLocale, LOCALE_INFO, resolveLocale, setLocale, t } from './i18n'
import { ClickThroughController } from './input/ClickThroughController'
import { PointerInput } from './input/PointerInput'
import { createSaveStore } from './platform/SaveStore'

/**
 * Fase 1: la simulación completa (GameWorld) conectada al bucle, al guardado y al click-through.
 * El dibujo de aquí es provisional (rectángulos): la Fase 2 lo sustituye por el render HD.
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
    world.events.drain()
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
  const w = canvas.width
  ctx.setTransform(1, 0, 0, 1, 0, 0)
  ctx.clearRect(0, 0, w, GAME_HEIGHT)
  ctx.translate(world.shake.offsetX, world.shake.offsetY)
  ctx.fillStyle = world.mode === 'park' ? '#4d7c0f' : world.expedition.biome === 'amber_canyon' ? '#b45309' : '#3f6212'
  ctx.fillRect(0, GROUND_Y, w, GAME_HEIGHT - GROUND_Y)
  if (world.mode === 'expedition') {
    const order = world.formation()
    for (let i = order.length - 1; i >= 0; i--) {
      const id = order[i]
      if (!id) continue
      ctx.fillStyle = SPECIALIST_COLOR[id]
      ctx.fillRect(world.specialistX(i) - 10, GROUND_Y - (i === 0 ? 48 : 40), 20, i === 0 ? 48 : 40)
    }
    const e = world.expedition.event
    if (world.expedition.hasEvent) {
      const box = e.kind === 'encounter' ? DINO_BOX[SPECIES[e.species].size] : DINO_BOX.small
      const cy = e.kind === 'encounter' ? world.eventCenterY(e.species) : GROUND_Y - 6
      ctx.fillStyle = e.kind === 'encounter' ? RARITY_COLOR[SPECIES[e.species].rarity] : '#78350f'
      ctx.fillRect(e.x - box.w / 2, cy - (e.kind === 'encounter' ? box.h / 2 : 6), box.w, e.kind === 'encounter' ? box.h : 12)
      if (e.active && e.kind === 'encounter') {
        ctx.fillStyle = '#1a2421'
        ctx.fillRect(e.x - 30, 8, 60, 10)
        ctx.fillStyle = '#4ade80'
        ctx.fillRect(e.x - 29, 9, 58 * (e.calm / e.calmNeeded), 4)
        ctx.fillStyle = '#f87171'
        ctx.fillRect(e.x - 29, 13, 58 * (e.stress / 100), 4)
      }
    }
  } else {
    ctx.fillStyle = '#e7e5e4'
    ctx.fillRect(20, GROUND_Y - 40, 110, 40)
    for (const wk of world.park.walkers) {
      const box = DINO_BOX[SPECIES[wk.species].size]
      ctx.fillStyle = wk.rare ? '#c084fc' : RARITY_COLOR[SPECIES[wk.species].rarity]
      ctx.fillRect(wk.x - box.w / 2, world.walkerCenterY(wk) - box.h / 2, box.w, box.h)
    }
    const inc = world.park.incident
    if (inc) {
      ctx.fillStyle = '#ef4444'
      ctx.fillRect(inc.x - 22, GROUND_Y - 96, 44, 44)
    }
  }
  for (const p of world.particles.particles) {
    ctx.fillStyle = p.color
    ctx.fillRect(p.x | 0, p.y | 0, p.size, p.size)
  }
  ctx.font = '10px monospace'
  for (const f of world.floats.items) {
    ctx.fillStyle = f.color
    ctx.fillText(f.text, f.x, f.y)
  }
  ctx.setTransform(1, 0, 0, 1, 0, 0)
  let ty = 30
  for (const toast of world.toasts.items) {
    ctx.fillStyle = toast.color
    ctx.fillText(toast.title, w - 300, ty)
    ctx.fillStyle = '#fef3c7'
    ctx.fillText(toast.text, w - 300, ty + 11)
    ty += 26
  }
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
