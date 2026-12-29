import type { DestinationKind } from '../game/ExpeditionSystem'
import { ISLAND, PX_PER_METRE } from '../game/config'
import { DEST_NAME, type GameWorld, type IslandPlace } from '../game/GameWorld'
import { FORK_PICKS, isForkPick } from '../game/SideFork'
import { around, forkKey, ISLAND_LENGTH, mod } from '../game/world/Island'
import { t } from '../i18n'
import { iconImg, type IconId } from '../render/IconArt'
import { ISLE_ICON, ISLE_MAP_H, ISLE_MAP_W, paintIslandMap } from '../render/IslandMap'
import { CommandButton } from './commandButton'
import { button, el, setText, tip } from './dom'
import { FORK_ICON } from './forkPrompt'
import { holdArrow } from './holdArrow'
import { LevelDial } from './LevelDial'

/**
 * Barra de la isla: enseña la isla entera de punta a punta (las seis guaridas, el embarcadero y los parajes), por dónde
 * va el equipo y qué tramo se está mirando. Con las flechas, la rueda o arrastrando se mira cualquier otro sitio, y desde
 * allí se puede mandar al equipo o volver con él.
 */
export class IslandNav {
  readonly root: HTMLDivElement
  private readonly prev: HTMLButtonElement
  private readonly next: HTMLButtonElement
  private readonly dial: LevelDial
  private readonly command: CommandButton
  private readonly send: HTMLButtonElement
  private readonly home: HTMLButtonElement
  private readonly cancel: HTMLButtonElement
  private readonly goal: HTMLButtonElement
  private readonly goalText: HTMLSpanElement
  private readonly goalIcon: HTMLSpanElement
  private readonly track: HTMLDivElement
  private readonly map: HTMLCanvasElement
  /** El tramo que se ve, dos veces: una de las dos asoma por el otro lado cuando cruza el principio de la isla. */
  private readonly thumbs: readonly [HTMLDivElement, HTMLDivElement]
  private readonly team: HTMLDivElement
  private readonly hovered: IslandPlace = { kind: 'ground', ref: -1, x: 0 }
  private lastMap = ''
  private lastGoal = ''
  private lastWidth = 0
  private dragging = false
  private moved = false

  constructor(parent: HTMLElement, private readonly world: GameWorld) {
    this.root = el('div', 'park-nav isle-nav hidden')
    this.root.setAttribute('data-interactive', '')
    const step = (dir: 1 | -1): void => world.view.step(dir, world.expedition.distance, world.width)
    const push = (dir: 1 | -1 | 0): void => world.view.push(dir, world.expedition.distance)
    this.prev = holdArrow(-1, 'nav_prev', step, push)
    this.next = holdArrow(1, 'nav_next', step, push)
    this.track = el('div', 'park-track isle-track')
    this.track.setAttribute('data-interactive', '')
    this.map = el('canvas')
    this.map.width = ISLE_MAP_W
    this.map.height = ISLE_MAP_H
    this.thumbs = [el('div', 'park-thumb'), el('div', 'park-thumb')]
    this.team = el('div', 'isle-team')
    this.track.append(this.map, ...this.thumbs, this.team)
    this.wireTrack()
    this.goalIcon = el('span', 'isle-goal-icon')
    this.goalText = el('span')
    this.goal = button('', () => this.lookGoal(), undefined, 'hud-btn isle-goal')
    this.goal.append(this.goalIcon, this.goalText)
    this.cancel = button('', () => world.cancelOrder(), 'nav_stop', 'hud-btn')
    this.send = button('', () => world.orderHere(), 'vehicle', 'hud-btn')
    this.home = button('', () => world.view.home(world.width), 'team', 'hud-btn')
    this.dial = new LevelDial(() => world.orderSky(), () => world.orderMine())
    this.command = new CommandButton(world)
    this.root.append(this.command.node, ...this.dial.parts, this.goal, this.cancel, this.send, this.home, this.prev, this.track, this.next)
    this.root.addEventListener('wheel', (e) => {
      e.preventDefault()
      step(e.deltaY + e.deltaX > 0 ? 1 : -1)
    }, { passive: false })
    parent.append(this.root)
    this.relabel()
  }

