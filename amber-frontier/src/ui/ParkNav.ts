import type { GameWorld } from '../game/GameWorld'
import type { Landmark } from '../game/park/ParkMap'
import type { Settings } from '../game/Settings'
import { t } from '../i18n'
import { iconImg, type IconId } from '../render/IconArt'
import { button, el } from './dom'

/** Los tres parques del Santuario, con el color de su tramo en la barra. */
const ZONES = [
  { place: 'land', icon: 'zone_land', color: '#84cc6a' },
  { place: 'aviary', icon: 'zone_aviary', color: '#f59e0b' },
  { place: 'lagoon', icon: 'zone_lagoon', color: '#38bdf8' },
] as const satisfies readonly { place: Landmark; icon: IconId; color: string }[]
/** Una pulsación más larga que esto (ms) mueve la cámara mientras se mantiene. */
const HOLD_MS = 220

/**
 * Barra de recorrido del Parque: saltar a la Reserva, al Aviario o al Oceanario; mover la cámara a mano
 * (pulsar o mantener las flechas, arrastrar la barra o usar la rueda) y detener o seguir el paseo. Desde el
 * Safari solo enseña el botón para volver aquí.
 */
export class ParkNav {
  readonly root: HTMLDivElement
  private readonly zones: { place: Landmark; btn: HTMLButtonElement }[] = []
  private readonly prev: HTMLButtonElement
  private readonly next: HTMLButtonElement
  private readonly tour: HTMLButtonElement
  private readonly view: HTMLButtonElement
  private readonly track: HTMLDivElement
  private readonly thumb: HTMLDivElement
  private lastRev = -1
  private lastTour: boolean | null = null
  private lastView = ''
  private holdTimer = 0
  private dragging = false

  constructor(parent: HTMLElement, private readonly world: GameWorld, private readonly set: (patch: Partial<Settings>) => void) {
    this.root = el('div', 'park-nav hidden')
    this.root.setAttribute('data-interactive', '')
    for (const z of ZONES) {
      const btn = button('', () => world.park.visit(z.place), z.icon, 'hud-btn')
      btn.style.borderBottomColor = z.color
      this.zones.push({ place: z.place, btn })
    }
    this.prev = this.arrow(-1, 'nav_prev')
    this.next = this.arrow(1, 'nav_next')
    this.tour = button('', () => this.set({ parkTour: !world.settings.parkTour }), undefined, 'hud-btn')
    this.view = button('', () => this.set({ parkView: world.settings.parkView === 'safari' ? 'classic' : 'safari' }), undefined, 'hud-btn')
    this.track = el('div', 'park-track')
    this.track.setAttribute('data-interactive', '')
    this.thumb = el('div', 'park-thumb')
    this.track.append(this.thumb)
    this.wireTrack()
    this.root.append(...this.zones.map((z) => z.btn), this.prev, this.track, this.next, this.tour, this.view)
    // La rueda sobre la barra recorre el parque.
    this.root.addEventListener('wheel', (e) => {
      if (world.settings.parkView === 'safari') return
      e.preventDefault()
      world.park.pan(e.deltaY + e.deltaX > 0 ? 1 : -1)
    }, { passive: false })
    parent.append(this.root)
    this.relabel()
  }

  /** ¿Está a la vista? (los avisos del lienzo bajan una fila para no quedar debajo). */
  get open(): boolean {
    return !this.root.classList.contains('hidden')
  }

  relabel(): void {
    for (const z of this.zones) z.btn.title = t(`park.zone.${z.place}`)
    this.prev.title = t('ui.nav.prev')
    this.next.title = t('ui.nav.next')
    this.track.title = t('ui.nav.scrub')
    this.lastTour = null
    this.lastView = ''
    this.lastRev = -1
  }

  /** Cada fotograma con el Parque abierto: el pulgar sigue a la cámara. */
  follow(): void {
    if (!this.open || this.world.settings.parkView === 'safari') return
    const p = this.world.park
    const world = Math.max(1, p.worldWidth)
    this.thumb.style.left = `${((p.camera.px / world) * 100).toFixed(2)}%`
  }

