import { t } from '../../i18n'

export type ClassId = 'warrior' | 'archer' | 'mage'

export type AttackKind = 'melee' | 'arrow' | 'fireball'

export interface ClassConfig {
  id: ClassId
  name: string
  /** Pasiva resumida en 1 línea para la UI. */
  passive: string
  /** Distancia máxima (px) entre el borde del héroe y el del enemigo para atacar. */
  attackRange: number
  attackKind: AttackKind
  hpMult: number
  attackMult: number
  attackSpeedMult: number
  critBonus: number
  /** Guerrero: fracción del daño infligido que se recupera como HP. */
  lifesteal: number
  /** Arquero: probabilidad de flecha extra en un crítico. */
  extraArrowOnCrit: number
  /** Mago: quemadura (ticks, daño por tick como fracción del ataque, duración total). */
  burn: { ticks: number; damageRatio: number; duration: number } | null
}

export const CLASSES: Readonly<Record<ClassId, ClassConfig>> = {
  warrior: {
    id: 'warrior',
    get name() {
      return t('hero.class.warrior')
    },
    get passive() {
      return t('hero.class.warrior.passive')
    },
    attackRange: 36,
    attackKind: 'melee',
    hpMult: 1.3,
    attackMult: 1.25,
    attackSpeedMult: 1,
    critBonus: 0,
    lifesteal: 0.05,
    extraArrowOnCrit: 0,
    burn: null,
  },
  archer: {
    id: 'archer',
    get name() {
      return t('hero.class.archer')
    },
    get passive() {
      return t('hero.class.archer.passive')
    },
    attackRange: 160,
    attackKind: 'arrow',
    hpMult: 1.15,
    attackMult: 1,
    attackSpeedMult: 1.25,
    critBonus: 0.1,
    lifesteal: 0.03,
    extraArrowOnCrit: 0.3,
    burn: null,
  },
  mage: {
    id: 'mage',
    get name() {
      return t('hero.class.mage')
    },
    get passive() {
      return t('hero.class.mage.passive')
    },
    attackRange: 220,
    attackKind: 'fireball',
    hpMult: 1.05,
    attackMult: 1.6,
    attackSpeedMult: 0.85,
    critBonus: 0,
    lifesteal: 0.03,
    extraArrowOnCrit: 0,
    burn: { ticks: 3, damageRatio: 0.2, duration: 3 },
  },
}

export const CLASS_IDS: readonly ClassId[] = ['warrior', 'archer', 'mage']

export function isClassId(v: unknown): v is ClassId {
  return v === 'warrior' || v === 'archer' || v === 'mage'
}

export function getClass(id: ClassId): ClassConfig {
  return CLASSES[id]
}