  /** ¿Está a la vista? (los avisos del lienzo bajan una fila para no quedar debajo). */
  get open(): boolean {
    return !this.root.classList.contains('hidden')
  }

  relabel(): void {
    tip(this.prev, t('ui.isle.prev'))
    tip(this.next, t('ui.isle.next'))
    tip(this.track, t('ui.isle.track'))
    tip(this.home, t('ui.isle.home'))
    tip(this.cancel, t('ui.isle.cancel'))
    this.command.relabel()
    this.lastGoal = ''
  }

  /** Cada fotograma: el tramo que se mira y el equipo siguen su camino por la barra. */
  follow(): void {
    if (!this.open) return
    const w = this.world
    const ex = w.expedition
    const at = mod(ex.distance + w.view.off, ISLAND_LENGTH) / ISLAND_LENGTH
    this.thumbs[0].style.left = `${(at * 100).toFixed(2)}%`
    this.thumbs[1].style.left = `${(at * 100 - 100).toFixed(2)}%`
    this.team.style.left = `${((mod(ex.pos, ISLAND_LENGTH) / ISLAND_LENGTH) * 100).toFixed(2)}%`
  }

  /** 4 Hz. */
  update(hudRight: number): void {
    const w = this.world
    const ex = w.expedition
    const show = w.mode === 'expedition' && !w.settings.meeting && !w.resting && !w.voyage.on && ex.raid === null && !w.mineShown && !w.skyShown
    this.root.classList.toggle('hidden', !show)
    if (!show) return
    this.command.update()
    this.dial.set(0, t('level.surface'), w.canSky, w.canMine, t('ui.sky.send'), t('ui.mine.send'))
    const away = w.view.away
    this.root.classList.toggle('away', away)
    this.root.classList.toggle('trip', !away && ex.trip.on)
    this.send.classList.toggle('hidden', !away)
    this.home.classList.toggle('hidden', !away)
    this.goal.classList.toggle('hidden', away)
    this.cancel.classList.toggle('hidden', away || !ex.trip.on)
    if (away) {
      const name = w.placeName(w.spotAt(ex.distance + w.view.px + w.width / 2, this.hovered))
      const label = name ? t('ui.isle.sendTo', { name }) : t('ui.isle.send')
      tip(this.send, label)
    } else this.paintGoal()
    const seen = w.atlas.state.wonders[ex.biome]
    const key = `${ex.biome}|${ex.state.seed}|${ex.state.cleared}|${ex.lair}|${seen}|${w.forksKnown}`
    if (key !== this.lastMap) {
      this.lastMap = key
      paintIslandMap(this.map, ex.island, mod(ex.lair, ISLAND.regions), ex.state.cleared, seen, w.forksKnown)
    }
    if (w.width !== this.lastWidth) {
      this.lastWidth = w.width
      for (const th of this.thumbs) th.style.width = `${Math.min(100, (w.width / ISLAND_LENGTH) * 100).toFixed(2)}%`
    }
    // Si el HUD llega hasta aquí (monitores estrechos), la barra baja a la segunda fila.
    this.root.classList.toggle('low', hudRight > window.innerWidth - this.root.getBoundingClientRect().width - 14)
    this.follow()
  }

