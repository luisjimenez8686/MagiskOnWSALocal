import { powerVerdict, VERDICT_INFO } from '../game/progression/PowerRating'
import { formatNumber } from '../game/format'
import type { GameWorld } from '../game/GameWorld'
import {
  ALL_REGIONS,
  dominantLoot,
  isPlayableRegionId,
  MAP_ROUTES,
  MECHANICS,
  PLAYABLE_REGIONS,
  REGIONS,
  SLOT_LABEL,
  type PlayableRegionId,
  type RegionId,
} from '../game/world/RegionRegistry'
import { BastionView } from './BastionModal'
import { h, setDisabled, setText, toggleClass } from './dom'
import type { Tab, UiCallbacks } from './types'

import { CITIES, CITY_TITLES } from '../game/kingdom/KingdomSystem'

const SVG_NS = 'http://www.w3.org/2000/svg'
/** Posición del nodo 🏰 Mi Bastión en el pergamino (%). */
const BASTION_NODE = { x: 34, y: 80 } as const

interface MapNode {
  id: RegionId
  el: HTMLButtonElement
  seal: HTMLElement
  flame: HTMLElement
  /** Insignia de ciudad (nivel 1–5). */
  city: HTMLElement
}

/**
 * Pestaña "Mapa del Reino": pergamino con rutas punteadas y nodos de región, más la ficha de la
 * región seleccionada (crisis, botín dominante, mecánica, selector de nivel y botón de viaje).
 * Solo DOM: toda la lógica vive en ExpeditionSystem / GameWorld.
 */
export class KingdomMapTab implements Tab {
  readonly id = 'map'
  readonly label = '🗺️ Mapa'
  readonly el: HTMLElement
  private selected: PlayableRegionId
  private readonly nodes: MapNode[] = []
  /** Nivel elegido en la ficha. En la región activa no se aplica hasta pulsar el botón de viaje. */
  private readonly pending = new Map<PlayableRegionId, number>()

  private readonly title = h('div', { class: 'region-title' })
  private readonly crisis = h('div', { class: 'muted small region-crisis' })
  private readonly loot = h('span', { class: 'region-chip' })
  private readonly mechanic = h('span', { class: 'region-chip' })
  private readonly tierText = h('span', { class: 'tier-text' })
  /** Poder del héroe frente al recomendado para el nivel elegido. */
  private readonly power = h('div', { class: 'region-power small' })
  private readonly tierDown: HTMLButtonElement
  private readonly tierUp: HTMLButtonElement
  private readonly auto: HTMLInputElement
  private readonly travel: HTMLButtonElement
  private readonly lockText = h('div', { class: 'muted small region-lock' })
  private readonly status = h('div', { class: 'muted small' })
  private readonly controls: HTMLElement
  private readonly card: HTMLElement
  private readonly bastionView: BastionView
  private readonly bastionNode: HTMLButtonElement
  /** Vista de gestión del Bastión en lugar de la ficha de región. */
  private showingBastion = false

  constructor(
    private readonly world: GameWorld,
    private readonly cb: UiCallbacks,
  ) {
    this.selected = world.expedition.state.activeRegion
    const map = h('div', { class: 'kingdom-map' }, this.buildRoutes())
    for (const id of ALL_REGIONS) map.append(this.buildNode(id))
    // Nodo permanente del Bastión (centro-oeste, junto al Bosque).
    this.bastionNode = h(
      'button',
      {
        class: 'map-node bastion-node',
        style: `left:${BASTION_NODE.x}%;top:${BASTION_NODE.y}%`,
        title: 'Mi Bastión',
        onclick: () => {
          this.cb.playClick()
          this.showBastion()
        },
      },
      h('span', { class: 'node-icon' }, '🏰'),
    )
    map.append(this.bastionNode)
    this.bastionView = new BastionView(world, cb, () => {
      this.showingBastion = false
      this.refresh()
    })

    this.tierDown = h('button', { class: 'small-btn tier-btn', onclick: () => this.changeTier(-1) }, '◀')
    this.tierUp = h('button', { class: 'small-btn tier-btn', onclick: () => this.changeTier(1) }, '▶')
    this.auto = h('input', {
      type: 'checkbox',
      onchange: () => {
        world.setAutoAdvance(this.auto.checked)
        cb.playClick()
      },
    })
    this.travel = h(
      'button',
      {
        class: 'small-btn travel-btn',
        onclick: () => {
          if (world.travelToRegion(this.selected, this.pendingTier(this.selected))) cb.playClick()
          this.pending.delete(this.selected)
          this.refresh()
        },
      },
      'Viajar',
    )
    this.controls = h(
      'div',
      { class: 'row tight region-controls' },
      this.tierDown,
      this.tierText,
      this.tierUp,
      h('label', { class: 'auto-advance small' }, this.auto, ' Auto-Avanzar'),
      this.travel,
    )
    this.card = h(
      'div',
      { class: 'region-card' },
      this.title,
      this.crisis,
      h('div', { class: 'row tight region-chips' }, this.loot, this.mechanic),
      this.controls,
      this.power,
      this.lockText,
    )
    this.el = h('div', { hidden: true }, map, this.card, this.status, this.bastionView.el)
  }

