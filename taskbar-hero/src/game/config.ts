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
  /** Hitbox ajustada al sprite (16x16 de arte x4, sin márgenes transparentes). */
  width: 37,
  height: 56,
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
  /** +15% de impacto por nivel respecto a la curva rápida anterior (12 HP / 2 ATQ). */
  perLevel: { maxHp: 13.8, attack: 2.3 },
  reviveTime: 3, // s caído antes de revivir
} as const

/**
 * Curva de experiencia lenta a largo plazo: xp = floor(a * nivel^exp + lin * nivel).
 * Nv.1→2: 200 · Nv.5→6: ~5.660 · Nv.10→11: ~27.700 · Nv.20→21: ~138.000.
 */
export const XP_CURVE = { a: 120, exp: 2.35, lin: 80 } as const
/** XP de los enemigos: base * (1 + (oleada - 1) * perWave). */
export const ENEMY_XP_PER_WAVE = 0.12
/** Cofre de Hito cada N niveles (mín. Raro; Épico en múltiplos de 10). */
export const LEVEL_MILESTONE_EVERY = 5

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

/** Energía de la Definitiva: los valores de carga viven en abilities/UltimateSystem (ULTIMATE). */
export const ENERGY = {
  max: 100,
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
  inventory: 36,
  /** Tope global de defensa del equipo (las Runas de Escarcha nunca lo superan). */
  defenseCap: 0.6,
} as const

/**
 * Game Feel: hitstop (congela SOLO el combate unos frames), sacudida por tipo de golpe, tajos,
 * telegrafiado de jefes con parada y botín físico. Nunca detiene Pomodoro, actividad ni el tick oculto.
 */
export const GAME_FEEL = {
  /** Frames de hitstop y px de sacudida por nivel de impacto. */
  impact: {
    crit: { frames: 1, shake: 1.5 },
    elite: { frames: 2, shake: 2.5 },
    boss: { frames: 3, shake: 3.5 },
  },
  /** Enfriamiento entre impactos con hitstop (s). */
  impactCooldown: 0.35,
  /** Duración de la sacudida de impacto (s). */
  shakeDuration: 0.12,
  /** Tajos/estelas simultáneos (pool fijo). */
  maxSlashes: 12,
  slashMin: 0.16,
  slashMax: 0.24,
  /** Telegrafiado de jefe: cada N golpes avisa durante `telegraph` s. */
  bossTelegraphEvery: 3,
  telegraph: 0.85,
  /** Ventana de parada (últimos s del aviso) y ventana perfecta (crítico garantizado). */
  parryWindow: 0.5,
  perfectWindow: 0.22,
  /** El golpe parado hace este % del daño (−70%). */
  parryDamageMult: 0.3,
  /** Contraataque: % del ataque del héroe. */
  counterRatio: 1.5,
  parryEnergy: 15,
  /** Botín físico (Épico+): objetos en el suelo a la vez, recogida automática y paseo de la mascota. */
  maxDrops: 8,
  dropAutoCollect: 4.5,
  petFetchTime: 1.2,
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
  /** Tramos por expedición: 4 oleadas de enemigos del bioma, 5 = Jefe de la Región. */
  stages: 5,
  /** Enemigos de la oleada en Nv.1 (el último es una Élite); +1 cada `waveGrowthEvery` niveles. */
  enemiesPerStage: 3,
  waveGrowthEvery: 2,
  maxWaveSize: 6,
  /** Enemigos de la oleada esperando en fila detrás del que pelea. */
  visibleQueue: 2,
  /** Pausa entre oleadas (s) y vida que recupera el héroe al superar una. */
  wavePause: 2.5,
  waveHealRatio: 0.35,
  /** Con Auto-Avanzar: oleadas perdidas seguidas antes de volver al último nivel superado. */
  retreatAfterLosses: 3,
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

/** Rachas diarias (núcleo del paquete H). */
export const STREAK = {
  /** Objetivo diario: minutos activos de juego O enemigos derrotados. */
  activeSecondsGoal: 5 * 60,
  killsGoal: 15,
  /** Escudo gratis cada N días consecutivos. */
  shieldEvery: 7,
  baseMaxShields: 2,
  /** Con la Plaza y Fogata a Nivel 3. */
  courtyardMaxShields: 3,
  shieldCost: 500,
  /** Bono pasivo de constancia por día de racha (XP y Oro) y su tope. */
  bonusPerDay: 0.05,
  bonusCap: 0.35,
  /** Oro de los Cofres de Racha (se escala con el nivel de poder). */
  chestGoldBase: 150,
  chestGoldPerWave: 40,
} as const

/** Bastión: Piedra de Reino, Bien Descansado y escena. */
export const BASTION = {
  stone: {
    expedition: 3,
    /** +1 extra cada N niveles de expedición. */
    expeditionTierStep: 3,
    dailyQuest: 2,
    dailyChest: 5,
    streakDay: 4,
    pomodoro: 3,
    /** Bienvenida al migrar una partida existente. */
    welcome: 5,
  },
  /** Bien Descansado: segundos de buff por segundo en el Bastión. */
  restedPerSecond: 3,
  /** Mínimo de segundos en el Bastión para anunciar el buff. */
  restedMinSeconds: 10,
  restedXpMult: 1.2,
  restedGoldMult: 1.1,
  /** Fundido entre escenas (s). */
  fadeSeconds: 0.4,
  /** Visita automática del lunes tras el Refugio de Fin de Semana (s). */
  weekendVisitSeconds: 8,
} as const

/** Guardia Dominical: paga doble en domingo (oro, XP y Piedra; nunca rarezas ni offline). */
export const SUNDAY = {
  mult: 2,
  /** Tolerancia de retroceso del reloj antes de suspender el bono (ms). */
  clockToleranceMs: 2 * 60 * 1000,
} as const
