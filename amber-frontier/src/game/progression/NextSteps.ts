import { t } from '../../i18n'
import { CARE, COMBAT, NEXT, SPECIALIST } from '../config'
import { isSpeciesId, SPECIES, SPECIES_IDS, type SpeciesId } from '../speciesCatalog'
import { asRec, isBiomeUnlocked, posInt, totalCompleted } from '../ExpeditionSystem'
import { parkLevelCost } from '../ParkSystem'
import { appearsIn, demoBiomeAllowed } from '../demo'
import { parkMaterials } from '../sanctuary/Resources'
import { SKELETON_IDS, SKELETON_PIECES, type SkeletonId } from '../sanctuary/Lab'
import { GEAR_SLOTS, SPECIALIST_IDS } from '../SpecialistSystem'
import { BIOMES, isPlayableBiome, PLAYABLE_BIOMES, type PlayableBiomeId } from '../world/biomes'
import { CONTRACT_KINDS } from '../sanctuary/ContractSystem'
import { DAILY_KINDS } from './Routine'
import { bondLevel, bondRatio, MAX_BOND } from '../park/Care'
import type { GameWorld } from '../GameWorld'

/** (Extra·5) Tipos de meta cercana, del combate al Parque. */
export const GOAL_KINDS = ['level', 'biome', 'park', 'gear', 'rescue', 'egg', 'bond', 'fence', 'contract', 'daily', 'bones'] as const
export type GoalKind = (typeof GOAL_KINDS)[number]
/** Las que piden más paciencia. */
const SLOW: ReadonlySet<GoalKind> = new Set(['biome', 'bond', 'contract', 'daily', 'bones'])

export interface Goal {
  kind: GoalKind
  /** Especie, isla, esqueleto o tipo de encargo; vacío si la meta no apunta a nada concreto. */
  arg: string
  /** Valor con el que se cumple. */
  target: number
}

export interface NextState {
  list: Goal[]
  /** Metas cumplidas en total. */
  done: number
}

/** Lectura de una meta: lo que se lleva, lo que hace falta y si sigue teniendo sentido. */
export interface GoalView {
  now: number
  need: number
  ratio: number
  done: boolean
  valid: boolean
  /** Conseguida pero falta cobrarla en su pestaña. */
  claim: boolean
}

export const newGoalView = (): GoalView => ({ now: 0, need: 1, ratio: 0, done: false, valid: false, claim: false })
export const newNextState = (): NextState => ({ list: [], done: 0 })

const isSkeleton = (v: string): v is SkeletonId => (SKELETON_IDS as readonly string[]).includes(v)
/** Isla jugable con ese nombre, o null. */
export const goalBiome = (arg: string): PlayableBiomeId | null => PLAYABLE_BIOMES.find((b) => b === arg) ?? null

/** Mejoras compradas en todo el equipo (niveles de pieza y calibraciones). */
function gearBought(w: GameWorld): number {
  let n = 0
  for (const id of SPECIALIST_IDS) {
    const m = w.team.member(id)
    for (const s of GEAR_SLOTS) n += m.gear[s] + (m.gear[s] >= SPECIALIST.maxGearTier ? m.cal[s] : 0)
  }
  return n
}

