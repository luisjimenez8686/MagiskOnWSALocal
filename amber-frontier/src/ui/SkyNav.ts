import { clock } from '../game/endgame/Endgame'
import type { GameWorld } from '../game/GameWorld'
import { levelText } from '../game/world/Levels'
import { t } from '../i18n'
import { paintSkyBar, SKY_BAR_H, SKY_BAR_W } from '../render/sky/SkyMap'
import { button, el, setDisabled, setText, tip } from './dom'
import { holdArrow } from './holdArrow'
import { LevelDial } from './LevelDial'

/**
 * Barra del cielo, en el sitio de la de la isla mientras el equipo está entre los pilares: en qué nivel están, sus cimas con
 * los puentes y lo que espera en cada una, y qué tramo se mira. Se cambia de nivel, se recorre el que se ve y se les manda
 * volver.
 */
export class SkyNav {
  readonly root: HTMLDivElement
  private readonly time: HTMLSpanElement
  private readonly dial: LevelDial
  private readonly prev: HTMLButtonElement
  private readonly next: HTMLButtonElement
  private readonly home: HTMLButtonElement
  private readonly exit: HTMLButtonElement
  private readonly track: HTMLDivElement
  private readonly map: HTMLCanvasElement
  private readonly thumb: HTMLDivElement
  private readonly team: HTMLDivElement
  private lastMap = ''
  private dragging = false

  constructor(parent: HTMLElement, private readonly world: GameWorld) {
    const v = world.skyVisit
    this.root = el('div', 'park-nav isle-nav mine-nav hidden')
    this.root.setAttribute('data-interactive', '')
    this.time = el('span', 'mine-time')
    // Por debajo del primer nivel está la isla.
    this.dial = new LevelDial(() => v.travel(v.tier + 1), () => {
      if (v.tier > 0) v.travel(v.tier - 1)
      else v.leave()
    })
    const step = (dir: 1 | -1): void => v.view.step(dir, world.width)
    this.prev = holdArrow(-1, 'nav_prev', step, (dir) => v.view.push(dir))
    this.next = holdArrow(1, 'nav_next', step, (dir) => v.view.push(dir))
    this.track = el('div', 'park-track isle-track')
    this.track.setAttribute('data-interactive', '')
    this.map = el('canvas')
    this.map.width = SKY_BAR_W
    this.map.height = SKY_BAR_H
    this.thumb = el('div', 'park-thumb')
    this.team = el('div', 'isle-team')
    this.track.append(this.map, this.thumb, this.team)
    this.wireTrack()
    this.home = button('', () => v.view.home(), 'team', 'hud-btn')
    // Mandarlos volver; si ya estaban recogiendo, que se queden.
    this.exit = button('', () => {
      if (v.leaving) v.travel(v.tier)
      else v.leave()
    }, 'heli_down', 'hud-btn')
    this.root.append(...this.dial.parts, this.time, this.home, this.prev, this.track, this.next, this.exit)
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
    tip(this.track, t('ui.sky.track'))
    tip(this.home, t('ui.isle.home'))
  }

  /** Cada fotograma: el tramo que se mira y dónde trabajan. */
  follow(): void {
    const v = this.world.skyVisit
    const r = v.row
    if (!this.open || !r) return
    const span = r.hi - r.lo
    this.thumb.style.left = `${(((v.view.x - r.lo) / span) * 100).toFixed(2)}%`
    this.team.style.left = `${(((v.faceX - r.lo) / span) * 100).toFixed(2)}%`
  }

  /** 4 Hz. */
  update(hudRight: number): void {
    const w = this.world
    const v = w.skyVisit
    const f = v.field
    const r = v.row
    const show = w.skyShown && !w.settings.meeting && f !== null && r !== null
    this.root.classList.toggle('hidden', !show)
    if (!show) return
    const busy = v.phase !== 'work' && v.phase !== 'gather'
    const level = v.level
    const name = level === 0 ? t('level.surface') : t('level.name', { n: levelText(level) })
    this.dial.set(level, name, !busy && v.tier + 1 < f.isle.high, !busy && !(v.leaving && v.tier === 0), t('ui.sky.up'), t(v.tier > 0 ? 'ui.sky.down' : 'ui.sky.leave'))
    setDisabled(this.exit, busy)
    this.exit.classList.toggle('active', v.leaving)
    const leave = t(v.leaving ? 'ui.sky.stay' : 'ui.sky.leave')
    tip(this.exit, leave)
    this.root.classList.toggle('away', v.view.away)
    this.home.classList.toggle('hidden', !v.view.away)
    this.time.classList.toggle('hidden', v.phase !== 'work')
    setText(this.time, clock(Math.max(0, Math.round(v.left))))
    tip(this.time, t('ui.sky.left'))
    const key = `${f.biome}|${f.isle.seed}|${f.isle.cycle}|${f.version}|${v.tier}`
    if (key !== this.lastMap) {
      this.lastMap = key
      paintSkyBar(this.map, f, v.tier)
    }
    this.thumb.style.width = `${Math.min(100, (w.width / (r.hi - r.lo)) * 100).toFixed(2)}%`
    this.root.classList.toggle('low', hudRight > window.innerWidth - this.root.getBoundingClientRect().width - 14)
    this.follow()
  }

  private wireTrack(): void {
    const v = this.world.skyVisit
    const at = (e: PointerEvent): number => {
      const b = this.track.getBoundingClientRect()
      const r = v.row
      return r ? r.lo + (b.width > 0 ? Math.max(0, Math.min(1, (e.clientX - b.left) / b.width)) : 0.5) * (r.hi - r.lo) : 0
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
