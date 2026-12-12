/**
 * Constantes de Amber Frontier. Todo número de gameplay vive aquí (nunca números mágicos repartidos).
 * Las reglas técnicas son las heredadas de Taskbar Hero (ver docs/DOCUMENTO_MAESTRO.md §2).
 */

/** Bucle limitado a 30 FPS. No subirlo. */
export const TARGET_FPS = 30
/** Paso máximo de simulación (s): evita saltos tras un parón. */
export const MAX_DT = 0.1
/** Con la ventana oculta (Ctrl+Shift+H) la simulación avanza a 1 Hz sin dibujar. */
export const HIDDEN_TICK_MS = 1000

/** Franja jugable: 140 px pegados a la barra de tareas. Encima, 280 px transparentes para el panel. */
export const GAME_HEIGHT = 140
export const PANEL_AREA_HEIGHT = 280
export const WINDOW_HEIGHT = GAME_HEIGHT + PANEL_AREA_HEIGHT
/** Desvanecido a alfa 0 en los 24 px superiores del escenario. */
export const SKY_FADE = 24
/** Altura del suelo (línea donde pisan especialistas y dinosaurios), medida desde arriba de la franja. */
export const GROUND_Y = 124
/** Escala entera de los personajes (32x32 → 64 px en pantalla). */
export const CHAR_SCALE = 2

export const LIMITS = {
  particles: 60,
  ambientParticles: 15,
  floatingTexts: 24,
} as const

export const SAVE = {
  /** Clave de localStorage (navegador) y respaldo de emergencia en Electron. */
  key: 'amber-frontier.save',
  version: 1,
  intervalSeconds: 10,
} as const

export const ENERGY = {
  max: 100,
  /** Por pulso genérico de actividad (teclado/ratón; nunca qué tecla). */
  perPulse: 1.2,
  /** Por segundo de juego, aunque no haya actividad. */
  perSecond: 0.35,
  /** Segundos que cuenta un pulso como "actividad reciente" para la incubadora. */
  activityWindow: 6,
} as const

export const SPECIALIST = {
  /** XP para pasar del nivel n al n+1: base * n^curve. */
  xpBase: 40,
  xpCurve: 1.45,
  maxLevel: 50,
  /** Bono del líder sobre su propia contribución. */
  leaderBonus: 0.25,
  /** Cada nivel de especialista suma este % a su contribución. */
  perLevel: 0.04,
  /** Ranuras de equipo de campo: tier 0..maxTier. */
  maxGearTier: 5,
  gearCostBase: 60,
  gearCostGrowth: 2.6,
  /** Cada tier de equipo suma este % a la contribución del especialista. */
  gearPerTier: 0.08,
  /** Duración (s) de las habilidades con efecto temporal. */
  burstSeconds: 15,
  scanSeconds: 20,
  /** Clic en el líder: impulso manual (cooldown en s). */
  impulseCooldown: 0.5,
} as const

export const EXPEDITION = {
  /** Velocidad de avance del equipo (px/s de scroll). */
  walkSpeed: 24,
  /** Tramos por expedición. */
  stages: 5,
  /** Eventos (huellas, nidos, fósiles, encuentros) por tramo. */
  eventsPerStage: 3,
  /** Distancia entre eventos (px). */
  eventGapMin: 120,
  eventGapMax: 200,
  /** Duración base (s) de rastrear una huella / revisar un nido / extraer un fósil. */
  trackSeconds: 3.5,
  nestSeconds: 4.5,
  fossilSeconds: 5,
  /** Barra de Calma/Vínculo de los encuentros. */
  calmMax: 100,
  /** Calma por segundo base (cebo del Explorador) antes de multiplicadores. */
  calmPerSecond: 6,
  /** Estrés: sube con el tiempo y baja con el Veterinario; a 100 el dinosaurio se aleja (sin daño). */
  stressPerSecond: 4.5,
  vetStressRelief: 5,
  /** Con estrés alto la calma sube más despacio (por encima de este umbral se aplica la penalización). */
  stressSlowdownFrom: 60,
  /** Cada nivel de expedición: resistencia +12 % de los dinosaurios. */
  levelResistance: 0.12,
  /** Fotos durante un encuentro: una cada N s. */
  photoEvery: 3,
  photoFundsBase: 6,
  /** Clic manual: calma o progreso extra. */
  impulseCalm: 7,
  impulseProgress: 0.18,
  /** Fondos y XP al completar una expedición (escalan con el nivel). */
  completeFunds: 120,
  completeXp: 60,
  /** Probabilidad de que un nido traiga un Huevo de Ámbar entero. */
  nestEggChance: 0.12,
  /** Probabilidad de que un fósil traiga un Huevo de Ámbar. */
  fossilEggChance: 0.08,
  /** XP al equipo por tarea terminada y por rescate. */
  eventXp: 8,
  rescueXp: 25,
  /** Rescate de una especie que ya está en el parque: ADN (fracción de un huevo) + fondos. */
  duplicateDnaFraction: 0.5,
  duplicateFunds: 40,
} as const