/** Lee la meta `g` en la partida (escribe en `out`). */
export function readGoal(w: GameWorld, g: Goal, out: GoalView): GoalView {
  out.valid = true
  out.done = out.claim = false
  out.now = 0
  out.need = Math.max(1, g.target)
  const s = w.expedition.state
  const ex = w.expedition
  switch (g.kind) {
    case 'level': {
      const b = goalBiome(g.arg)
      out.valid = b !== null && s.biome === b
      if (!b) break
      out.done = s.best[b] >= g.target
      out.need = COMBAT.waves * COMBAT.clearsToAdvance
      out.now = out.done ? out.need : ex.level === g.target - 1 ? Math.min(out.need, s.clears * COMBAT.waves + s.stage - 1) : 0
      break
    }
    case 'biome': {
      const b = goalBiome(g.arg)
      out.valid = b !== null
      if (!b) break
      out.done = isBiomeUnlocked(s, b, w.stars)
      out.now = totalCompleted(s)
      break
    }
    case 'park': {
      const cost = parkLevelCost(g.target - 1)
      const lv = w.park.state.level
      out.valid = cost !== null && lv >= g.target - 1
      out.done = lv >= g.target
      if (cost === null) break
      const mat = parkMaterials(g.target - 1)
      out.need = cost
      out.now = Math.min(cost, w.funds)
      out.ratio = Math.min(1, w.funds / cost, w.resources.wood / Math.max(1, mat.wood), w.resources.stone / Math.max(1, mat.stone))
      if (out.done) out.ratio = 1
      return out
    }
    case 'gear': {
      const n = gearBought(w)
      out.valid = !w.team.state.autoGear && n >= g.target - NEXT.gearStep
      out.done = n >= g.target
      out.need = NEXT.gearStep
      out.now = Math.min(out.need, n - (g.target - NEXT.gearStep))
      break
    }
    case 'rescue': {
      out.valid = isSpeciesId(g.arg)
      if (!isSpeciesId(g.arg)) break
      out.done = w.park.enclosure(g.arg) !== undefined
      // Solo mientras se la pueda encontrar en la isla donde está el equipo.
      out.valid = out.done || appearsIn(SPECIES[g.arg], s.biome)
      out.need = w.defeatsNeeded(g.arg)
      out.now = w.album.state.entries[g.arg].defeats
      break
    }
    case 'egg': {
      const id = g.arg
      out.valid = isSpeciesId(id) && w.park.enclosure(id) !== undefined
      if (!isSpeciesId(id)) break
      out.done = w.incubator.state.queue.some((e) => e.species === id)
      out.need = SPECIES[id].dnaForEgg
      out.now = w.incubator.state.dna[id]
      break
    }
    case 'bond': {
      const e = isSpeciesId(g.arg) ? w.park.enclosure(g.arg) : undefined
      out.valid = e !== undefined && g.target <= MAX_BOND
      if (!e) break
      const lv = bondLevel(e.trust)
      out.done = lv >= g.target
      out.need = CARE.levels[g.target - 1] ?? 1
      out.now = e.trust
      out.ratio = out.done ? 1 : lv === g.target - 1 ? bondRatio(e.trust) : 0
      return out
    }
    case 'fence': {
      const e = isSpeciesId(g.arg) ? w.park.enclosure(g.arg) : undefined
      out.valid = e !== undefined
      if (!e) break
      out.done = e.fence >= g.target
      out.now = e.fence
      break
    }
    case 'contract': {
      const c = w.contracts.state.list.find((x) => x.kind === g.arg && x.target === g.target)
      out.valid = c !== undefined
      if (!c) break
      out.done = c.claimed
      out.now = c.progress
      out.claim = !c.claimed && c.progress >= c.target
      break
    }
    case 'daily': {
      const c = w.routine.state.tasks.find((x) => x.kind === g.arg && x.target === g.target)
      out.valid = c !== undefined
      if (!c) break
      out.done = c.claimed
      out.now = c.progress
      out.claim = !c.claimed && c.progress >= c.target
      break
    }
    case 'bones': {
      out.valid = isSkeleton(g.arg)
      if (!isSkeleton(g.arg)) break
      out.done = w.lab.complete(g.arg)
      out.now = w.lab.pieces(g.arg)
      break
    }
  }
  out.now = Math.min(out.need, Math.max(0, out.now))
  out.ratio = out.done ? 1 : out.now / out.need
  return out
}

/**
 * (Extra·5) Próximos pasos: siempre hay tres metas cercanas a la vista, de tipos distintos. Al cumplir una se cobra un
 * pequeño premio y entra otra; cualquiera se puede cambiar.
 */
export class NextSteps {
  state: NextState = newNextState()
  private readonly view = newGoalView()
  /** Tipos cumplidos o cambiados hace poco: esperan su turno. */
  private readonly recent: GoalKind[] = []

