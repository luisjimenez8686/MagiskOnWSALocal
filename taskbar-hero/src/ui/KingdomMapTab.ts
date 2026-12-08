import { t, type TranslationKey } from '../i18n'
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
import { RiftSection } from './RiftSection'
import { h, setDisabled, setText, toggleClass } from './dom'
import type { Tab, UiCallbacks } from './types'

import { CITIES, cityTitle } from '../game/kingdom/KingdomSystem'

import { BASTION_COORDS, paintWorldMap } from '../render/MapArt'

/** Posición del nodo 🏰 Mi Bastión en el pergamino (%). */
const BASTION_NODE = BASTION_COORDS
/** Nombre corto bajo cada nodo del mapa. */
const SHORT_NAME: Readonly<Record<RegionId, TranslationKey>> = {
  forest: 'map.short.forest',
  catacombs: 'map.short.catacombs',
  volcano: 'map.short.volcano',
  tundra: 'map.short.tundra',
  abyssal_coast: 'map.short.abyssal_coast',
  astral_citadel: 'map.short.astral_citadel',
  void_throne: 'map.short.void_throne',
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
  /** Ficha de la Fisura semanal (nodo especial del mapa). */
  private showingRift = false
  private readonly riftView: RiftSection
  private readonly riftNode: HTMLButtonElement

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
        title: t('bastion.mineShort'),
        onclick: () => {
          this.cb.playClick()
          this.showBastion()
        },
      },
      h('span', { class: 'node-icon' }, iconImg('castle')),
      h('span', { class: 'node-label' }, t('map.bastion')),
    )
    map.append(this.bastionNode)
    // Nodo especial de la Fisura del Vacío (arriba a la derecha del pergamino).
    this.riftNode = h(
      'button',
      {
        class: 'map-node rift-node',
        style: 'left:90%;top:16%;--rc:#a855f7',
        title: t('rift.title'),
        onclick: () => {
          this.cb.playClick()
          this.showingRift = true
          this.showingBastion = false
          this.refresh()
        },
      },
      h('span', { class: 'node-icon' }, iconImg('rift')),
      h('span', { class: 'node-label' }, t('rift.short')),
    )
    map.append(this.riftNode)
    this.riftView = new RiftSection(world, cb)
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
      t('map.travel'),
    )
    this.controls = h(
      'div',
      { class: 'row tight region-controls' },
      this.tierDown,
      this.tierText,
      this.tierUp,
      h('label', { class: 'auto-advance small' }, this.auto, ` ${t('map.autoAdvance')}`),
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
    this.el = h('div', { hidden: true }, map, this.card, this.riftView.el, this.status, this.bastionView.el)
  }

  get bastionShown(): boolean {
    return this.showingBastion
  }

  /** Muestra la gestión del Bastión (nodo del mapa o botón 🏰 del HUD). */
  showBastion(): void {
    this.showingBastion = true
    this.showingRift = false
    this.refresh()
  }

  private buildNode(id: RegionId): HTMLButtonElement {
    const def = REGIONS[id]
    const seal = h('span', { class: 'node-seal', title: def.seal }, '🔰')
    const flame = h('span', { class: 'node-flame', title: t('map.crisis') }, '🔥')
    const city = h('span', { class: 'node-city' })
    const hero = h('span', { class: 'node-hero', title: t('map.heroHere') }, '🚩')
    const el = h(
      'button',
      {
        class: `map-node${def.comingSoon ? ' coming-soon' : ''}`,
        style: `left:${def.mapCoords.x}%;top:${def.mapCoords.y}%;--rc:${REGION_COLOR[id]}`,
        title: def.comingSoon ? t('map.comingSoon', { name: def.name }) : def.name,
        onclick: () => {
          if (!isPlayableRegionId(id)) return
          this.selected = id
          this.showingBastion = false
          this.showingRift = false
          this.cb.playClick()
          this.refresh()
        },
      },
      h('span', { class: 'node-icon' }, def.comingSoon ? '?' : iconImg(REGION_ICON[id])),
      seal,
      flame,
      city,
      hero,
      h('span', { class: 'node-label' }, t(SHORT_NAME[id])),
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
    this.card.hidden = this.showingBastion || this.showingRift
    this.status.hidden = this.showingBastion
    this.bastionView.el.hidden = !this.showingBastion
    this.riftView.el.hidden = !this.showingRift || this.showingBastion
    toggleClass(this.riftNode, 'selected', this.showingRift)
    if (this.showingBastion) this.bastionView.refresh(world)
    if (this.showingRift) this.riftView.refresh()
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
        n.city.title = `${CITIES[n.id as PlayableRegionId].name} · ${cityTitle(cityLv)}`
      }
    }

    const def = REGIONS[this.selected]
    const prog = s.regions[this.selected]
    this.card.style.setProperty('--rc', REGION_COLOR[this.selected])
    const isCrisis = s.crisisRegion === this.selected
    this.title.replaceChildren(iconImg(REGION_ICON[this.selected]), ` ${def.name}${prog.sealObtained ? ' 🔰' : ''}`)
    setText(this.crisis, isCrisis ? t('map.crisisLine', { title: def.crisisTitle }) : def.crisisTitle)
    const dom = dominantLoot(this.selected)
    const slot = SLOT_LABEL[dom.slot]
    this.loot.replaceChildren(iconImg(SLOT_ICON[dom.slot]), ` ${Math.round(dom.weight * 100)}% ${slot.name}`)
    const mech = MECHANICS[def.worldMechanic]
    setText(this.mechanic, `⚙️ ${mech.name}`)
    this.mechanic.title = mech.description

    this.controls.hidden = !prog.unlocked
    this.lockText.hidden = prog.unlocked
    if (!prog.unlocked) {
      setText(this.lockText, t('map.requirement', { req: def.unlockCondition.label }))
    } else {
      const max = exp.maxSelectableTier(this.selected)
      const tier = this.pendingTier(this.selected)
      setText(this.tierText, t('map.tier', { tier }))
      setDisabled(this.tierDown, tier <= 1)
      setDisabled(this.tierUp, tier >= max)
      if (this.auto.checked !== s.autoAdvance) this.auto.checked = s.autoAdvance
      const here = s.activeRegion === this.selected
      const running = here && exp.tier === tier
      setText(this.travel, t(running ? 'map.running' : here ? 'map.start' : 'map.travel'))
      setDisabled(this.travel, running)
      const mine = this.world.heroPower
      const rec = this.world.recommendedPower(this.selected, tier)
      const verdict = VERDICT_INFO[powerVerdict(mine, rec)]
      setText(this.power, t('map.power', { mine: formatNumber(mine), rec: formatNumber(rec), verdict: verdict.label }))
      this.power.style.color = verdict.color
      this.power.title = t('map.powerTip')
    }
    this.power.hidden = !prog.unlocked

    const best = prog.highestTierCleared > 0 ? t('map.best', { tier: prog.highestTierCleared }) : t('map.notCleared')
    setText(
      this.status,
      t('map.status', { now: exp.hudLabel, best, seals: exp.seals, max: PLAYABLE_REGIONS.length }),
    )
  }
}
