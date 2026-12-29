import { MINE } from '../game/config'
import { clock } from '../game/endgame/Endgame'
import type { GameWorld } from '../game/GameWorld'
import { levelText } from '../game/world/Levels'
import { t } from '../i18n'
import { MINE_BAR_H, MINE_BAR_W, paintMineBar } from '../render/mine/MineMap'
import { CommandButton } from './commandButton'
import { button, el, setDisabled, setText, tip } from './dom'
import { holdArrow } from './holdArrow'
import { LevelDial } from './LevelDial'

const SPAN = (MINE.half * 2 + 1) * MINE.tile
const LEFT = -(MINE.half + 0.5) * MINE.tile

/**
 * Barra de la mina, en el sitio de la de la isla mientras el equipo está bajo tierra: en qué nivel están, los de alrededor
 * con lo excavado y lo que asoma, por dónde va el tajo y qué tramo se mira. Se cambia de nivel, se recorre el que se ve y se
 * les manda subir.
 */
export class MineNav {
  readonly root: HTMLDivElement
  private readonly time: HTMLSpanElement
  private readonly dial: LevelDial
  private readonly prev: HTMLButtonElement
  private readonly next: HTMLButtonElement
  private readonly home: HTMLButtonElement
  private readonly exit: HTMLButtonElement
  private readonly command: CommandButton
  private readonly track: HTMLDivElement
  private readonly map: HTMLCanvasElement
  private readonly thumb: HTMLDivElement
  private readonly team: HTMLDivElement
  private lastMap = ''
  private dragging = false

  constructor(parent: HTMLElement, private readonly world: GameWorld) {
    const v = world.mineVisit
    this.root = el('div', 'park-nav isle-nav mine-nav hidden')
    this.root.setAttribute('data-interactive', '')
    this.time = el('span', 'mine-time')
    // Por encima del primer nivel está la superficie.
    this.dial = new LevelDial(() => {
      if (v.gallery > 0) v.travel(v.gallery - 1)
      else v.leave()
    }, () => v.travel(v.gallery + 1))
    const step = (dir: 1 | -1): void => v.view.step(dir, world.width)
    const push = (dir: 1 | -1 | 0): void => v.view.push(dir)
    this.prev = holdArrow(-1, 'nav_prev', step, push)
    this.next = holdArrow(1, 'nav_next', step, push)
    this.track = el('div', 'park-track isle-track')
    this.track.setAttribute('data-interactive', '')
    this.map = el('canvas')
    this.map.width = MINE_BAR_W
    this.map.height = MINE_BAR_H
    this.thumb = el('div', 'park-thumb')
    this.team = el('div', 'isle-team')
    this.track.append(this.map, this.thumb, this.team)
    this.wireTrack()
    this.home = button('', () => v.view.home(), 'team', 'hud-btn')
    // Mandarlos subir; si ya estaban recogiendo, que se queden.
    this.exit = button('', () => {
      if (v.leaving) v.travel(v.gallery)
      else v.leave()
    }, 'lift_up', 'hud-btn')
    this.command = new CommandButton(world)
    this.root.append(this.command.node, ...this.dial.parts, this.time, this.home, this.prev, this.track, this.next, this.exit)
    this.root.addEventListener('wheel', (e) => {
      e.preventDefault()
      step(e.deltaY + e.deltaX > 0 ? 1 : -1)
    }, { passive: false })
    parent.append(this.root)
    this.relabel()
  }

  get open(): boolean {
    return !this.root.classList.contains('hidden')
  }

  relabel(): void {
    tip(this.prev, t('ui.isle.prev'))
    tip(this.next, t('ui.isle.next'))
    tip(this.track, t('ui.mine.track'))
    tip(this.home, t('ui.isle.home'))
    this.command.relabel()
  }

  /** Cada fotograma: el tramo que se mira y el tajo. */
  follow(): void {
    if (!this.open) return
    const v = this.world.mineVisit
    this.thumb.style.left = `${(((v.view.x - LEFT) / SPAN) * 100).toFixed(2)}%`
    this.team.style.left = `${(((v.faceX - LEFT) / SPAN) * 100).toFixed(2)}%`
  }

  /** 4 Hz. */
  update(hudRight: number): void {
    const w = this.world
    const v = w.mineVisit
    const f = v.field
    const show = w.mineShown && !w.settings.meeting && f !== null
    this.root.classList.toggle('hidden', !show)
    if (!show) return
    this.command.update()
    const busy = v.phase !== 'work' && v.phase !== 'gather'
    const level = v.level
    const name = level === 0 ? t('level.surface') : t('level.name', { n: levelText(level) })
    this.dial.set(level, name, !busy && !(v.leaving && v.gallery === 0), !busy && v.gallery + 1 < f.isle.deep, t(v.gallery > 0 ? 'ui.mine.up' : 'ui.mine.leave'), t('ui.mine.down'))
    setDisabled(this.exit, busy)
    this.exit.classList.toggle('active', v.leaving)
    const leave = t(v.leaving ? 'ui.mine.stay' : 'ui.mine.leave')
    tip(this.exit, leave)
    this.root.classList.toggle('away', v.view.away)
    this.home.classList.toggle('hidden', !v.view.away)
    this.time.classList.toggle('hidden', v.phase !== 'work')
    setText(this.time, clock(Math.max(0, Math.round(v.left))))
    tip(this.time, t('ui.mine.left'))
    const key = `${f.biome}|${f.isle.seed}|${f.isle.cycle}|${f.version}|${v.gallery}`
    if (key !== this.lastMap) {
      this.lastMap = key
      paintMineBar(this.map, f, v.gallery)
    }
    this.thumb.style.width = `${Math.min(100, (w.width / SPAN) * 100).toFixed(2)}%`
    this.root.classList.toggle('low', hudRight > window.innerWidth - this.root.getBoundingClientRect().width - 14)
    this.follow()
  }

  private wireTrack(): void {
    const v = this.world.mineVisit
    const at = (e: PointerEvent): number => {
      const r = this.track.getBoundingClientRect()
      return LEFT + (r.width > 0 ? Math.max(0, Math.min(1, (e.clientX - r.left) / r.width)) : 0.5) * SPAN
    }
    this.track.addEventListener('pointerdown', (e) => {
      this.dragging = true
      this.track.setPointerCapture(e.pointerId)
      v.view.look(at(e), this.world.width)
    })
    this.track.addEventListener('pointermove', (e) => {
      if (!this.dragging || Math.abs(e.movementX) < 1) return
      v.view.set(at(e), this.world.width)
      this.follow()
    })
    const drop = (): void => { this.dragging = false }
    this.track.addEventListener('pointerup', drop)
    this.track.addEventListener('pointercancel', drop)
  }
}
