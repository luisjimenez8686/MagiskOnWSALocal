import { shownGear, type Cosmetic } from '../../game/progression/Wardrobe'
import { SPECIALIST_IDS, type SpecialistId, type SpecialistState } from '../../game/SpecialistSystem'
import type { BakedSheet } from '../sprites/sheet'
import type { Kit } from './kits'
import { specialistSheet } from './sheets'

/** Último aspecto visto por especialista: si no cambia, se devuelve la hoja sin construir claves. */
interface Slot {
  gear: number
  outfit: number
  gadget: number
  palette: number
  hat: boolean
  kit: Kit | null
  sheet: BakedSheet | null
}

/**
 * Caché LRU de hojas de especialista por equipo, guardarropa y ropa de bioma. En el frame normal solo compara números
 * (0 asignaciones). Al cambiar de ropa se hornea como mucho una hoja por frame: los demás esperan con la que llevaban.
 */
export class SpecialistSheets {
  private readonly lru = new Map<string, BakedSheet>()
  private readonly slots: Record<SpecialistId, Slot>
  private baked = false

  constructor(private readonly max = 18) {
    const s = {} as Record<SpecialistId, Slot>
    for (const id of SPECIALIST_IDS) s[id] = { gear: -1, outfit: -1, gadget: -1, palette: -1, hat: false, kit: null, sheet: null }
    this.slots = s
  }

  /** Al empezar cada frame: vuelve a haber turno para hornear. */
  frame(): void {
    this.baked = false
  }

  sheetFor(id: SpecialistId, m: SpecialistState, c: Cosmetic, kit: Kit | null): BakedSheet {
    const slot = this.slots[id]
    const g = shownGear(m.gear, c)
    if (slot.sheet && slot.gear === g.gear && slot.outfit === g.outfit && slot.gadget === g.gadget && slot.palette === c.palette && slot.hat === c.hideHat && slot.kit === kit) return slot.sheet
    const key = `${id}|${g.gear}|${g.outfit}|${g.gadget}|${c.palette}|${c.hideHat ? 1 : 0}|${kit ?? ''}`
    let sheet = this.lru.get(key)
    if (sheet) this.lru.delete(key)
    else {
      if (this.baked && slot.sheet) return slot.sheet
      this.baked = true
      sheet = specialistSheet(id, { gear: g.gear, outfit: g.outfit, gadget: g.gadget, palette: c.palette, hideHat: c.hideHat }, kit)
      if (this.lru.size >= this.max) {
        const oldest = this.lru.keys().next()
        if (!oldest.done) this.lru.delete(oldest.value)
      }
    }
    this.lru.set(key, sheet)
    slot.gear = g.gear
    slot.outfit = g.outfit
    slot.gadget = g.gadget
    slot.palette = c.palette
    slot.hat = c.hideHat
    slot.kit = kit
    slot.sheet = sheet
    return sheet
  }
}