  /** Adónde va el equipo y cuánto le falta. */
  private paintGoal(): void {
    const ex = this.world.expedition
    const trip = ex.trip
    let icon: IconId
    let name: string
    let left = 0
    if (trip.on) {
      const h = this.hovered
      h.kind = trip.kind
      h.ref = trip.ref
      icon = trip.kind === 'harbor' ? 'harbor' : trip.kind === 'mine' ? 'mine' : trip.kind === 'sky' ? 'heli' : trip.kind === 'mark' ? 'eye' : isForkPick(trip.kind) ? FORK_ICON[trip.kind] : 'goal'
      name = this.world.placeName(h) || t('ui.isle.ground')
      left = Math.abs(trip.x - ex.pos)
    } else {
      const kind: DestinationKind = ex.exploring ? ex.island.lairKind(ex.explored) : ex.state.destination
      icon = `dest_${kind}`
      name = t(DEST_NAME[kind])
      left = ex.exploring ? 0 : ex.toLair
    }
    const n = Math.round(left / PX_PER_METRE)
    // Ya han llegado: en vez de «0 m», dónde están.
    const there = trip.on && trip.there
    const key = `${icon}|${name}|${there ? '' : n}`
    if (key === this.lastGoal) return
    if (this.lastGoal.split('|')[0] !== icon) this.goalIcon.replaceChildren(iconImg(icon))
    this.lastGoal = key
    setText(this.goalText, there ? t('float.mineMark') : `${n} m`)
    tip(this.goal, there || (ex.exploring && !trip.on) ? t('ui.isle.exploring', { name }) : t('ui.isle.goal', { name, n }))
  }

  /** La vista va a donde se dirige el equipo. */
  private lookGoal(): void {
    const w = this.world
    const ex = w.expedition
    const at = ex.trip.on ? ex.trip.x : ex.island.lairAt(ex.exploring ? ex.explored : ex.lair) + 200
    w.view.look(at, ex.distance, w.width)
  }

  /** Sitio de la isla que hay bajo el ratón, contado cerca del equipo. */
  private at(e: PointerEvent): number {
    const r = this.track.getBoundingClientRect()
    const ex = this.world.expedition
    const u = r.width > 0 ? Math.max(0, Math.min(1, (e.clientX - r.left) / r.width)) : 0
    return ex.distance + around(ex.distance, u * ISLAND_LENGTH)
  }

  private wireTrack(): void {
    const w = this.world
    this.track.addEventListener('pointerdown', (e) => {
      this.dragging = true
      this.moved = false
      this.track.setPointerCapture(e.pointerId)
      w.view.look(this.at(e), w.expedition.distance, w.width)
    })
    this.track.addEventListener('pointermove', (e) => {
      if (this.dragging) {
        if (!this.moved && Math.abs(e.movementX) < 1) return
        this.moved = true
        w.view.set(this.at(e), w.expedition.distance, w.width)
        this.follow()
        return
      }
      tip(this.track, this.nameNear(this.at(e)))
    })
    const drop = (): void => { this.dragging = false }
    this.track.addEventListener('pointerup', drop)
    this.track.addEventListener('pointercancel', drop)
  }

  /** Lo que hay por ahí: la guarida del icono que se señala o, si no, a cuántos metros queda. */
  private nameNear(x: number): string {
    const w = this.world
    const ex = w.expedition
    const n = Math.round(Math.abs(x - ex.pos) / PX_PER_METRE)
    const half = ((ISLE_ICON / 2 + 1) / ISLE_MAP_W) * ISLAND_LENGTH
    if (Math.abs(around(x, ex.pos)) < half / 3) return t('ui.isle.team')
    let name = ''
    for (let k = 0; k < ISLAND.regions; k++) if (Math.abs(around(x, ex.island.lairAt(k) + 160)) < half) name = t(DEST_NAME[ex.island.lairKind(k)])
    if (Math.abs(around(x, ex.island.wonder.x + ex.island.wonder.w / 2)) < half / 2) name = t(w.wonderKey)
    if (!name && Math.abs(around(x, ex.island.mineX)) < half / 2) name = w.placeName(w.spotAt(ex.island.mineX, this.hovered))
    if (!name && Math.abs(around(x, ex.island.padX)) < half / 2) name = w.placeName(w.spotAt(ex.island.padX, this.hovered))
    if (!name && Math.abs(around(x, ex.island.harborX + ISLAND.harbor.w / 2)) < half / 2) name = w.placeName(w.spotAt(ex.island.harborX + 10, this.hovered))
    if (!name && w.forksKnown) for (const f of ex.island.forks) for (const pick of FORK_PICKS) if (Math.abs(around(x, f[pick])) < half / 3) name = t(forkKey(pick))
    return t('ui.isle.goal', { name: name || t('ui.isle.ground'), n })
  }
}
