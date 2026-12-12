import { CLASS_IDS, type ClassId } from '../../game/classes/ClassRegistry'
import type { Enchant, Item } from '../../game/items/ItemCatalog'
import type { SpriteKey } from '../../game/graphics/SpriteManifest'
import type { CosmeticLoadout } from '../../game/wardrobe/WardrobeSystem'
import { weaponVisualFor, type WeaponStyle } from '../equipmentVisuals'
import { isBaseLook, resolveHeroAppearance } from '../resolveHeroAppearance'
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
  /** Aspecto del Guardarropa con el que se horneó (copia de los campos). */
  wt: number | null
  at: number | null
  cape: string | null
  dye: string | null
  hideHelm: boolean
  hideGlow: boolean
  sheet: SpriteSheet | null
  weaponStyle: WeaponStyle | null
  weaponAccent: string | null
}

/**
 * Caché LRU (máx. 16) de hojas Paper-Doll horneadas por combinación de clase + arma + armadura +
 * capa + tinte + yelmo + encantamiento (aspecto del Guardarropa incluido). Prioridad: si el héroe tiene PNG propio (`source: 'png'`), se usa el PNG tal cual.
 */
export class HeroPaperDollCache {
  private readonly lru = new Map<string, SpriteSheet>()
  private readonly slots: Record<ClassId, Slot>

  constructor(
    private lib: SpriteLibrary,
    private readonly max = 16,
  ) {
    this.slots = {} as Record<ClassId, Slot>
    for (const id of CLASS_IDS) {
      this.slots[id] = {
        weaponDef: -1, armorDef: -1, enchant: null, wt: null, at: null, cape: null, dye: null, hideHelm: false, hideGlow: false,
        sheet: null, weaponStyle: null, weaponAccent: null,
      }
    }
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

  sheetFor(classId: ClassId, weapon: Item | null, armor: Item | null, loadout: CosmeticLoadout | null = null): SpriteSheet {
    const slot = this.slots[classId]
    const wDef = weapon ? weapon.defId : 0
    const aDef = armor ? armor.defId : 0
    const enchant = weapon?.enchant ?? null
    const l = loadout
    const wt = l ? l.weaponTransmogDefId : null
    const at = l ? l.armorTransmogDefId : null
    const cape = l ? l.capeId : null
    const dye = l ? l.dyeId : null
    const hideHelm = l ? l.hideHelm : false
    const hideGlow = l ? l.hideEnchantGlow : false
    if (
      slot.sheet && slot.weaponDef === wDef && slot.armorDef === aDef && slot.enchant === enchant &&
      slot.wt === wt && slot.at === at && slot.cape === cape && slot.dye === dye && slot.hideHelm === hideHelm && slot.hideGlow === hideGlow
    ) {
      return slot.sheet
    }
    slot.weaponDef = wDef
    slot.armorDef = aDef
    slot.enchant = enchant
    slot.wt = wt
    slot.at = at
    slot.cape = cape
    slot.dye = dye
    slot.hideHelm = hideHelm
    slot.hideGlow = hideGlow
    // Proyectiles: siempre el arma REAL (el combate no se transfigura).
    const real = weaponVisualFor(weapon, classId)
    slot.weaponStyle = real ? real.style : null
    slot.weaponAccent = real ? real.palette.accent : null
    const base = this.lib[HERO_KEY[classId]]
    if (base.source === 'png') {
      slot.sheet = base
      return base
    }
    const v = resolveHeroAppearance(classId, weapon, armor, loadout)
    if (isBaseLook(v)) {
      slot.sheet = base
      return base
    }
    let sheet = this.lru.get(v.key)
    if (sheet) {
      this.lru.delete(v.key)
    } else {
      sheet = sheetFromGenerated(
        HERO_KEY[classId],
        paperDollSheet({ classId, weapon: v.weapon, armor: v.armor, enchant: v.enchant, cape: v.cape, dye: v.dye, hideHelm: v.hideHelm }),
      )
      if (this.lru.size >= this.max) {
        const oldest = this.lru.keys().next()
        if (!oldest.done) this.lru.delete(oldest.value)
      }
    }
    this.lru.set(v.key, sheet)
    slot.sheet = sheet
    return sheet
  }
}
