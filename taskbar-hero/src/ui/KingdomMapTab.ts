import { iconImg, REGION_ICON, SLOT_ICON } from '../render/IconArt'
import { powerVerdict, VERDICT_INFO } from '../game/progression/PowerRating'
import { formatNumber } from '../game/format'
import type { GameWorld } from '../game/GameWorld'
import {
  ALL_REGIONS,
  dominantLoot,
  isPlayableRegionId,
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

import { BASTION_COORDS, paintWorldMap } from '../render/MapArt'

/** Posición del nodo 🏰 Mi Bastión en el pergamino (%). */
const BASTION_NODE = BASTION_COORDS
/** Nombre corto bajo cada nodo del mapa. */
const SHORT_NAME: Readonly<Record<RegionId, string>> = {
  forest: 'Bosque',
  catacombs: 'Catacumbas',
  volcano: 'Volcán',
  tundra: 'Escarcha',
  abyssal_coast: 'Costa',
  astral_citadel: 'Astral',
  void_throne: 'Vacío',
}
/** Color de acento de cada región (borde del nodo y franja de la ficha). */
const REGION_COLOR: Readonly<Record<RegionId, string>> = {
  forest: '#4ade80',
  catacombs: '#a8a29e',
  volcano: '#f97316',
  tundra: '#7dd3fc',
  abyssal_coast: '#2dd4bf',
  astral_citadel: '#c4b5fd',
  void_throne: '#a855f7',
}

interface MapNode {
  id: RegionId
  el: HTMLButtonElement
  seal: HTMLElement
  flame: HTMLElement
  /** Insignia de ciudad (nivel 1–5). */
  city: HTMLElement
  /** Bandera del héroe en la región activa. */
  hero: HTMLElement
}

/**
 * Pestaña "Mapa del Reino": pergamino con rutas punteadas y nodos de región, más la ficha de la
 * región seleccionada (crisis, botín dominante, mecánica, selector de nivel y botón de viaje).
 * Solo DOM: toda la lógica vive en ExpeditionSystem / GameWorld.
 */
export class KingdomMapTab implements Tab {
  readonly id = 'map'
  readonly labelKey = 'ui.tab.map' as const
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
  /** Ilustración del mapa (se repinta solo si cambia qué está desbloqueado). */
  private readonly art = h('canvas', { class: 'map-art' })
  private artKey = ''
  private readonly bastionView: BastionView
  private readonly bastionNode: HTMLButtonElement
  /** Vista de gestión del Bastión en lugar de la ficha de región. */
  private showingBastion = false

  constructor(
    private readonly world: GameWorld,
    private readonly cb: UiCallbacks,
  ) {
    this.selected = world.expedition.state.activeRegion
    const map = h('div', { class: 'kingdom-map' }, this.art)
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
      h('span', { class: 'node-icon' }, iconImg('castle')),
      h('span', { class: 'node-label' }, 'Bastión'),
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

  private buildNode(id: RegionId): HTMLButtonElement {
    const def = REGIONS[id]
    const seal = h('span', { class: 'node-seal', title: def.seal }, '🔰')
    const flame = h('span', { class: 'node-flame', title: 'Crisis del Día' }, '🔥')
    const city = h('span', { class: 'node-city' })
    const hero = h('span', { class: 'node-hero', title: 'Tu héroe está aquí' }, '🚩')
    const el = h(
      'button',
      {
        class: `map-node${def.comingSoon ? ' coming-soon' : ''}`,
        style: `left:${def.mapCoords.x}%;top:${def.mapCoords.y}%;--rc:${REGION_COLOR[id]}`,
        title: def.comingSoon ? `${def.name} · Próximamente` : def.name,
        onclick: () => {
          if (!isPlayableRegionId(id)) return
          this.selected = id
          this.showingBastion = false
          this.cb.playClick()
          this.refresh()
        },
      },
      h('span', { class: 'node-icon' }, def.comingSoon ? '?' : iconImg(REGION_ICON[id])),
      seal,
      flame,
      city,
      hero,
      h('span', { class: 'node-label' }, SHORT_NAME[id]),
    )
    this.nodes.push({ id, el, seal, flame, city, hero })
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
    // Repinta la ilustración solo si cambian las regiones desbloqueadas.
    const open = new Set<RegionId>()
    for (const id of PLAYABLE_REGIONS) if (s.regions[id].unlocked) open.add(id)
    const key = [...open].join(',')
    if (key !== this.artKey) {
      this.artKey = key
      paintWorldMap(this.art, open)
    }
    for (const n of this.nodes) {
      const prog = isPlayableRegionId(n.id) ? s.regions[n.id] : null
      n.hero.hidden = n.id !== s.activeRegion || world.scene.inBastion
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
    this.card.style.setProperty('--rc', REGION_COLOR[this.selected])
    const isCrisis = s.crisisRegion === this.selected
    this.title.replaceChildren(iconImg(REGION_ICON[this.selected]), ` ${def.name}${prog.sealObtained ? ' 🔰' : ''}`)
    setText(this.crisis, isCrisis ? `🔥 Crisis del Día: ${def.crisisTitle} (+20% XP, +15% botín)` : def.crisisTitle)
    const dom = dominantLoot(this.selected)
    const slot = SLOT_LABEL[dom.slot]
    this.loot.replaceChildren(iconImg(SLOT_ICON[dom.slot]), ` ${Math.round(dom.weight * 100)}% ${slot.name}`)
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