  /** Una vez por segundo. Pone en `done` las cumplidas y devuelve si la lista cambió. */
  tick(w: GameWorld, done: Goal[]): boolean {
    done.length = 0
    const { list } = this.state
    let changed = false
    for (let i = list.length - 1; i >= 0; i--) {
      const g = list[i]
      if (!g) continue
      const v = readGoal(w, g, this.view)
      if (v.valid && !v.done) continue
      if (v.valid) {
        done.push(g)
        this.state.done++
        this.rest(g.kind)
      }
      const other = this.pick(w, i)
      if (other) list[i] = other
      else list.splice(i, 1)
      changed = true
    }
    while (list.length < NEXT.count) {
      const g = this.pick(w, -1)
      if (!g) break
      list.push(g)
      changed = true
    }
    return changed
  }

  /** Cambia la meta `i` por otra de un tipo distinto. */
  swap(w: GameWorld, i: number): boolean {
    const g = this.state.list[i]
    if (!g) return false
    this.rest(g.kind)
    const other = this.pick(w, i)
    if (!other) return false
    this.state.list[i] = other
    return true
  }

  private rest(k: GoalKind): void {
    const i = this.recent.indexOf(k)
    if (i >= 0) this.recent.splice(i, 1)
    this.recent.push(k)
    if (this.recent.length > NEXT.memory) this.recent.shift()
  }

  /** La mejor meta de un tipo que no esté ya en la lista (para el hueco `at`): la más avanzada, con preferencia por lo urgente. */
  private pick(w: GameWorld, at: number): Goal | null {
    let best: Goal | null = null
    let top = -Infinity
    let slow = 0
    this.state.list.forEach((g, i) => (slow += i !== at && SLOW.has(g.kind) ? 1 : 0))
    for (const kind of GOAL_KINDS) {
      if (this.state.list.some((g) => g.kind === kind)) continue
      const g = this.candidate(w, kind)
      if (!g) continue
      const v = readGoal(w, g, this.view)
      if (!v.valid || v.done) continue
      const waited = this.recent.indexOf(kind)
      const score = v.ratio + NEXT.weight[kind] - (waited < 0 ? 0 : ((waited + 1) / this.recent.length) * NEXT.restPenalty) - (slow >= NEXT.slowMax && SLOW.has(kind) ? NEXT.slowPenalty : 0)
      if (score > top) {
        top = score
        best = g
      }
    }
    return best
  }

  /** La meta de ese tipo que está más cerca, o null si ahora no hay ninguna. */
  private candidate(w: GameWorld, kind: GoalKind): Goal | null {
    const s = w.expedition.state
    switch (kind) {
      case 'level':
        return { kind, arg: s.biome, target: s.best[s.biome] + 1 }
      case 'biome': {
        let next: PlayableBiomeId | null = null
        for (const b of PLAYABLE_BIOMES) {
          if (b === 'geothermal_rift' || !isPlayableBiome(b) || !demoBiomeAllowed(b) || isBiomeUnlocked(s, b, w.stars)) continue
          if (!next || BIOMES[b].unlockExpeditions < BIOMES[next].unlockExpeditions) next = b
        }
        return next ? { kind, arg: next, target: BIOMES[next].unlockExpeditions } : null
      }
      case 'park':
        return parkLevelCost(w.park.state.level) === null ? null : { kind, arg: '', target: w.park.state.level + 1 }
      case 'gear':
        return { kind, arg: '', target: gearBought(w) + NEXT.gearStep }
      case 'rescue':
        return this.species(kind, (id) => (w.park.enclosure(id) || !appearsIn(SPECIES[id], s.biome) ? -1 : w.album.state.entries[id].defeats / w.defeatsNeeded(id)))
      case 'egg':
        return this.species(kind, (id) => (!w.park.enclosure(id) || w.incubator.state.queue.some((e) => e.species === id) ? -1 : Math.min(1, w.incubator.state.dna[id] / SPECIES[id].dnaForEgg)))
      case 'bond': {
        const g = this.species(kind, (id) => {
          const e = w.park.enclosure(id)
          return !e || bondLevel(e.trust) >= MAX_BOND ? -1 : bondRatio(e.trust)
        })
        const e = g && isSpeciesId(g.arg) ? w.park.enclosure(g.arg) : undefined
        if (g && e) g.target = bondLevel(e.trust) + 1
        return g
      }
      case 'fence': {
        const g = this.species(kind, (id) => {
          const e = w.park.enclosure(id)
          return !e || e.fence >= SPECIES[id].fenceReq ? -1 : SPECIES[id].fenceReq - e.fence
        })
        if (g && isSpeciesId(g.arg)) g.target = SPECIES[g.arg].fenceReq
        return g
      }
      case 'contract':
      case 'daily': {
        const list = kind === 'contract' ? w.contracts.state.list : w.routine.state.tasks
        let top = -1
        let g: Goal | null = null
        for (const c of list) {
          const r = c.progress / Math.max(1, c.target)
          if (c.claimed || r <= top) continue
          top = r
          g = { kind, arg: c.kind, target: c.target }
        }
        return g
      }
      case 'bones': {
        let next: SkeletonId | null = null
        for (const id of SKELETON_IDS) if (w.lab.pieces(id) > 0 && !w.lab.complete(id) && (!next || w.lab.pieces(id) > w.lab.pieces(next))) next = id
        return next ? { kind, arg: next, target: SKELETON_PIECES.length } : null
      }
    }
  }

