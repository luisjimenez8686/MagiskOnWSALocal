import type { PlayableBiomeId } from './biomes'

/** Minerales de las minas, del más corriente al más raro. `tier`: 0 común, 1 raro, 2 precioso. */
export const MINERAL_IDS = [
  'quartz', 'pyrite', 'selenite', 'malachite',
  'amethyst', 'citrine', 'azurite', 'fluorite', 'obsidian', 'rhodochrosite', 'pearl',
  'silver', 'gold', 'opal', 'emerald',
] as const
export type MineralId = (typeof MINERAL_IDS)[number]
export type MineralTier = 0 | 1 | 2

export const MINERAL_TIER: Readonly<Record<MineralId, MineralTier>> = {
  quartz: 0, pyrite: 0, selenite: 0, malachite: 0,
  amethyst: 1, citrine: 1, azurite: 1, fluorite: 1, obsidian: 1, rhodochrosite: 1, pearl: 1,
  silver: 2, gold: 2, opal: 2, emerald: 2,
}

/** Color de cada uno (textos, brillo y mapa). */
export const MINERAL_COLOR: Readonly<Record<MineralId, string>> = {
  quartz: '#e8f0fa', pyrite: '#e6c860', selenite: '#f6e6cc', malachite: '#3fc488',
  amethyst: '#b07af0', citrine: '#ffc24a', azurite: '#4a86f0', fluorite: '#6ee0c8', obsidian: '#8a7cb8', rhodochrosite: '#f58aa4', pearl: '#ffe6f0',
  silver: '#dfe8f2', gold: '#ffd23c', opal: '#a8f0f0', emerald: '#2fe07a',
}

/** Los cinco que da cada isla: dos comunes, dos raros y uno precioso. */
export const BIOME_MINERALS: Readonly<Record<PlayableBiomeId, readonly [MineralId, MineralId, MineralId, MineralId, MineralId]>> = {
  fern_valley: ['quartz', 'malachite', 'citrine', 'azurite', 'emerald'],
  amber_canyon: ['pyrite', 'quartz', 'citrine', 'rhodochrosite', 'gold'],
  tar_marsh: ['pyrite', 'malachite', 'obsidian', 'fluorite', 'silver'],
  frost_plateau: ['quartz', 'selenite', 'azurite', 'amethyst', 'silver'],
  coral_lagoon: ['quartz', 'selenite', 'pearl', 'fluorite', 'opal'],
  ash_peaks: ['pyrite', 'quartz', 'obsidian', 'amethyst', 'gold'],
  geothermal_rift: ['pyrite', 'quartz', 'obsidian', 'citrine', 'opal'],
  ochre_dunes: ['selenite', 'malachite', 'citrine', 'azurite', 'opal'],
  primordial_canopy: ['malachite', 'quartz', 'amethyst', 'fluorite', 'emerald'],
  magnolia_vale: ['quartz', 'selenite', 'rhodochrosite', 'amethyst', 'silver'],
  permian_basin: ['pyrite', 'malachite', 'azurite', 'rhodochrosite', 'gold'],
  mirror_salt: ['selenite', 'quartz', 'amethyst', 'fluorite', 'opal'],
  golden_grove: ['quartz', 'pyrite', 'citrine', 'rhodochrosite', 'gold'],
  twilight_deep: ['pyrite', 'selenite', 'pearl', 'azurite', 'opal'],
}