  /** Muestra la gestión del Bastión (nodo del mapa o botón 🏰 del HUD). */
  showBastion(): void {
    this.showingBastion = true
    this.refresh()
  }

  private buildRoutes(): SVGSVGElement {
    const svg = document.createElementNS(SVG_NS, 'svg')
    svg.setAttribute('class', 'map-routes')
    svg.setAttribute('viewBox', '0 0 100 100')
    svg.setAttribute('preserveAspectRatio', 'none')
    for (const [a, b] of MAP_ROUTES) {
      const pa = REGIONS[a].mapCoords
      const pb = REGIONS[b].mapCoords
      const line = document.createElementNS(SVG_NS, 'line')
      line.setAttribute('x1', String(pa.x))
      line.setAttribute('y1', String(pa.y))
      line.setAttribute('x2', String(pb.x))
      line.setAttribute('y2', String(pb.y))
      line.setAttribute('vector-effect', 'non-scaling-stroke')
      if (REGIONS[a].comingSoon || REGIONS[b].comingSoon) line.setAttribute('class', 'route-future')
      svg.append(line)
    }
    // Camino del Bastión al Bosque.
    const home = document.createElementNS(SVG_NS, 'line')
    const forest = REGIONS.forest.mapCoords
    home.setAttribute('x1', String(BASTION_NODE.x))
    home.setAttribute('y1', String(BASTION_NODE.y))
    home.setAttribute('x2', String(forest.x))
    home.setAttribute('y2', String(forest.y))
    home.setAttribute('vector-effect', 'non-scaling-stroke')
    svg.append(home)
    return svg
  }

  private buildNode(id: RegionId): HTMLButtonElement {
    const def = REGIONS[id]
    const seal = h('span', { class: 'node-seal', title: def.seal }, '🔰')
    const flame = h('span', { class: 'node-flame', title: 'Crisis del Día' }, '🔥')
    const city = h('span', { class: 'node-city' })
    const el = h(
      'button',
      {
        class: `map-node${def.comingSoon ? ' coming-soon' : ''}`,
        style: `left:${def.mapCoords.x}%;top:${def.mapCoords.y}%`,
        title: def.comingSoon ? `${def.name} · Próximamente` : def.name,
        onclick: () => {
          if (!isPlayableRegionId(id)) return
          this.selected = id
          this.showingBastion = false
          this.cb.playClick()
          this.refresh()
        },
      },
      h('span', { class: 'node-icon' }, def.comingSoon ? '?' : def.icon),
      seal,
      flame,
      city,
    )
    this.nodes.push({ id, el, seal, flame, city })
    return el
  }

  private pendingTier(id: PlayableRegionId): number {
    const exp = this.world.expedition
    const tier = this.pending.get(id) ?? exp.state.regions[id].selectedTier
    return Math.max(1, Math.min(tier, exp.maxSelectableTier(id)))
  }

