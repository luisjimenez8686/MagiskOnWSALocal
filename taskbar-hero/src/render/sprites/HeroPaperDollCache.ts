import { CLASS_IDS, type ClassId } from '../../game/classes/ClassRegistry'
import type { Enchant, Item } from '../../game/items/ItemCatalog'
import type { SpriteKey } from '../../game/graphics/SpriteManifest'
import { armorVisualFor, weaponVisualFor, type WeaponStyle } from '../equipmentVisuals'
import { sheetFromGenerated, type SpriteLibrary, type SpriteSheet } from './AssetLoader'
import { paperDollSheet } from './HeroPaperDoll'

const HERO_KEY: Readonly<Record<ClassId, SpriteKey>> = {
  warrior: 'hero_warrior',
  archer: 'hero_archer',
  mage: 'hero_mage',
}

/** Último equipo visto por clase: si no cambia, se devuelve la hoja sin construir claves (0 asignaciones). */
interface Slot {
  weaponDef: number
  armorDef: number
  enchant: Enchant | null
  sheet: SpriteSheet | null
  weaponStyle: WeaponStyle | null
  weaponAccent: string | null
}

/**
 * Caché LRU (máx. 12) de hojas Paper-Doll horneadas por combinación de clase + arma + armadura +
 * encantamiento. Prioridad: si el héroe tiene PNG propio (`source: 'png'`), se usa el PNG tal cual.
 */
export class HeroPaperDollCache {
  private readonly lru = new Map<string, SpriteSheet>()
  private readonly slots: Record<ClassId, Slot>

  constructor(
    private lib: SpriteLibrary,
    private readonly max = 12,
  ) {
    this.slots = {} as Record<ClassId, Slot>
    for (const id of CLASS_IDS) this.slots[id] = { weaponDef: -1, armorDef: -1, enchant: null, sheet: null, weaponStyle: null, weaponAccent: null }
  }

  /** Nueva librería (PNG externos cargados): se invalida todo. */
  setLibrary(lib: SpriteLibrary): void {
    this.lib = lib
    this.lru.clear()
    for (const id of CLASS_IDS) this.slots[id].sheet = null
  }

  /** Estilo del arma visible de la clase (null = arma base), para los proyectiles. */
  weaponStyle(classId: ClassId): WeaponStyle | null {
    return this.slots[classId].weaponStyle
  }

  /** Color de acento (gema/filo) del arma visible, para teñir el núcleo de los proyectiles. */
  weaponAccent(classId: ClassId): string | null {
    return this.slots[classId].weaponAccent
  }

  sheetFor(classId: ClassId, weapon: Item | null, armor: Item | null): SpriteSheet {
    const slot = this.slots[classId]
    const wDef = weapon ? weapon.defId : 0
    const aDef = armor ? armor.defId : 0
    const enchant = weapon?.enchant ?? null
    if (slot.sheet && slot.weaponDef === wDef && slot.armorDef === aDef && slot.enchant === enchant) return slot.sheet
    slot.weaponDef = wDef
    slot.armorDef = aDef
    slot.enchant = enchant
    const wv = weaponVisualFor(weapon, classId)
    slot.weaponStyle = wv ? wv.style : null
    slot.weaponAccent = wv ? wv.palette.accent : null
    const base = this.lib[HERO_KEY[classId]]
    if (base.source === 'png') {
      slot.sheet = base
      return base
    }
    const av = armorVisualFor(armor)
    if (!wv && !av && !enchant) {
      slot.sheet = base
      return base
    }
    const key = `${classId}:${wv ? wv.id : 'base'}:${av ? av.id : 'base'}:${enchant ?? 'none'}`
    let sheet = this.lru.get(key)
    if (sheet) {
      this.lru.delete(key)
    } else {
      sheet = sheetFromGenerated(HERO_KEY[classId], paperDollSheet({ classId, weapon: wv, armor: av, enchant }))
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
