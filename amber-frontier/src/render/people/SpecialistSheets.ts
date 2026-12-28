import { HURT } from '../../game/config'
import type { GameWorld } from '../../game/GameWorld'
import { shownGear, type Cosmetic } from '../../game/progression/Wardrobe'
import { SPECIALIST_IDS, type SpecialistId, type SpecialistState } from '../../game/SpecialistSystem'
import type { Kit } from './kits'
import type { Move } from './moves'
import { drivingFigure, moveStrip, seatedFigure, type MoveStrip } from './sheets'

type Strips = Partial<Record<Move, MoveStrip>>

/** Último aspecto visto por especialista: si no cambia, se devuelve la tira sin construir claves. */
interface Slot {
  gear: number
  outfit: number
  gadget: number
  palette: number
  hat: boolean
  hurt: boolean
  kit: Kit | null
  strips: Strips | null
  last: MoveStrip | null
}

/**
 * Animaciones de los especialistas por equipo, guardarropa y ropa de bioma. Cada una se hornea la primera vez que se
 * usa, como mucho una por frame: mientras le toca, sigue la que llevaba (nunca con la ropa de otro sitio: nadie bucea en
 * bata). En el frame normal solo compara números
 * (0 asignaciones). Se conservan los `max` aspectos vistos más recientemente.
 */
export class SpecialistSheets {
  private readonly looks = new Map<string, Strips>()
  private readonly slots: Record<SpecialistId, Slot>
  private baked = false
  /** Las dos últimas ropas que ya tienen todos preparadas (`dress`). */
  private readonly packed = new Set<Kit | null>()

  constructor(private readonly max = 12) {
    const s = {} as Record<SpecialistId, Slot>
    for (const id of SPECIALIST_IDS) s[id] = { gear: -1, outfit: -1, gadget: -1, palette: -1, hat: false, hurt: false, kit: null, strips: null, last: null }
    this.slots = s
  }

  /** s que le faltan a cada uno para curarse: los heridos llevan vendas. */
  hurt: Readonly<Record<SpecialistId, number>> | null = null

  /** Al empezar cada frame: vuelve a haber turno para hornear. */
  frame(): void {
    this.baked = false
  }

  /** Sentado en el vehículo mientras da la vuelta (`turn`: 1 de cara, −1 de espaldas), con lo que lleva puesto. Quien la pide la guarda. */
  seated(id: SpecialistId, m: SpecialistState, c: Cosmetic, kit: Kit | null, turn: number): HTMLCanvasElement {
    const g = shownGear(m, c)
    return seatedFigure(id, { gear: g.gear, outfit: g.outfit, gadget: g.gadget, palette: c.palette, hideHat: c.hideHat, hurt: this.isHurt(id) }, kit, turn)
  }

  /** (L5·69) Al volante o a los mandos mientras el vehículo da la vuelta. */
  driving(id: SpecialistId, m: SpecialistState, c: Cosmetic, kit: Kit | null, move: 'drive' | 'pilot', turn: number): HTMLCanvasElement {
    const g = shownGear(m, c)
    return drivingFigure(id, { gear: g.gear, outfit: g.outfit, gadget: g.gadget, palette: c.palette, hideHat: c.hideHat, hurt: this.isHurt(id) }, kit, move, turn)
  }

  private isHurt(id: SpecialistId): boolean {
    return this.hurt !== null && this.hurt[id] > 0 && this.hurt[id] < HURT.heal - HURT.dress
  }

  /** Tira de `move`, o la última dibujada si aún no le ha tocado hornearse (mirar siempre `move` del resultado). */
  strip(id: SpecialistId, m: SpecialistState, c: Cosmetic, kit: Kit | null, move: Move): MoveStrip {
    const slot = this.slots[id]
    const g = shownGear(m, c)
    const hurt = this.isHurt(id)
    if (!slot.strips || slot.gear !== g.gear || slot.outfit !== g.outfit || slot.gadget !== g.gadget || slot.palette !== c.palette || slot.hat !== c.hideHat || slot.hurt !== hurt || slot.kit !== kit) {
      const strips = this.look(id, g, c, kit, hurt)
      // En otro sitio se viste otra ropa: la tira que llevaba ya no vale ni un frame.
      if (slot.kit !== kit) slot.last = strips.idle ?? null
      slot.gear = g.gear
      slot.outfit = g.outfit
      slot.gadget = g.gadget
      slot.palette = c.palette
      slot.hat = c.hideHat
      slot.hurt = hurt
      slot.kit = kit
      slot.strips = strips
    }
    const ready = slot.strips[move]
    if (ready) return (slot.last = ready)
    if (this.baked && slot.last) return slot.last
    return (slot.last = this.bake(slot.strips, id, g, c, kit, hurt, move))
  }

  /** Prepara la ropa de `kit` antes de que haga falta, una lámina por frame: cierto cuando la tienen todos. */
  dress(w: Pick<GameWorld, 'team' | 'wardrobe'>, kit: Kit | null): boolean {
    if (this.packed.has(kit)) return true
    for (const id of SPECIALIST_IDS) {
      const c = w.wardrobe[id]
      const g = shownGear(w.team.member(id), c)
      const hurt = this.isHurt(id)
      const strips = this.look(id, g, c, kit, hurt)
      if (strips.idle) continue
      if (this.baked) return false
      this.bake(strips, id, g, c, kit, hurt, 'idle')
    }
    if (this.packed.size > 1) for (const old of this.packed) {
      this.packed.delete(old)
      break
    }
    this.packed.add(kit)
    return true
  }

  /** Las tiras de un aspecto; el más antiguo deja sitio al nuevo. */
  private look(id: SpecialistId, g: SpecialistState['gear'], c: Cosmetic, kit: Kit | null, hurt: boolean): Strips {
    const key = `${id}|${g.gear}|${g.outfit}|${g.gadget}|${c.palette}|${c.hideHat ? 1 : 0}|${kit ?? ''}${hurt ? '|+' : ''}`
    const strips = this.looks.get(key) ?? {}
    this.looks.delete(key)
    if (this.looks.size >= this.max) {
      const oldest = this.looks.keys().next()
      if (!oldest.done) this.looks.delete(oldest.value)
    }
    this.looks.set(key, strips)
    return strips
  }

  private bake(strips: Strips, id: SpecialistId, g: SpecialistState['gear'], c: Cosmetic, kit: Kit | null, hurt: boolean, move: Move): MoveStrip {
    this.baked = true
    return (strips[move] = moveStrip(id, { gear: g.gear, outfit: g.outfit, gadget: g.gadget, palette: c.palette, hideHat: c.hideHat, hurt }, kit, move))
  }
}
