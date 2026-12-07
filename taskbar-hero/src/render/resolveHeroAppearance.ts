import type { ClassId } from '../game/classes/ClassRegistry'
import type { Enchant, Item } from '../game/items/ItemCatalog'
import { CAPES, DYES, type CapeDef, type CosmeticLoadout, type DyeDef } from '../game/wardrobe/WardrobeSystem'
import { armorVisualFor, armorVisualForDef, weaponVisualFor, weaponVisualForDef, type ArmorVisual, type WeaponVisual } from './equipmentVisuals'

/**
 * Lo que SE VE de un héroe: equipo real o transfigurado, capa, tinte, yelmo y brillo del
 * encantamiento. Solo presentación: el combate nunca lee esto (siempre usa el arma real).
 */
export interface ResolvedHeroVisual {
  weapon: WeaponVisual | null
  armor: ArmorVisual | null
  cape: CapeDef | null
  dye: DyeDef | null
  hideHelm: boolean
  /** Brillo del encantamiento del arma REAL (null si no hay o si se oculta). */
  enchant: Enchant | null
  /** Clave estable para la caché de hojas horneadas. */
  key: string
}

export function resolveHeroAppearance(
  classId: ClassId,
  weapon: Item | null,
  armor: Item | null,
  loadout: CosmeticLoadout | null,
): ResolvedHeroVisual {
  const wv = loadout?.weaponTransmogDefId != null ? weaponVisualForDef(loadout.weaponTransmogDefId, classId) : weaponVisualFor(weapon, classId)
  const av = loadout?.armorTransmogDefId != null ? armorVisualForDef(loadout.armorTransmogDefId) : armorVisualFor(armor)
  const cape = loadout?.capeId ? CAPES[loadout.capeId] : null
  const dye = loadout?.dyeId ? DYES[loadout.dyeId] : null
  const hideHelm = loadout?.hideHelm === true
  const enchant = loadout?.hideEnchantGlow ? null : (weapon?.enchant ?? null)
  const key = `${classId}:${wv ? wv.id : 'base'}:${av ? av.id : 'base'}:${cape ? cape.id : 'none'}:${dye ? dye.id : 'orig'}:${hideHelm ? 'nh' : 'h'}:${enchant ?? 'none'}`
  return { weapon: wv, armor: av, cape, dye, hideHelm, enchant, key }
}

/** ¿Se ve exactamente como el héroe base? (entonces vale la hoja base sin hornear nada) */
export function isBaseLook(v: ResolvedHeroVisual): boolean {
  return !v.weapon && !v.armor && !v.cape && !v.dye && !v.hideHelm && !v.enchant
}