  private changeTier(delta: number): void {
    const id = this.selected
    const tier = Math.max(1, Math.min(this.pendingTier(id) + delta, this.world.expedition.maxSelectableTier(id)))
    // Fuera de la región activa se guarda ya; en la activa espera a "Iniciar Expedición".
    if (id === this.world.expedition.state.activeRegion) this.pending.set(id, tier)
    else this.world.setExpeditionTier(id, tier)
    this.cb.playClick()
    this.refresh()
  }

  refresh(world: GameWorld = this.world): void {
    const exp = world.expedition
    const s = exp.state
    toggleClass(this.bastionNode, 'selected', this.showingBastion)
    toggleClass(this.bastionNode, 'active', world.scene.inBastion)
    this.card.hidden = this.showingBastion
    this.status.hidden = this.showingBastion
    this.bastionView.el.hidden = !this.showingBastion
    if (this.showingBastion) this.bastionView.refresh(world)
    for (const n of this.nodes) {
      const prog = isPlayableRegionId(n.id) ? s.regions[n.id] : null
      toggleClass(n.el, 'locked', !prog?.unlocked)
      toggleClass(n.el, 'active', n.id === s.activeRegion)
      toggleClass(n.el, 'selected', !this.showingBastion && n.id === this.selected)
      n.seal.hidden = !prog?.sealObtained
      n.flame.hidden = s.crisisRegion !== n.id
      const cityLv = isPlayableRegionId(n.id) ? world.progress.kingdom.cities[n.id] : 0
      n.city.hidden = cityLv <= 0
      if (cityLv > 0) {
        setText(n.city, `🏘️${cityLv}`)
        n.city.title = `${CITIES[n.id as PlayableRegionId].name} · ${CITY_TITLES[cityLv] ?? ''}`
      }
    }

    const def = REGIONS[this.selected]
    const prog = s.regions[this.selected]
    const isCrisis = s.crisisRegion === this.selected
    setText(this.title, `${def.icon} ${def.name}${prog.sealObtained ? ' 🔰' : ''}`)
    setText(this.crisis, isCrisis ? `🔥 Crisis del Día: ${def.crisisTitle} (+20% XP, +15% botín)` : def.crisisTitle)
    const dom = dominantLoot(this.selected)
    const slot = SLOT_LABEL[dom.slot]
    setText(this.loot, `${slot.icon} ${Math.round(dom.weight * 100)}% ${slot.name}`)
    const mech = MECHANICS[def.worldMechanic]
    setText(this.mechanic, `⚙️ ${mech.name}`)
    this.mechanic.title = mech.description

    this.controls.hidden = !prog.unlocked
    this.lockText.hidden = prog.unlocked
    if (!prog.unlocked) {
      setText(this.lockText, `🔒 Requisito: ${def.unlockCondition.label}`)
    } else {
      const max = exp.maxSelectableTier(this.selected)
      const tier = this.pendingTier(this.selected)
      setText(this.tierText, `Nv. ${tier}`)
      setDisabled(this.tierDown, tier <= 1)
      setDisabled(this.tierUp, tier >= max)
      if (this.auto.checked !== s.autoAdvance) this.auto.checked = s.autoAdvance
      const here = s.activeRegion === this.selected
      const running = here && exp.tier === tier
      setText(this.travel, running ? 'En curso' : here ? 'Iniciar Expedición' : 'Viajar')
      setDisabled(this.travel, running)
      const mine = this.world.heroPower
      const rec = this.world.recommendedPower(this.selected, tier)
      const verdict = VERDICT_INFO[powerVerdict(mine, rec)]
      setText(this.power, `⚔️ Tu Poder ${formatNumber(mine)} · Recomendado ${formatNumber(rec)} · ${verdict.label}`)
      this.power.style.color = verdict.color
      this.power.title = 'Poder = daño por segundo × vida efectiva. Sube con Mejoras, Talentos y equipo.'
    }
    this.power.hidden = !prog.unlocked

    const best = prog.highestTierCleared > 0 ? `Mejor: Nv.${prog.highestTierCleared}` : 'Sin completar'
    setText(
      this.status,
      `Ahora: ${exp.hudLabel} · ${best} · Sellos ${exp.seals}/${PLAYABLE_REGIONS.length}`,
    )
  }
}