  /** 4 Hz. */
  update(hudRight: number): void {
    const w = this.world
    const show = w.mode === 'park' && !w.settings.meeting
    this.root.classList.toggle('hidden', !show)
    if (!show) return
    const safari = w.settings.parkView === 'safari'
    if (w.settings.parkView !== this.lastView) {
      this.lastView = w.settings.parkView
      this.root.classList.toggle('safari', safari)
      this.view.replaceChildren(iconImg(safari ? 'park' : 'vehicle'))
      this.view.title = t(safari ? 'ui.nav.toPark' : 'ui.nav.toSafari')
    }
    // Si el HUD llega hasta aquí (monitores estrechos), la barra baja a la segunda fila.
    this.root.classList.toggle('low', hudRight > window.innerWidth - this.root.offsetWidth - 14)
    if (safari) return
    if (w.settings.parkTour !== this.lastTour) {
      this.lastTour = w.settings.parkTour
      this.tour.replaceChildren(iconImg(w.settings.parkTour ? 'nav_pause' : 'nav_play'))
      this.tour.title = t(w.settings.parkTour ? 'ui.nav.pause' : 'ui.nav.play')
    }
    const park = w.park
    const place = park.place
    for (const z of this.zones) z.btn.classList.toggle('active', z.place === place)
    if (park.mapRev !== this.lastRev) {
      this.lastRev = park.mapRev
      this.paint()
    }
  }

  /** Pinta los tramos de cada parque en la barra y esconde los que aún no existen. */
  private paint(): void {
    const park = this.world.park
    const total = Math.max(1, park.worldWidth)
    const stops: string[] = []
    for (const z of ZONES) {
      let from = -1
      let to = -1
      for (const p of park.plots()) {
        if (p.kind !== z.place) continue
        if (from < 0) from = p.left
        to = p.right
      }
      const btn = this.zones.find((q) => q.place === z.place)?.btn
      btn?.classList.toggle('hidden', from < 0)
      if (from < 0) continue
      const a = ((from / total) * 100).toFixed(1)
      const b = ((to / total) * 100).toFixed(1)
      stops.push(`transparent ${a}%`, `${z.color} ${a}%`, `${z.color} ${b}%`, `transparent ${b}%`)
    }
    this.track.style.backgroundImage = stops.length > 0 ? `linear-gradient(90deg, ${stops.join(', ')})` : 'none'
    this.thumb.style.width = `${Math.min(100, (park.width / total) * 100).toFixed(2)}%`
  }

  /** Flecha: un toque avanza una zancada; mantenerla pulsada mueve la cámara hasta soltarla. */
  private arrow(dir: 1 | -1, icon: IconId): HTMLButtonElement {
    const park = this.world.park
    let held = false
    const b = button('', () => {
      if (!held) park.pan(dir)
      held = false
    }, icon, 'hud-btn')
    const stop = (): void => {
      window.clearTimeout(this.holdTimer)
      if (park.camera.drive !== 0) park.camera.push(0)
    }
    b.addEventListener('pointerdown', () => {
      held = false
      window.clearTimeout(this.holdTimer)
      this.holdTimer = window.setTimeout(() => {
        held = true
        park.camera.push(dir)
      }, HOLD_MS)
    })
    for (const ev of ['pointerup', 'pointerleave', 'pointercancel'] as const) b.addEventListener(ev, stop)
    return b
  }

  private wireTrack(): void {
    const park = this.world.park
    const to = (e: PointerEvent): void => {
      const r = this.track.getBoundingClientRect()
      const half = Math.min(1, park.width / Math.max(1, park.worldWidth)) / 2
      if (r.width <= 0 || half >= 0.5) return
      park.scrub(((e.clientX - r.left) / r.width - half) / (1 - 2 * half))
      this.follow()
    }
    this.track.addEventListener('pointerdown', (e) => {
      this.dragging = true
      this.track.setPointerCapture(e.pointerId)
      to(e)
    })
    this.track.addEventListener('pointermove', (e) => { if (this.dragging) to(e) })
    const drop = (): void => { this.dragging = false }
    this.track.addEventListener('pointerup', drop)
    this.track.addEventListener('pointercancel', drop)
  }
}
