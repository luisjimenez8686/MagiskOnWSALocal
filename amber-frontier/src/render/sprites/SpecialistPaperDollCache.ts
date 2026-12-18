import { SPECIALIST_IDS, type SpecialistId, type SpecialistState } from '../../game/SpecialistSystem'
import type { BakedSheet } from './sheet'
import { shownGear, type Cosmetic } from '../../game/progression/Wardrobe'
import { specialistSheet } from './SpecialistPaperDoll'

/** Último equipo visto por especialista: si no cambia, se devuelve la hoja sin construir claves. */
interface Slot {
  gear: number
  outfit: number
  gadget: number
  palette: number
  hat: boolean
  sheet: BakedSheet | null
}

/**
 * Caché LRU (máx. 16) de hojas paper-doll por especialista + tiers de equipo. En el frame normal
 * solo compara tres números por especialista (0 asignaciones); hornea solo al mejorar el equipo.
 */
export class SpecialistPaperDollCache {
  private readonly lru = new Map<string, BakedSheet>()
  private readonly slots: Record<SpecialistId, Slot>

  constructor(private readonly max = 16) {
    const s = {} as Record<SpecialistId, Slot>
    for (const id of SPECIALIST_IDS) s[id] = { gear: -1, outfit: -1, gadget: -1, palette: -1, hat: false, sheet: null }
    this.slots = s
  }

  sheetFor(id: SpecialistId, m: SpecialistState, c: Cosmetic): BakedSheet {
    const slot = this.slots[id]
    const g = shownGear(m.gear, c)
    if (slot.sheet && slot.gear === g.gear && slot.outfit === g.outfit && slot.gadget === g.gadget && slot.palette === c.palette && slot.hat === c.hideHat) return slot.sheet
    slot.gear = g.gear
    slot.outfit = g.outfit
    slot.gadget = g.gadget
    slot.palette = c.palette
    slot.hat = c.hideHat
    const key = `${id}|${g.gear}|${g.outfit}|${g.gadget}|${c.palette}|${c.hideHat ? 1 : 0}`
    let sheet = this.lru.get(key)
    if (sheet) {
      this.lru.delete(key)
    } else {
      sheet = specialistSheet(id, { gear: g.gear, outfit: g.outfit, gadget: g.gadget, palette: c.palette, hideHat: c.hideHat })
      if (this.lru.size >= this.max) {
        const oldest = this.lru.keys().next()
        if (!oldest.done) this.lru.delete(oldest.value)
      }
    }
    this.lru.set(key, sheet)
    slot.sheet = sheet
    return sheet
  }
}
