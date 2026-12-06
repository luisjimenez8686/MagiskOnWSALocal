/** Constantes de gameplay y rendimiento. Cambiar aquí, nunca con números mágicos sueltos. */
export const TARGET_FPS = 30
/** dt máximo por frame (s): evita saltos enormes tras suspender el PC. */
export const MAX_DT = 0.1

/** Alto (px) de la franja inferior donde vive el juego. La ventana mide más (panel), pero el juego no. */
export const GAME_HEIGHT = 140
/** Alto de la franja de suelo del bioma pegada a la barra de tareas. */
export const GROUND_HEIGHT = 12
/** Los pies de los personajes se hunden un poco en el suelo para que se vean apoyados. */
export const FEET_SINK = 3

export const HERO_BASE = {
  /** Hitbox ajustada al sprite (16x16 de arte x3, sin márgenes transparentes). */
  width: 28,
  height: 42,
  maxHp: 100,
  attack: 10,
  attackSpeed: 1.0,
  critChance: 0.15,
  critMultiplier: 2,
  walkSpeed: 50, // px/s
  /** Fracción del ancho de pantalla donde el héroe deja de avanzar y el mundo "se desplaza". */
  anchorRatio: 0.5,
  /** Posición inicial (fracción del ancho). */
  startRatio: 0.3,
  perLevel: { maxHp: 12, attack: 2 },
  reviveTime: 3, // s caído antes de revivir
} as const

export const XP_CURVE = { base: 20, growth: 1.25 } as const

/** Crítico máximo sin contar buffs temporales (Frenesí). */
export const CRIT_CAP = 0.75
/** Crítico máximo absoluto. */
export const CRIT_HARD_CAP = 0.95

export const COMBAT = {
  /** Duración máxima de la animación de ataque (s). */
  attackAnimMax: 0.45,
  /** La animación de ataque nunca dura más que esta fracción del cooldown. */
  attackAnimCooldownRatio: 0.85,
  /** Momento del impacto dentro de la animación de ataque (0..1). */
  impactAt: 0.55,
  damageVariance: 0.1,
  hitDuration: 0.12,
  knockback: 4, // px (solo visual)
  manualHitRatio: 0.5,
  respawnDelay: 1, // s entre la muerte de un enemigo y el siguiente
  deathDuration: 0.45,
  enemiesPerWave: 5,
  bossEvery: 5,
  /** Los enemigos lejanos se acercan más rápido para no hacer esperar en pantallas anchas. */
  approachDistance: 220,
  approachSpeed: 150,
} as const

export const HERO_BOOST = {
  duration: 3,
  cooldown: 10,
  attackSpeedMult: 1.5,
} as const

export const ENERGY = {
  perPulse: 2,
  max: 100,
  frenzyDuration: 8,
  frenzyAttackSpeedMult: 1.5,
  frenzyCritBonus: 0.25,
} as const

export const POMODORO = {
  defaultSeconds: 25 * 60,
  testSeconds: 10,
  rewardMult: 1.25,
  notificationSeconds: 4,
} as const

export const SAVE = {
  key: 'taskbar-hero.save',
  intervalSeconds: 10,
} as const

export const FLOATING_TEXT = {
  life: 1.0,
  riseSpeed: 34,
} as const

export const LIMITS = {
  particles: 60,
  ambientParticles: 15,
  floatingTexts: 24,
  inventory: 12,
} as const

/** Tablón de Contratos (3 misiones diarias). */
export const DAILY_QUESTS = {
  /** Cofre del Gremio (3/3): pesos en %, mínimo Raro. */
  chestTable: { rare: 64.8, epic: 30, legendary: 5, mythic: 0.2 },
  /** XP extra del cofre: fracción del xpToNextLevel actual. */
  chestXpRatio: 0.1,
  /** "Jornada Productiva": pulsos objetivo, o segundos de juego activo si el tracker está apagado. */
  workdayTarget: 300,
  workdayFallbackSeconds: 10 * 60,
} as const

/** Mapa del Reino: expediciones elegibles por región. */
export const EXPEDITION = {
  /** Tramos por expedición: 1–4 enemigos del bioma, 5 = Jefe de la Región. */
  stages: 5,
  enemiesPerStage: 3,
  /** Oleadas equivalentes de poder por nivel de expedición (escala de vida/daño/botín). */
  powerPerTier: 5,
  /** Crisis del Día. */
  crisisXpMult: 1.2,
  crisisDropMult: 1.15,
  /** Nivel que da el Sello de la región (y el capítulo 2). */
  sealTier: 3,
  /** Ascensión: 4 Sellos o este nivel superado en cualquier región. */
  ascendTier: 5,
  /** Duración del Estandarte de Entrada (s). */
  bannerSeconds: 3.5,
} as const