  private species(kind: GoalKind, rate: (id: SpeciesId) => number): Goal | null {
    let best: SpeciesId | null = null
    let top = -1
    for (const id of SPECIES_IDS) {
      const r = rate(id)
      if (r <= top) continue
      top = r
      best = id
    }
    return best === null || top < 0 ? null : { kind, arg: best, target: 1 }
  }
}

/** Qué hay que hacer, en el idioma actual. */
export function goalText(g: Goal): string {
  const n = g.target
  switch (g.kind) {
    case 'level': {
      const b = goalBiome(g.arg)
      return t('goal.level', { n: n - 1, name: b ? BIOMES[b].name : '' })
    }
    case 'biome': {
      const b = goalBiome(g.arg)
      return t('goal.biome', { name: b ? BIOMES[b].name : '' })
    }
    case 'park':
      return t('goal.park', { n })
    case 'gear':
      return t('goal.gear', { n: NEXT.gearStep })
    case 'rescue':
    case 'egg':
    case 'fence':
      return t(`goal.${g.kind}`, { name: isSpeciesId(g.arg) ? SPECIES[g.arg].name : '' })
    case 'bond':
      return t('goal.bond', { n, name: isSpeciesId(g.arg) ? SPECIES[g.arg].name : '' })
    case 'contract': {
      const k = CONTRACT_KINDS.find((c) => c === g.arg)
      return t('goal.contract', { text: k ? t(`contract.${k}`, { n }) : '' })
    }
    case 'daily': {
      const k = DAILY_KINDS.find((c) => c === g.arg)
      return t('goal.daily', { text: k ? t(`daily.${k}`, { n }) : '' })
    }
    case 'bones':
      return t('goal.bones', { name: isSkeleton(g.arg) ? SPECIES[g.arg].name : '' })
  }
}

const isGoalKind = (v: unknown): v is GoalKind => typeof v === 'string' && (GOAL_KINDS as readonly string[]).includes(v)

/** Lee la sección opcional `next`; lo que no se entienda se descarta y se rellena solo. */
export function parseNext(v: unknown): NextState {
  const o = asRec(v)
  const base = newNextState()
  base.done = posInt(o['done'], 0, 0, 1e9)
  const list: unknown = o['list']
  if (!Array.isArray(list)) return base
  for (const x of list as readonly unknown[]) {
    const g = asRec(x)
    const kind = g['kind']
    const arg = g['arg']
    if (base.list.length >= NEXT.count || !isGoalKind(kind) || typeof arg !== 'string' || arg.length > 40 || base.list.some((y) => y.kind === kind)) continue
    base.list.push({ kind, arg, target: posInt(g['target'], 1, 1, 1e9) })
  }
  return base
}
