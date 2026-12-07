import { formatNumber } from '../game/format'
import type { GameWorld } from '../game/GameWorld'
import { EXPEDITION } from '../game/config'
import { getPerk, PERKS, perkCost, type PerkId } from '../game/progression/AscensionSystem'
import { PLAYABLE_REGIONS } from '../game/world/RegionRegistry'
import { isMaxed, upgradeCost, UPGRADES, type UpgradeId } from '../game/UpgradeSystem'
import { h, setDisabled, setText } from './dom'
import { TalentSection } from './TalentSection'
import { HeroPathSection } from './HeroPathSection'
import { GrimoireSection } from './GrimoireSection'
import { toggleClass } from './dom'
import type { Tab, UiCallbacks } from './types'

interface PerkRow {
  id: PerkId
  level: HTMLElement
  effect: HTMLElement
  button: HTMLButtonElement
}

interface Row {
  id: UpgradeId
  level: HTMLElement
  effect: HTMLElement
  button: HTMLButtonElement
}

export class UpgradesTab implements Tab {
  readonly id = 'upgrades'
  readonly labelKey = 'ui.tab.upgrades' as const
  readonly el: HTMLElement
  private readonly rows: Row[] = []
  private readonly summary = h('div', { class: 'summary' })
  private readonly perkRows: PerkRow[] = []
  private readonly ascInfo = h('div', { class: 'muted small' })
  private readonly ascendBtn: HTMLButtonElement
  private confirmUntil = 0
  private readonly talents: TalentSection
  private readonly path: HeroPathSection
  private readonly grimoire: GrimoireSection
  private view: 'upgrades' | 'grimoire' = 'upgrades'
  private readonly mainView: HTMLElement
  private readonly viewButtons = new Map<'upgrades' | 'grimoire', HTMLButtonElement>()

  constructor(world: GameWorld, cb: UiCallbacks) {
    const list = h('div', { class: 'list' })
    for (const def of UPGRADES) {
      const level = h('span', { class: 'muted' })
      const effect = h('div', { class: 'muted small' })
      const button = h('button', {
        class: 'buy',
        onclick: () => {
          if (world.buyUpgrade(def.id).ok) cb.playClick()
          this.refresh(world)
        },
      })
      list.append(
        h('div', { class: 'row' }, h('div', { class: 'grow' }, h('div', {}, h('b', {}, def.name), ' ', level), effect), button),
      )
      this.rows.push({ id: def.id, level, effect, button })
    }
    this.talents = new TalentSection(world, cb)
    this.path = new HeroPathSection(world)
    // --- Ascensión ---
    const perkList = h('div', { class: 'list' })
    for (const def of PERKS) {
      const level = h('span', { class: 'muted' })
      const effect = h('div', { class: 'muted small' })
      const button = h('button', {
        class: 'buy soul',
        onclick: () => {
          if (world.buyPerk(def.id)) cb.playClick()
          this.refresh(world)
        },
      })
      perkList.append(h('div', { class: 'row' }, h('div', { class: 'grow' }, h('div', {}, h('b', {}, def.name), ' ', level), effect), button))
      this.perkRows.push({ id: def.id, level, effect, button })
    }
    this.ascendBtn = h('button', {
      class: 'ascend',
      title: `Disponible con los 4 Sellos o al superar una Expedición Nv.${EXPEDITION.ascendTier}. Conserva regiones, Sellos, Bastión, Piedra de Reino, Legendarias, mascotas, logros y bestiario.`,
      onclick: () => {
        const now = performance.now()
        if (now < this.confirmUntil) {
          this.confirmUntil = 0
          if (world.ascend() > 0) cb.playClick()
        } else {
          this.confirmUntil = now + 3000
        }
        this.refresh(world)
      },
    })
    this.grimoire = new GrimoireSection(world, cb)
    const viewRow = h('div', { class: 'seg' })
    for (const [id, label] of [['upgrades', 'Mejoras'], ['grimoire', 'Grimorio']] as const) {
      const btn = h('button', {
        onclick: () => {
          this.view = id
          cb.playClick()
          this.refresh(world)
        },
      }, label)
      this.viewButtons.set(id, btn)
      viewRow.append(btn)
    }
    this.mainView = h(
      'div',
      {},
      list,
      this.path.el,
      this.talents.el,
      h('div', { class: 'section' }, 'Ascensión'),
      this.ascInfo,
      h('div', { class: 'muted small keep-note' }, '🏰 Tu Bastión y tu Piedra de Reino se conservan al Ascender.'),
      this.ascendBtn,
      perkList,
    )
    this.el = h('div', { class: 'tab' }, this.summary, viewRow, this.mainView, this.grimoire.el)
  }

  refresh(world: GameWorld): void {
    const s = world.stats
    setText(
      this.summary,
      `⚔️ Poder ${formatNumber(world.heroPower)} · ATQ ${s.attack} · HP ${s.maxHp} · ${s.attackSpeed.toFixed(2)}/s · Crít ${Math.round(s.critChance * 100)}%`,
    )
    for (const [id, btn] of this.viewButtons) toggleClass(btn, 'active', this.view === id)
    this.mainView.hidden = this.view !== 'upgrades'
    this.grimoire.el.hidden = this.view !== 'grimoire'
    if (this.view === 'grimoire') {
      this.grimoire.refresh()
      return
    }
    this.path.refresh()
    this.talents.refresh()
    const gold = world.progress.gold
    for (const row of this.rows) {
      const level = world.progress.upgrades[row.id]
      const def = UPGRADES.find((u) => u.id === row.id)
      if (!def) continue
      setText(row.level, `Nv. ${level}`)
      setText(row.effect, `${def.stat} · ${def.describe(level)}`)
      if (isMaxed(row.id, level)) {
        setText(row.button, 'MÁX')
        setDisabled(row.button, true)
      } else {
        const cost = upgradeCost(row.id, level)
        setText(row.button, `${formatNumber(cost)} oro`)
        setDisabled(row.button, gold < cost)
      }
    }

    const asc = world.progress.ascension
    setText(this.ascInfo, `Fragmentos de Alma: ${asc.souls} · Ascensiones: ${asc.ascensions} · Sellos: ${world.expedition.seals}/${PLAYABLE_REGIONS.length}`)
    const confirming = performance.now() < this.confirmUntil
    if (world.canAscend) {
      setText(this.ascendBtn, confirming ? '¿Seguro? Clic otra vez' : `Ascender (+${world.soulsOnAscend} Fragmentos)`)
      setDisabled(this.ascendBtn, false)
    } else {
      setText(this.ascendBtn, `Ascender (4 Sellos o Expedición Nv.${EXPEDITION.ascendTier})`)
      setDisabled(this.ascendBtn, true)
    }
    for (const row of this.perkRows) {
      const def = getPerk(row.id)
      const level = asc.perks[row.id]
      setText(row.level, def.maxLevel > 1 ? `Nv. ${level}/${def.maxLevel}` : level > 0 ? 'Activo' : '')
      setText(row.effect, def.describe(Math.max(level, def.maxLevel === 1 ? 1 : level)))
      if (level >= def.maxLevel) {
        setText(row.button, 'MÁX')
        setDisabled(row.button, true)
      } else {
        const cost = perkCost(row.id, level)
        setText(row.button, `${cost} alma${cost === 1 ? '' : 's'}`)
        setDisabled(row.button, asc.souls < cost)
      }
    }
  }
}