/** Disposición del equipo en la franja (px entre especialistas, de líder hacia atrás). */
export const TEAM_LAYOUT = {
  spacing: 42,
  /** Caja de clic de cada especialista (32x32 a x2). */
  hitWidth: 30,
  hitHeight: 56,
} as const

export const PARK = {
  /** Fondos por minuto por punto de atractivo. */
  fundsPerAppealMinute: 1.6,
  /** +10 % por cada especie distinta después de la primera. */
  varietyBonus: 0.1,
  /** Bienestar objetivo base y lo que suma cada nivel de cerca / del Veterinario. */
  welfareBase: 55,
  welfarePerFence: 6,
  welfarePerVetLevel: 0.6,
  /** Velocidad a la que el bienestar se acerca a su objetivo (por segundo). */
  welfareDrift: 0.4,
  /** Penalización de bienestar por individuo extra en el mismo recinto. */
  crowdingPenalty: 4,
  /** Penalización si la cerca está por debajo de lo que pide la especie. */
  underFencePenalty: 22,
  maxFence: 5,
  fenceCostBase: 150,
  fenceCostGrowth: 2.4,
  maxParkLevel: 5,
  parkLevelCost: [0, 600, 2400, 9000, 30000] as readonly number[],
  /** Bono a los fondos por nivel de parque. */
  parkLevelBonus: 0.15,
  /** Incidentes de contención (solo carnívoros con bienestar bajo). */
  incidentWelfare: 40,
  /** Probabilidad por segundo de incidente por recinto en riesgo. */
  incidentChancePerSecond: 1 / 240,
  /** Segundos que tarda el Veterinario en calmarlo solo (modo idle). */
  incidentAutoSeconds: 9,
  incidentBonusFunds: 40,
  /** Tras resolver un incidente, el recinto recupera este bienestar. */
  incidentWelfareRestore: 18,
  /** Bienestar que restaura el Protocolo de Calma. */
  calmProtocolWelfare: 25,
} as const

export const INCUBATOR = {
  /** Huevos esperando como mucho. */
  queueMax: 6,
  /** Segundos de enfoque que cuenta cada segundo de actividad o de Pomodoro. */
  focusRate: 1,
  /** Completar un Pomodoro: impulso de incubación (fracción del huevo actual). */
  pomodoroBoost: 0.35,
  /** Probabilidad de variante de color rara al completar un Pomodoro con un huevo dentro. */
  pomodoroRareChance: 0.25,
  /** Probabilidad base de variante rara al eclosionar. */
  baseRareChance: 0.03,
  /** Bono a la incubación por nivel del Paleontólogo. */
  paleoPerLevel: 0.02,
} as const

export const POMODORO = {
  defaultSeconds: 25 * 60,
  breakSeconds: 5 * 60,
  testSeconds: 10,
  /** Fondos del parque durante el foco. */
  rewardMult: 1.25,
} as const

export const OFFLINE = {
  /** Tope de producción ausente (h). */
  maxSeconds: 12 * 3600,
  /** No se muestra la bienvenida por menos de esto. */
  minSeconds: 60,
} as const

export const STREAK = {
  /** Objetivo diario: minutos activos O rescates/fotos del día. */
  activeSecondsGoal: 5 * 60,
  rescuesGoal: 3,
  bonusPerDay: 0.05,
  bonusCap: 0.35,
} as const

export const WEATHER = {
  minSeconds: 240,
  maxSeconds: 360,
} as const

export const FLOATING_TEXT = {
  life: 1.1,
  rise: 22,
} as const
