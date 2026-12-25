import type { GameWorld } from '../game/GameWorld'
import type { Landmark } from '../game/park/ParkMap'
import type { SafariStop } from '../game/park/SafariSystem'
import type { Settings } from '../game/Settings'
import { t, type TranslationKey } from '../i18n'
import { iconImg, type IconId } from '../render/IconArt'
import { button, el, tip } from './dom'
import { crestImg } from './portraits'

/** Los tres parques del Santuario, con el color de su tramo en la barra. */
const ZONES = [
  { place: 'land', icon: 'zone_land', color: '#84cc6a' },
  { place: 'aviary', icon: 'zone_aviary', color: '#f59e0b' },
  { place: 'lagoon', icon: 'zone_lagoon', color: '#38bdf8' },
] as const satisfies readonly { place: Landmark; icon: IconId; color: string }[]
/** (L4·70) Paradas del Safari a las que se salta a mano, a cada lado de la flecha que sigue la ruta. */
const STOPS = [
  { stop: 'prev', icon: 'nav_prev', title: 'ui.nav.islePrev' },
  { stop: 'lab', icon: 'lab', title: 'ui.nav.toLab' },
  { stop: 'museum', icon: 'museum', title: 'ui.nav.toMuseum' },
  { stop: 'favorite', icon: 'heart', title: 'ui.nav.toFavorite' },
  { stop: 'next', icon: 'nav_next', title: 'ui.nav.isleNext' },
] as const satisfies readonly { stop: SafariStop; icon: IconId; title: TranslationKey }[]
/** Una pulsación más larga que esto (ms) mueve la cámara mientras se mantiene. */
const HOLD_MS = 220
/** Descanso (ms) entre dos saltos de isla con la rueda. */
const WHEEL_MS = 450

/**
 * Barra de recorrido del Parque: saltar a la Reserva, al Aviario o al Oceanario; mover la cámara a mano
 * (pulsar o mantener las flechas, arrastrar la barra o usar la rueda) y detener o seguir el paseo. En el Safari
 * enseña las paradas del Rover (isla anterior y siguiente, Laboratorio, Museo y la del favorito) y el botón para
 * volver aquí.
 */
export class ParkNav {
  readonly root: HTMLDivElement
  private readonly zones: { place: Landmark; btn: HTMLButtonElement }[] = []
  private readonly isles: { stop: SafariStop; title: TranslationKey; btn: HTMLButtonElement }[] = []
  private readonly prev: HTMLButtonElement
  private readonly next: HTMLButtonElement
  private readonly tour: HTMLButtonElement
  private readonly view: HTMLButtonElement
  /** (L5·8) De visita: de quién es el parque (emblema y nivel) y su postal de recuerdo. */
  private readonly host: HTMLSpanElement
  private readonly card: HTMLButtonElement
  private readonly track: HTMLDivElement
  private readonly thumb: HTMLDivElement
  private lastRev = -1
  private lastTour: boolean | null = null
  private lastView = ''
  private holdTimer = 0
  private dragging = false
  private lastWheel = 0

  constructor(parent: HTMLElement, private readonly world: GameWorld, private readonly set: (patch: Partial<Settings>) => void, postcard: () => void) {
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
    this.view = button('', () => {
      if (world.visit.on) world.leaveVisit()
      else this.set({ parkView: world.settings.parkView === 'safari' ? 'classic' : 'safari' })
    }, undefined, 'hud-btn')
    this.host = el('span', 'visit-host nav-visit')
    this.card = button('', postcard, 'card', 'hud-btn nav-visit')
    this.track = el('div', 'park-track')
    this.track.setAttribute('data-interactive', '')
    this.thumb = el('div', 'park-thumb')
    this.track.append(this.thumb)
    this.wireTrack()
    for (const s of STOPS) this.isles.push({ stop: s.stop, title: s.title, btn: button('', () => this.jump(s.stop), s.icon, 'hud-btn nav-isle') })
    this.root.append(...this.zones.map((z) => z.btn), this.prev, this.track, this.next, this.tour, this.host, ...this.isles.map((s) => s.btn), this.card, this.view)
    // La rueda sobre la barra recorre el parque; en el Safari, las islas.
    this.root.addEventListener('wheel', (e) => {
      e.preventDefault()
      if (world.tourShown) {
        const now = performance.now()
        if (now - this.lastWheel < WHEEL_MS) return
        this.lastWheel = now
        this.jump(e.deltaY + e.deltaX > 0 ? 'next' : 'prev')
        return
      }
      world.park.pan(e.deltaY + e.deltaX > 0 ? 1 : -1)
    }, { passive: false })
    parent.append(this.root)
    this.relabel()
  }

  private jump(stop: SafariStop): void {
    if (this.world.visit.on) this.world.visit.safari.jump(stop)
    else this.world.safariJump(stop)
  }

  /** ¿Está a la vista? (los avisos del lienzo bajan una fila para no quedar debajo). */
  get open(): boolean {
    return !this.root.classList.contains('hidden')
  }

  relabel(): void {
    for (const z of this.zones) tip(z.btn, t(`park.zone.${z.place}`))
    for (const s of this.isles) tip(s.btn, t(s.title))
    tip(this.prev, t('ui.nav.prev'))
    tip(this.next, t('ui.nav.next'))
    tip(this.track, t('ui.nav.scrub'))
    tip(this.card, t('ui.visit.postcard'))
    this.lastTour = null
    this.lastView = ''
    this.lastRev = -1
  }

  /** Cada fotograma con el Parque abierto: el pulgar sigue a la cámara. */
  follow(): void {
    if (!this.open || this.world.tourShown) return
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
    const safari = w.tourShown
    const guest = w.visit.card
    const view = guest ? `visit${w.visit.count}` : w.settings.parkView
    if (view !== this.lastView) {
      this.lastView = view
      this.root.classList.toggle('safari', safari)
      this.root.classList.toggle('visit', guest !== null)
      this.view.replaceChildren(iconImg(safari ? 'park' : 'vehicle'))
      tip(this.view, t(guest ? 'ui.visit.back' : safari ? 'ui.nav.toPark' : 'ui.nav.toSafari'))
      if (guest) this.host.replaceChildren(crestImg(guest.crest, 6), el('span', '', t('ui.visit.host', { n: guest.level })))
      this.view.classList.toggle('go-home', guest !== null)
    }
    // Si el HUD llega hasta aquí (monitores estrechos), la barra baja a la segunda fila.
    this.root.classList.toggle('low', hudRight > window.innerWidth - this.root.getBoundingClientRect().width - 14)
    if (safari) {
      const sf = w.tour
      sf.favorite = guest ? null : w.park.state.favorite
      for (const s of this.isles) {
        if (s.stop === 'prev' || s.stop === 'next') continue
        const here = sf.atStop(s.stop)
        s.btn.classList.toggle('active', here)
        s.btn.classList.toggle('hidden', !here && sf.stopIsland(s.stop) < 0)
      }
      return
    }
    if (w.settings.parkTour !== this.lastTour) {
      this.lastTour = w.settings.parkTour
      this.tour.replaceChildren(iconImg(w.settings.parkTour ? 'nav_pause' : 'nav_play'))
      tip(this.tour, t(w.settings.parkTour ? 'ui.nav.pause' : 'ui.nav.play'))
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
