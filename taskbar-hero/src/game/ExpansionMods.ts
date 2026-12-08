/**
 * Modificadores agregados de la expansión AM (runas, reliquias, elixires, Inspiración del Escriba,
 * decisión de la Crónica, Códice...). Todo son fracciones aditivas (+0.1 = +10 %), salvo
 * `forgeCostPct` (negativo = descuento). GameWorld los aplica en los pipelines que ya existían.
 */
export interface ExpansionMods {
  atkPct: number
  aspdPct: number
  hpPct: number
  /** Defensa extra (respeta el tope del 60 %). */
  defensePct: number
  /** Daño contra Élites y Jefes. */
  eliteBossDmgPct: number
  /** Daño solo contra el Jefe de la Región / jefes. */
  bossDmgPct: number
  xpPct: number
  goldPct: number
  /** Probabilidad de materias primas. */
  materialPct: number
  /** Probabilidad de botín. */
  dropPct: number
  /** Suerte de rareza. */
  rarityPct: number
  energyPct: number
  /** Escudo (% de la vida máx.) al entrar en cada tramo. */
  stageShieldPct: number
  ultDmgPct: number
  /** Daño del ejército y de los compañeros. */
  armyDmgPct: number
  /** Stats de todo el equipo. */
  equipStatPct: number
  forgeCostPct: number
}

export const NO_EXP_MODS: Readonly<ExpansionMods> = {
  atkPct: 0,
  aspdPct: 0,
  hpPct: 0,
  defensePct: 0,
  eliteBossDmgPct: 0,
  bossDmgPct: 0,
  xpPct: 0,
  goldPct: 0,
  materialPct: 0,
  dropPct: 0,
  rarityPct: 0,
  energyPct: 0,
  stageShieldPct: 0,
  ultDmgPct: 0,
  armyDmgPct: 0,
  equipStatPct: 0,
  forgeCostPct: 0,
}

export type PartialMods = Partial<ExpansionMods>

/** Suma en el sitio `add` sobre `into` (sin asignar objetos nuevos). */
export function addMods(into: ExpansionMods, add: PartialMods): void {
  for (const k of Object.keys(add) as (keyof ExpansionMods)[]) {
    const v = add[k]
    if (v !== undefined) into[k] += v
  }
}

export function newMods(): ExpansionMods {
  return { ...NO_EXP_MODS }
}
