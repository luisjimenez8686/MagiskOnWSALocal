/**
 * Constantes de Amber Frontier. Todo número de gameplay vive aquí (nunca números mágicos repartidos).
 * Las reglas técnicas son las heredadas de Taskbar Hero (ver el Documento Maestro en Google Drive, §2).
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
  version: 9,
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
  /** (F5·39) Árbol de especialización: niveles de cada elección y bonos de las ramas A (Campo) y B (Santuario). */
  specLevels: [5, 12, 20] as readonly number[],
  specAtk: [0.1, 0.15, 0.25] as readonly number[],
  specPower: [0.08, 0.12, 0.2] as readonly number[],
  /** XP para pasar del nivel n al n+1: base * n^curve. */
  xpBase: 120,
  xpCurve: 2.2,
  maxLevel: 80,
  /** (L4·18) Insignias de Maestría: niveles de Novato, Veterano y Leyenda de Campo, y contribución permanente por rango. */
  masteryLevels: [25, 50, 75] as readonly number[],
  masteryPerRank: 0.05,
  /** Nivel con el que se incorpora un especialista nuevo a una partida antigua (fracción del nivel medio). */
  joinLevel: 0.6,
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

/** (Extra·4) Calibración del equipo a partir de su nivel máximo: la salida de los fondos a largo plazo. */
export const CALIBRATION = {
  max: 100,
  /** (L5·30) Calibraciones a las que un utensilio cambia de aspecto: herrajes, ámbar y ámbar vivo. */
  seals: [20, 50, 100],
  costBase: 3500,
  costGrowth: 1.33,
  /** Cada 5 calibraciones, un rango del módulo (y piedra, por rango). */
  perRank: 5,
  stonePerRank: 20,
  /** Por calibración: daño del especialista; vida del grupo y daño crítico (de la media de las piezas). */
  atk: 0.025,
  hp: 0.025,
  critDmg: 0.02,
  /** Aporte del especialista al Parque, el Laboratorio y los hallazgos. */
  power: 0.01,
  /** Por rango de módulo, sumando los seis especialistas. */
  module: { big: 0.02, aps: 0.01, def: 0.004, heal: 0.03, dna: 0.02, energy: 0.02 },
  /** «Mejorar solo»: cada N s, sin bajar de esta fracción de los fondos que había. */
  autoEvery: 10,
  autoReserve: 0.5,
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

/** Escala de la expedición: un especialista de 1,75 m mide 62 px. Todo lo que comparte plano con él la respeta. */
export const PX_PER_METRE = 62 / 1.75

/**
 * Vehículos e instrumentos de campo: tamaño dibujado (px) y tamaño real que representan (m).
 * `npm run test:sim` falla si alguno se aparta más de un 10 % de la escala.
 */
export const FIELD_PROPS = {
  jeep: { w: 164, h: 80, lengthM: 4.6, heightM: 2.2 },
  sub: { w: 166, h: 80, lengthM: 4.7, heightM: 2.3 },
  /** Vehículos del Safari: seis plazas en hilera. */
  rover: { w: 290, h: 100, lengthM: 8.2, heightM: 2.8 },
  nautilus: { w: 290, h: 104, lengthM: 8.2, heightM: 2.9 },
  truck: { w: 212, h: 96, lengthM: 6, heightM: 2.7 },
  /** Helicóptero ligero de los pilares del cielo: cabina de burbuja, seis plazas y patines. */
  heli: { w: 262, h: 88, lengthM: 7.5, heightM: 2.5 },
  drone: { w: 24, h: 13, lengthM: 0.68, heightM: 0.36 },
  /** (L4·12) Torreta Bio-Sónica desplegada sobre su trípode. */
  turret: { w: 30, h: 44, lengthM: 0.85, heightM: 1.24 },
  /** (Extra·5) Cartel de la encrucijada: tablas de 1,4 m sobre un poste de 2,7 m. */
  signpost: { w: 74, h: 94, lengthM: 2.1, heightM: 2.7 },
} as const

/** Aire (px) entre el morro del vehículo y el centro del último especialista. */
export const VEHICLE_GAP = 22

/** Disposición del equipo en la franja (px entre especialistas, de líder hacia atrás). */
export const TEAM_LAYOUT = {
  /** En una ventana estrecha el vehículo no se sale por la izquierda: su punto de referencia no baja de aquí (hueco, largo del todoterreno y margen, px). */
  vehicleMin: 198,
  spacing: 42,
  /** (L4·20) Con 6 especialistas la fila se compacta hasta este mínimo para dejar sitio al vehículo y a la mascota. */
  spacingMin: 31,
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
  /** (F3·28) 6 etapas: tiendas, madera, eléctrico, cúpula, torre + monorraíl, santuario completo; (L4·64) genómica y patrimonio. */
  maxParkLevel: 8,
  parkLevelCost: [0, 600, 2400, 9000, 30000, 90000, 1_500_000, 12_000_000] as readonly number[],
  /** Bono a los fondos por nivel de parque. */
  parkLevelBonus: 0.15,
  /** Incidentes de contención (solo carnívoros con bienestar bajo). */
  incidentWelfare: 40,
  /** Probabilidad por segundo de incidente por recinto en riesgo. */
  incidentChancePerSecond: 1 / 240,
  /** Segundos que tarda el Veterinario en calmarlo solo (modo idle). */
  incidentAutoSeconds: 9,
  /** (F5·38) Cada punto de poder del Guardabosques resuelve los incidentes solos un 35 % antes. */
  rangerAutoPerPower: 0.35,
  incidentBonusFunds: 40,
  /** Tras resolver un incidente, el recinto recupera este bienestar. */
  incidentWelfareRestore: 18,
  /** Bienestar que restaura el Protocolo de Calma. */
  calmProtocolWelfare: 25,
} as const

export const INCUBATOR = {
  /** Huevos esperando como mucho. */
  queueMax: 6,
  /** Ritmo de la incubación mientras se trabaja (actividad reciente o Pomodoro) y sin nadie delante, juego cerrado incluido. */
  focusRate: 1,
  restRate: 0.5,
  /** El primer huevo de la partida no tarda más que esto (min), sea de quien sea. */
  firstEggMinutes: 15,
  /** Los huevos de un guardado de cuando se incubaban solo trabajando tardaban unas 3 veces menos. */
  legacyScale: 3,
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
  /** (L5·72) Serie de focos seguidos: cuántos como mucho, lo que empuja al huevo cada uno y las Medallas al terminarla. */
  chain: { max: 4, boosts: [0.35, 0.45, 0.55], medals: 1 },
} as const

/** La historia solo avanza con la computadora en uso: sin nadie delante el equipo descansa en la base. */
export const PRESENCE = {
  /** Minutos sin teclado ni ratón hasta que el equipo se va a su campamento: los que se pueden elegir y el de partida. */
  options: [1, 3, 5, 10] as const,
  minutes: 3,
  /** Un hueco mayor entre dos pasos (s) es la computadora suspendida. */
  gapSeconds: 30,
  /** Al volver de un descanso más largo que esto (s) un aviso dice que el equipo sale otra vez. */
  welcomeSeconds: 5 * 60,
} as const
export type RestMinutes = (typeof PRESENCE.options)[number]

export const STREAK = {
  /** Objetivo diario: minutos activos O rescates/fotos del día. */
  activeSecondsGoal: 5 * 60,
  rescuesGoal: 3,
  bonusPerDay: 0.05,
  bonusCap: 0.35,
  /** (L3·36) Un Escudo cada 7 días seguidos; tope 2, y 3 desde el Parque Nv. 5. */
  shieldEvery: 7,
  shieldCap: 2,
  shieldCapHigh: 3,
  shieldParkLevel: 5,
} as const

/** (L3·33) Modo Días Laborales: Bien Descansado los lunes y Guardia Dominical. */
export const WEEKEND = {
  /** Lunes tras descansar sábado y domingo: +15 % XP durante 30 min de uso. */
  restedXp: 0.15,
  restedSeconds: 30 * 60,
  /** Domingo trabajando: ×2 fondos, XP y recursos (nunca hallazgos únicos ni morfos). */
  sundayMult: 2,
  /** La Guardia sigue activa hasta este silencio (s). */
  sundayIdle: 10 * 60,
} as const

/** (L3·34) Pausa visual 20-20-20. */
export const EYE_BREAK = {
  seconds: 20,
  /** Sin tocar teclado ni ratón durante este tiempo el contador avanza (s). */
  stillSeconds: 1.5,
  offerSeconds: 120,
  /** Bienestar que ganan todas las especies al completarla. */
  welfare: 5,
} as const

/** (L3·35) Diario de enfoque. */
export const FOCUS_LOG = { keepDays: 35, chartDays: 7 } as const

/** (L5·73) Boletín semanal: enfoque mínimo para que haya algo que contar (s) y días de reloj adelantado que se perdonan. */
export const FOCUS_REPORT = { minSeconds: 60, skewDays: 7 } as const

/** (L5·74) Franjas horarias tranquilas: de cuánto en cuánto se eligen (min). */
export const QUIET_HOURS = { step: 15 } as const

/**
 * (L5·75) Noche de oficina, en minutos del día: de las 21:00 a las 06:00. `shade` = lo que baja el brillo de la franja; lo
 * demás, la parte que queda de cada destello.
 */
export const SOFT_NIGHT = { from: 21 * 60, to: 6 * 60, shade: 0.2, bolt: 0.22, flash: 0.15, beam: 0.45 } as const

/**
 * (L5·95) Captura limpia del Modo Streamer. `top`: lo que se recorta por arriba (el cielo que se desvanece); `scale`: ampliación sin
 * suavizar, o `small` en las ventanas de más de `wide` px lógicos.
 */
export const CLEAN_SHOT = { top: 24, scale: 3, small: 2, wide: 1400 } as const

/**
 * (L5·100) Contrato de ampliación: qué números están repartidos y a quién, para que una especie o una isla nueva nunca cambie un
 * mundo ya empezado ni un código ya compartido. El número de cada cosa es su sitio en su lista, y no cambia jamás:
 *
 *                         juego base   ampliaciones (1–11)                          sin repartir
 *   `SPECIES_IDS`         0–107        108–239, 12 por ampliación                   240–255 (caben 8 bits en `PARQUE-`)
 *   `BIOME_IDS`           0–13         14–35, 2 por ampliación                      36 en adelante
 *   `SKELETON_IDS`        0–9          10 y 11 (caben 12 en `PARQUE-`)
 *   `WEEKLY_MODS`         0–7          desde el 8, sin código `RETO-`
 *   `SECTOR_MODS`         0–3          desde el 4, sin código `AMBAR-`
 *
 * Las listas solo crecen por el final. Cada isla se genera con lo que existía al salir ella (`rosterOf`), y lo que una ampliación
 * lleve a una isla de antes va aparte y con su propio azar (`world/Expansion.ts`). `test:sim` lo comprueba con una inventada.
 */
export const EXPANSION = {
  packs: 11,
  species: { base: 108, pack: 12, codes: 256 },
  biomes: { base: 14, pack: 2 },
  skeletons: { base: 10, codes: 12 },
  weeklyMods: 8,
  sectorMods: 4,
  /** Animales invitados: aire a cada lado y paso con el que se les busca sitio (px). */
  guest: { air: 8, step: 16 },
} as const

/** (L5·99) Resumen de Carrera: cuántos dinosaurios salen y la ventaja del Favorito al ordenarlos por cariño. */
export const CAREER = { loved: 3, favorite: 1.25 } as const

/** (L5·98) Diagnóstico: `errors` distintos y letras de cada uno; `frames` que promedia y hueco (s) que ya no cuenta como fotograma. */
export const DIAGNOSTIC = { errors: 6, errorText: 140, frames: 300, gap: 1 } as const

/**
 * (L5·76) Cinta mínima. `density`: píxeles del lienzo por cada uno de la pantalla; lo demás va en px del lienzo o en segundos.
 * `tall` = lo más alto que se dibuja un animal; `walk` y `rest` = lo que anda y lo que descansa de una vez; `back`, `look` y
 * `eat` = con qué frecuencia vuelve sobre sus pasos, otea o pasta; `room` = lo que se guarda en cada borde.
 */
export const MINI_STRIP = { density: 2, tall: 82, soil: 8, walk: [190, 640], rest: [3, 8], lookSeconds: 2.2, ease: 0.7, turn: 0.85, back: 0.3, look: 0.18, eat: 0.6, room: 26 } as const

/**
 * Agua, río y aire de la cinta mínima (px del lienzo): superficie del mar y del río, alto máximo de un nadador para que le quede
 * sitio al saltar, y cuánto cuerpo lleva hundido quien flota en el río.
 */
export const MINI_REALM = { sea: 36, river: 60, treetops: 82, swimmer: 48, afloat: 0.42 } as const

/**
 * Saltos fuera del agua y picados en el aire de la cinta: cada cuánto (s; el primero, antes), lo que duran, el impulso (px/s) y en
 * qué momento, de 0 a 1, sale y vuelve a entrar en el agua.
 */
export const MINI_STUNT = { first: [5, 9], every: [14, 28], seconds: 3.2, boost: 92, out: 0.365, in: 0.635, splash: 1.3 } as const

/** (L5·78) Claro alrededor del cursor: radio (px de la escena), lo que queda de la escena en el centro y lo que tarda (s). */
export const HOVER_SPOT = { radius: 58, rest: 0.14, seconds: 0.28 } as const

/** (L4·85) Resumen del día: días anteriores con los que se compara. */
export const DAY_REPORT = { days: 7 } as const

/** (L4·87) Aviso de agua o de estiramiento en el descanso del Pomodoro (s). */
export const BREAK_CARE = {
  /** Desde que empieza el descanso (el equipo tiene tiempo de salir a la plaza), o desde que acaba la pausa visual. */
  delay: 12,
  seconds: 16,
  /** Con un descanso largo se repite cada tanto; con uno más corto que esto, solo una vez. */
  every: 240,
  fade: 0.6,
  /** El equipo en la plaza del Parque: puerta por la que sale, y desde dónde y hasta dónde se reparte respecto de ella (px). */
  door: 330,
  before: 160,
  span: 470,
  /** La vista se queda en la plaza este rato (s) antes de seguir de paseo. */
  hold: 60,
} as const

/** (L3·39) FPS con el ahorro de batería activo. */
export const BATTERY_FPS = 15

export const WEATHER = {
  minSeconds: 240,
  maxSeconds: 360,
  /** (L4·25) Eclipse Breve: probabilidad en cada cambio de clima (de día y a cielo abierto) y duración (s). */
  eclipseChance: 0.06,
  eclipseSeconds: 100,
} as const

/** (F3·27) Terreno interactivo de la expedición: vetas de ámbar, matorrales, géiseres y charcos. */
export const TERRAIN = {
  hitW: 34,
  hitH: 30,
  /** Veta de ámbar: fondos × nivel de la expedición y tirada de hallazgo (como un fósil). */
  amberFunds: 18,
  /** Matorral que se agita: radar de rareza. */
  bushRadar: 10,
  /** Géiser: energía de habilidad para todo el escuadrón; ciclo de erupción (s). */
  geyserEnergy: 20,
  geyserEvery: 7,
  geyserErupt: 1.6,
  /** (L2·6) Pozo de brea: ADN de la especie del tramo. */
  tarpitDna: 2,
  /** (L2·6) Coral brillante: fondos × nivel y algo de ADN. */
  coralFunds: 12,
  coralDna: 1,
  /** (L2·6) Fisura de basalto: radar (revela antes el encuentro). */
  fissureRadar: 14,
  /** (L4·26) Hueso Semienterrado (Dunas): probabilidad de pieza de esqueleto; si no, fósiles. */
  boneSkeleton: 0.35,
  boneFossils: 1,
  /** (L4·26) Nido Colgante (Dosel): Huevo de Ámbar o ADN de una especie emplumada; cuelga más alto. */
  nestEgg: 0.08,
  nestDna: 3,
  nestHitH: 58,
  /** (L4·26) Fuente Termomineral (Pérmico): vida y energía. */
  thermalHeal: 0.25,
  thermalEnergy: 25,
  /** (L4·26) Magnolia Gigante (Magnolias): XP por nivel y raciones. */
  blossomXp: 5,
  blossomRations: 2,
  /** (L4·26) Cristal de Sal (Salar): fondos × nivel y piedra. */
  saltFunds: 16,
  saltStone: 2,
} as const

/**
 * (F3·26) Efectos de juego de cada clima (fracciones; 0 = sin efecto).
 * funds: ingresos del parque · dna: ADN por baja · xp: XP del equipo · atk: daño del escuadrón ·
 * enemyAtk: daño de los dinosaurios · rare: probabilidad extra de variante rara · luck: suerte de hallazgo único ·
 * (L4·25) miss: golpes enemigos que fallan · fossil: fósiles · heal: curación · energy: energía de la definitiva.
 */
export interface WeatherFx {
  readonly funds: number
  readonly dna: number
  readonly xp: number
  readonly atk: number
  readonly enemyAtk: number
  readonly rare: number
  readonly luck: number
  readonly miss: number
  readonly fossil: number
  readonly heal: number
  readonly energy: number
}
const NO_FX: WeatherFx = { funds: 0, dna: 0, xp: 0, atk: 0, enemyAtk: 0, rare: 0, luck: 0, miss: 0, fossil: 0, heal: 0, energy: 0 }
export const WEATHER_FX: Readonly<Record<'clear' | 'rain' | 'storm' | 'fog' | 'ash' | 'aurora' | 'sandstorm' | 'spores' | 'mineral' | 'eclipse', WeatherFx>> = {
  /** Soleado: más visitantes. */
  clear: { ...NO_FX, funds: 0.1 },
  /** Lluvia Tropical: los rastros se marcan mejor (más ADN). */
  rain: { ...NO_FX, dna: 0.2 },
  /** Tormenta Eléctrica: el escuadrón pega menos, pero salen más variantes raras. */
  storm: { ...NO_FX, atk: -0.1, rare: 0.08 },
  /** Niebla Densa: los dinosaurios atacan a ciegas. */
  fog: { ...NO_FX, enemyAtk: -0.15 },
  /** Ceniza Volcánica: respirar cuesta, pero la ceniza destapa ámbar. */
  ash: { ...NO_FX, atk: -0.05, luck: 0.5 },
  /** Aurora Boreal: inspira al equipo y trae suerte. */
  aurora: { ...NO_FX, xp: 0.25, luck: 0.5 },
  /** (L4·25) Tormenta de Arena: los dinosaurios fallan golpes y el viento desentierra fósiles. */
  sandstorm: { ...NO_FX, miss: 0.1, fossil: 0.25 },
  /** (L4·25) Lluvia de Esporas Luminosas: cura mejor y carga la definitiva. */
  spores: { ...NO_FX, heal: 0.15, energy: 0.2 },
  /** (L4·25) Viento Mineral y Eclipse Breve: experiencia y variantes raras. */
  mineral: { ...NO_FX, xp: 0.35, rare: 0.15 },
  eclipse: { ...NO_FX, xp: 0.35, rare: 0.15 },
}

/** (L4·29) Fenómenos nocturnos de las islas nuevas (`welfare`: puntos de bienestar del Parque). */
export const NIGHT_FX: Readonly<Record<'ochre_dunes' | 'primordial_canopy' | 'magnolia_vale' | 'permian_basin' | 'mirror_salt' | 'golden_grove' | 'twilight_deep', WeatherFx & { readonly welfare: number }>> = {
  /** Cielo Estrellado del Desierto. */
  ochre_dunes: { ...NO_FX, welfare: 0, xp: 0.2 },
  /** Hongos del Dosel. */
  primordial_canopy: { ...NO_FX, welfare: 15, dna: 0.15 },
  /** Floración Nocturna. */
  magnolia_vale: { ...NO_FX, welfare: 0, heal: 0.2, funds: 0.1 },
  /** Vapor Fosforescente. */
  permian_basin: { ...NO_FX, welfare: 0, luck: 0.2 },
  /** Mar de Estrellas. */
  mirror_salt: { ...NO_FX, welfare: 0, rare: 0.1 },
  /** Luna de la Cosecha. */
  golden_grove: { ...NO_FX, welfare: 8, funds: 0.15 },
  /** Constelación Abisal. */
  twilight_deep: { ...NO_FX, welfare: 0, dna: 0.12, luck: 0.1 },
}

/** (L4·30) Travesía del Archipiélago: etapas y prima sobre todo lo ganado al caer el último Jefe. */
export const TRAVERSE = { legs: 3, bonus: 0.35 } as const

export const FLOATING_TEXT = {
  life: 1.1,
  rise: 22,
} as const

// ======================================================================= Fase 1 (mejoras 1–12)

/** (1) Pistas en el suelo durante la marcha: rellenan el radar de especies raras. */
export const CLUES = {
  /** Como mucho estas pistas a la vez en la franja. */
  max: 3,
  /** Cada cuántos px recorridos aparece una pista (rango). */
  gapMin: 520,
  gapMax: 1080,
  /** Radar que suma cada pista clicada (0–100) y la que el equipo se encuentra al pasar, si nadie la ha tocado antes. */
  radarPerClue: 25,
  radarPassed: 2,
  /** Px por detrás del frente a los que el equipo la recoge. */
  reach: 40,
  /** Ancho y alto de la caja de clic de una pista. */
  hitW: 26,
  hitH: 20,
  /** XP al equipo por pista, y por la que recoge al pasar. */
  xp: 3,
  xpPassed: 1,
} as const

/** (2) Temperamento: multiplicadores de calma y estrés, estrés inicial y botín al escapar. */
export const TEMPERAMENT = {
  // `atk`: ataque del dinosaurio en combate; `best`: especialista que mejor lo lee (+`bestBonus` de daño).
  docile: { calm: 1.2, stress: 0.8, startStress: 5, atk: 0.9, best: 'vet' },
  curious: { calm: 1.1, stress: 0.9, startStress: 10, atk: 0.95, best: 'photographer' },
  territorial: { calm: 0.95, stress: 1.2, startStress: 15, atk: 1.1, best: 'ranger' },
  elusive: { calm: 1.05, stress: 1.1, startStress: 25, atk: 1, best: 'tracker' },
  apex: { calm: 0.85, stress: 1.35, startStress: 20, atk: 1.15, best: 'paleontologist' },
  bestBonus: 0.15,
  /** Al escapar (estrés 100) deja ADN según rareza y XP al equipo. */
  fleeDna: [1, 2, 3, 4] as readonly number[],
  fleeXp: 10,
} as const

/** (L2·21) Calma Perfecta: ventana opcional de 0,9 s; un clic a tiempo da +20 % de calma y −15 % de estrés. */
export const PERFECT_CALM = {
  window: 0.9,
  firstMin: 3,
  firstMax: 6,
  everyMin: 7,
  everyMax: 12,
  /** Calma: fracción de la vida máxima que se somete al instante. */
  calm: 0.2,
  /** Estrés: reduce el ataque del dinosaurio el resto del encuentro. */
  stress: 0.15,
} as const

/** (3) Cebos: uno por expedición; +30 % al grupo elegido (o a la variante rara). */
export const BAIT = {
  bonus: 0.3,
  /** Coste del cebo en fondos (× nivel de expedición). */
  costPerLevel: 25,
} as const

/** (4) Incidentes no punitivos del santuario. */
export const INCIDENTS = {
  /** Probabilidad por segundo de un incidente de mantenimiento (generador / revisión). */
  maintenanceChancePerSecond: 1 / 600,
  /** Probabilidad por segundo de estrés por tormenta cuando llueve. */
  stormChancePerSecond: 1 / 180,
  /** Bienestar por debajo del cual un recinto pide revisión veterinaria urgente. */
  vetWelfare: 60,
  /** Reputación (buena voluntad) que da resolver uno. */
  goodwill: 1,
  /** Bienestar que pierde el recinto mientras el incidente sigue abierto (por segundo, suave). */
  drainPerSecond: 0.15,
} as const

/** (5) Compatibilidad social. */
export const SOCIAL = {
  /** Herbívoros pacíficos con un vecino herbívoro pacífico: +15 de bienestar. */
  peacefulNeighbor: 15,
  /** Manada: 3+ individuos de una especie social → +20 % de atractivo. */
  herdSize: 3,
  herdAppeal: 0.2,
  /** (L2·32) Bono de Manada: +15 de bienestar (compensa el −4 por individuo extra). */
  herdWelfare: 15,
  /** Carnívoros territoriales o ápex vecinos: aviso suave y −5 de bienestar. */
  rivalPenalty: 5,
} as const

/** (L2·36) Enriquecimiento de recintos: +8 de bienestar; coste = base × nivel del parque. */
export const ENRICH = { welfare: 8, costBase: 250, useChance: 0.2 } as const

/** (L5·2) Jardinería Aérea de un recinto: lo que se trae del Cielo para plantarla, bienestar y atractivo que da. */
export const AERIAL = { orchid: 2, fiber: 4, welfare: 4, appeal: 0.05 } as const
/** (L5·2) Ala de Mineralogía: propina extra de los Científicos por cada mineral expuesto. */
export const MINERALOGY = { tips: 0.01 } as const

/** (6) Suministros del santuario (por minuto). */
export const SUPPLIES = {
  cap: 500,
  /** Producción por minuto de cada estación, × nivel del parque. */
  stationPerMinute: 6,
  /** Consumo por minuto por individuo: forraje (herbívoros), proteína (carnívoros, voladores, nadadores). */
  foragePerDino: 1.2,
  proteinPerDino: 1.5,
  /** Energía por recinto y minuto. */
  powerPerEnclosure: 1,
  /** Sin suministro, el bienestar objetivo baja esto. */
  shortagePenalty: 15,
  /** Reabastecimiento automático: compra cuando baja de este porcentaje. */
  restockBelow: 0.25,
  /** Fondos por unidad comprada. */
  costPerUnit: 0.6,
  /** Lote comprado a mano o en automático. */
  batch: 100,
} as const

/** (7) Reputación 0–5 estrellas: cada factor aporta hasta 1 estrella. */
export const REPUTATION = {
  /** Nivel del parque para el factor Infraestructura completo (los niveles 7 y 8 no restan estrellas a nadie). */
  infraFull: 6,
  /** Especies distintas para el factor Diversidad completo. */
  diversityFull: 20,
  /** Puntos de buena voluntad (incidentes resueltos) para el factor Seguridad completo junto a las cercas. */
  goodwillFull: 30,
  /** Subvención al alcanzar cada estrella (× estrella). */
  grantPerStar: 400,
  /** (Extra·2) Una estrella ganada solo se pierde si la nota baja este margen: no parpadea por un hábitat con hambre. */
  slack: 0.25,
  /** +6 % de visitantes por estrella. */
  visitorsPerStar: 0.06,
  /** (L2·33) +10 % de fondos por estrella. */
  fundsPerStar: 0.1,
  /** Estrellas que desbloquean la Laguna de Coral aunque falten expediciones. */
  lagoonStars: 3,
} as const

/** (8) Visitantes con perfil (Familias, Fotógrafos, Científicos, VIP). */
export const VISITORS = {
  /** Visitantes simulados a la vez (más con las estrellas). */
  base: 3,
  perStar: 1,
  max: 8,
  /** (L5·50) Sitio para los que vienen de más en las Puertas Abiertas. */
  pool: 12,
  /** Distancia (px) a la que un visitante ve un rugido, una comida o una cría jugando. */
  sight: 90,
  /** Propina base (× multiplicador del perfil × nivel del parque). */
  tipBase: 3,
  /** Segundos mínimos entre propinas del mismo visitante. */
  tipCooldown: 12,
  /** Multiplicador de propina por perfil. */
  tipMult: { family: 1, photographer: 1.4, scientist: 1.2, vip: 3 },
  /** Peso de aparición por perfil. */
  weight: { family: 5, photographer: 3, scientist: 2, vip: 1 },
  walkSpeed: 14,
} as const

/** (9) Contratos rotativos. */
export const CONTRACTS = {
  count: 3,
  /** Rotan cada 4 h de computadora en uso (bloques fijos, con protección contra retroceso del reloj). */
  rotateMs: 4 * 60 * 60 * 1000,
  /** Tolerancia de retroceso del reloj antes de considerar que lo han atrasado. */
  rollbackToleranceMs: 5 * 60 * 1000,
} as const

/** (10) Cría natural. */
export const BREEDING = {
  /** Bienestar mínimo de una pareja. */
  minWelfare: 90,
  /** Segundos de bienestar alto para poner un huevo natural. */
  layAfter: 20 * 60,
  /** Segundos que tarda el huevo natural en eclosionar. */
  hatchAfter: 40 * 60,
  /** Segundos que la cría se ve como cría (luego es un adulto más). */
  growAfter: 60 * 60,
  /** Atractivo extra del recinto mientras tiene crías. */
  babyAppeal: 0.25,
  /** Escala de dibujo de una cría. */
  babyScale: 0.6,
  /** Individuos máximos por recinto por cría natural. */
  maxCount: 8,
} as const

/** (11) Prestigio «Nueva Reserva». */
export const PRESTIGE = {
  /** Estrellas necesarias (o la Crónica completa). */
  stars: 5,
  /** Patentes Genéticas base + 1 por cada 5 especies en el santuario. */
  basePatents: 3,
  speciesPerPatent: 5,
  /** Cada patente: +5 % de fondos y +3 % de calma (permanente). */
  fundsPerPatent: 0.05,
  calmPerPatent: 0.03,
} as const

/** (12) Eventos del mundo durante la expedición. */
export const WORLD_EVENTS = {
  /** Intervalo aleatorio entre eventos (s de juego visible). */
  minSeconds: 15 * 60,
  maxSeconds: 25 * 60,
  /** Segundos que un dron perdido espera antes de irse. */
  droneLife: 45,
  droneDna: 3,
  /** Excavación Relámpago: duración y multiplicador de fósiles. */
  digSeconds: 30,
  digMult: 2,
  /** Convoy: recompensa al terminar el tramo escoltado. */
  convoyFunds: 150,
  convoySupplies: 120,
} as const

// ---------------------------------------------------------------- Fase 2: especies vivas (13–22)

/** (15) Etapas de crecimiento: Cría → Juvenil → Adulto → Alfa. */
export const GROWTH = {
  /** Fracción de `BREEDING.growAfter` a partir de la cual la cría pasa a juvenil. */
  juvenileAt: 0.5,
  hatchlingScale: 0.55,
  juvenileScale: 0.78,
  alphaScale: 1.1,
  /** El Alfa aparece en recintos con estos individuos y bienestar. */
  alphaMinCount: 3,
  alphaMinWelfare: 85,
  alphaAppeal: 0.1,
} as const

/** (16) Morfos: Albino, Melanístico, Ámbar Dorado y Emplumado. */
export const MORPHS = {
  /** Probabilidad de que un rescate o eclosión traiga un morfo. */
  chance: 0.06,
  /** Con pureza genómica de este tier, la probabilidad se multiplica. */
  purityTier: 25,
  purityMult: 2,
  /** Atractivo extra por individuo con morfo. */
  appeal: 0.3,
  /** (L4·51) Ámbar Cristalino: probabilidad por Pomodoro con un huevo dentro, y atractivo de cada ejemplar. */
  crystalChance: 0.01,
  crystalAppeal: 0.5,
  /** (L4·52) Adaptación regional: probabilidad al eclosionar con la Cámara en otro bioma, y atractivo por ejemplar. */
  regionChance: 0.15,
  regionAppeal: 0.1,
} as const

/** (L4·55) Cladograma: la mitad de la rama y la rama completa dan cada una un escalón de su bono. */
export const CLADE = {
  half: 0.5,
  step: { atk: 0.03, hp: 0.04, crit: 0.02, def: 0.03, funds: 0.04, xp: 0.04, dna: 0.04, hatch: 0.04 },
} as const

/** (18) Genoma: pureza 0–100 % por especie y hasta 2 rasgos. */
export const GENOME = {
  /** Pureza que suma cada muestra de ADN (con rendimiento decreciente por rareza). */
  perDna: 1.6,
  tiers: [25, 50, 75, 100] as readonly number[],
  /** Tier que abre el 1.er, el 2.º y (L3·10) el 3.er rasgo. */
  slot1: 50,
  slot2: 75,
  slot3: 100,
  /** Atractivo extra al 75 %. */
  appealAt75: 0.1,
  /** Escamas Resilientes: reduce la penalización por cerca insuficiente. */
  resilient: 0.3,
  /** Instinto Social: bienestar con compañeros. */
  social: 10,
  /** Plumaje Brillante: valor de las fotos y atractivo. */
  bright: 0.25,
  brightAppeal: 0.1,
  /** Metabolismo Eficiente: menos forraje o proteína. */
  efficient: 0.3,
  /** (L2·13) Dócil: −20 % de estrés (desgaste de bienestar en incidentes y tormentas). */
  docile: 0.2,
} as const

/** (L2·16) Apodos: longitud máxima. */
export const NICKNAME_MAX = 14

/**
 * (Extra·5) Vínculo: los animales piden comida, juego, caricias o un baño y se les atiende con un clic. Nadie
 * castiga por no hacerlo: si no llega nadie, los atiende un cuidador (sube menos).
 */
export const CARE = {
  /** Puntos de confianza para cada nivel (1–5). */
  levels: [2, 6, 14, 28, 50] as readonly number[],
  /** Segundos entre peticiones con el Parque a la vista, lo que tarda la primera y lo que dura cada una. */
  every: [12, 26] as readonly [number, number],
  first: 4,
  wishSeconds: 40,
  maxWishes: 2,
  /** Confianza al atender a mano, si lo hace el cuidador y por cada tarea del equipo en el Safari. */
  manual: 1,
  keeper: 0.25,
  safari: 0.35,
  /** Lo que más le gusta a cada especie y el Favorito del jugador valen más. */
  loved: 1.5,
  favorite: 1.25,
  /** Con el Parque de fondo y buen bienestar, la confianza sube sola hasta este nivel. */
  passivePerHour: 0.6,
  passiveLevel: 2,
  passiveWelfare: 60,
  /** Bienestar inmediato y propina (minutos de ingresos del Parque) por cada cuidado a mano. */
  welfare: 6,
  tipMinutes: 0.1,
  tipMin: 5,
  /** Ventajas: atractivo y bienestar por nivel; regalos, cría más rápida y bono al escuadrón. */
  appealPerLevel: 0.03,
  welfarePerLevel: 1,
  giftLevel: 3,
  giftEvery: 540,
  giftDna: 4,
  breedLevel: 4,
  breedMult: 1.25,
  squadLevel: 5,
  squadMult: 1.25,
  /** Duración de cada escena (s) y vuelo de lo que se le lanza. */
  seconds: { food: 4.6, play: 7, caress: 8.4, bath: 4.2, gift: 2.2 },
  toss: 0.7,
  /** Espera (s) de las escenas del recinto mientras se atiende a uno. */
  holdScene: 2,
  /** Pelota: velocidad del golpe (px/s), gravedad, rebote y rozamiento. */
  kick: 74,
  /** A qué ritmo corre tras ella (veces su paso). */
  chase: 2.6,
  hop: 92,
  gravity: 230,
  bounce: 0.58,
  drag: 0.9,
  /** Zona clicable del bocadillo (px), hueco sobre la cabeza y margen de los avisos del borde. */
  hitW: 30,
  hitH: 32,
  /** Alto del bocadillo sobre la cabeza y alto aproximado de cada talla en tierra. */
  above: 34,
  tall: { small: 40, medium: 52, large: 68, huge: 92 },
  minTop: 42,
  /** Bajo la barra de recorrido (esquina derecha) el bocadillo baja un poco más. */
  navWidth: 280,
  navTop: 60,
  edge: 20,
  edgeY: 62,
} as const

/** (14, 19, 20) Etología del parque. */
export const ETHOLOGY = {
  bubbleSeconds: 2.6,
  /** (21) Probabilidad por segundo de que un dinosaurio que ruge o se exhibe vocalice (Modo Parque). */
  vocalChance: 0.3,
  /** De noche, probabilidad de que un dinosaurio diurno se eche a dormir en cada decisión. */
  nightSleep: 0.75,
  shakeSeconds: 1.3,
  /** (L2·14) Salto de los acuáticos: probabilidad por decisión y duración. */
  leapChance: 0.12,
  leapSeconds: 1.9,
  /** Escenas emergentes: segundos entre escenas por recinto. */
  sceneMin: 45,
  sceneMax: 110,
  sceneSeconds: 5,
  packSpeed: 1.7,
  /** (L4·44) Tope amistoso: duración de cada embestida, lo que retroceden (px) y cuántas se dan. */
  buttCycle: 1.3,
  buttBack: 15,
  butts: 4,
  /** Segundos que el primero en llegar espera al otro. */
  buttWait: 7,
  /** Cobijo bajo la lluvia, comida en el comedero y vuelo en círculo (segundos; px/s y radio en px). */
  shelterSeconds: 9,
  grazeSeconds: 6,
  circleSeconds: 14,
  circleSpeed: 46,
  circleRadius: 112,
  circleMinRadius: 34,
  /** Al empezar a llover, los recintos con crías buscan cobijo entre estos segundos. */
  rainMin: 1.5,
  rainMax: 5,
} as const

/**
 * Plano del Santuario (px): Laboratorio y plaza de entrada, Reserva terrestre, plaza central, Gran Aviario,
 * túnel, Oceanario y mirador. Un recinto por especie, a la medida de su largo real.
 */
export const PARK_MAP = {
  /** Laboratorio (600) y Despensa (124). */
  lab: 724,
  /** Plaza de entrada, y lo que crece con el Centro de Visitantes (Nv. 3) y el Museo. */
  entrance: { base: 216, centre: 332, museum: 416, minerals: 290 },
  /** Ancho de un recinto: fijo + factor · √(largo real en metros), para que a cada animal le sobre sitio. */
  land: { base: 370, perRoot: 124 },
  aviary: { base: 400, perRoot: 112 },
  lagoon: { base: 380, perRoot: 128 },
  /** Los semiacuáticos necesitan sitio para la poza. */
  amphibious: 110,
  /** Tramos de paso: sendero, jardín, istmo de roca, plaza central, invernadero y túnel del Oceanario. */
  trail: 72,
  garden: 110,
  isthmus: 96,
  plaza: { base: 440, stall: 142, honour: 256, viewpoint: 176 },
  glasshouse: 430,
  tunnel: 440,
  /** (L4·62) Guardería, y (L4·64) los dos edificios de los últimos niveles, antes del puerto. */
  nursery: 840,
  genomics: 520,
  heritage: 460,
  /** (L4·71) Centro de I+D (76 m) y (L4·72) Muelle de Suministros, que cierra el parque. */
  rnd: 690,
  wharf: 500,
  /** Puerto del final (las casetas ocupan `huts`), y lo que crece con la estación (Nv. 4) y el aeródromo (Nv. 5). */
  end: { base: 572, huts: 130, tower: 150, heliport: 270 },
} as const

/** (L4·49) Fundido entre Expedición, Parque, Safari y biomas (segundos). */
export const SCENE_FADE = 0.3
/** Fundido de lo que va delante del paisaje cuando cambia la luz del día (s). */
export const LIGHT_FADE = 0.9

/** (L4·50) Indicadores del decorado: faro del Laboratorio (giro en rad/s y halo en px) y pilotos de la Despensa. */
export const INDICATORS = {
  beaconTurn: 1.5,
  beaconHalo: 19,
  /** Fracción de existencias por debajo de la cual el piloto pasa a ámbar, y a rojo. */
  supplyLow: 0.25,
  supplyOut: 0.05,
} as const

/** Cámara del Parque: avanza despacio hacia la derecha; se puede mover, parar o llevar a cualquier punto. */
export const PARK_CAM = {
  /** Paseo (px/s): a 30 FPS, un píxel exacto cada cinco fotogramas. */
  drift: 6,
  /** Se detiene (s) delante de cada recinto y de la plaza, y frena y arranca en estos px. */
  linger: 14,
  soften: 14,
  /** Espera (s) al empezar, tras moverla a mano, tras enfocar una especie y al llegar al final. */
  first: 8,
  manualHold: 14,
  focusHold: 90,
  rest: 14,
  /** Viajes: velocidad (px/s) y duración mínima y máxima (s). */
  speed: 190,
  minGlide: 1.2,
  maxGlide: 5,
  /** Velocidad (px/s) al mantener pulsada una flecha, y cuánto tarda en alcanzarla (s). */
  run: 260,
  ease: 0.45,
  /** Una pulsación de flecha recorre esta parte de la pantalla. */
  stride: 0.4,
  /** Más de tantas pantallas de distancia: funde y aparece a `approach` px del destino. */
  jump: 1.4,
  approach: 60,
  fade: 0.9,
  /** Solo se mueven los animales a menos de tantas pantallas de la vista. */
  live: 0.4,
} as const

/**
 * (L5·33) Gestos de vínculo de cada familia: lo que tarda en llegar quien cuida (s) y desde dónde (px), cuándo salen los
 * corazones y cuándo se marcha. `rest`: altura (px) a la que ofrece la percha a los que vuelan, según su talla.
 */
export const GESTURE = {
  come: 1.5,
  walk: 46,
  hearts: 5,
  go: 6.9,
  /** Con los que vuelan: cuándo está la percha en alto (s) y desde cuántos px bajan a ella. */
  offer: 1.7,
  glide: 40,
  /** Cuánto baja (px) el suelo donde pisa respecto del de los animales: trabaja por delante. */
  front: 5,
  rest: { small: 58, medium: 64, large: 74, huge: 80 },
} as const

/** Vida dentro de cada recinto. */
export const DISTRICTS = {
  /** Lo que tardan en recogerse en su refugio (o en volver a salir) los demás del recinto si uno se escapa (s). */
  tuckSeconds: 1.1,
  /** Los animales van en un plano medio, entre el público y el primer término: todos a esta escala. */
  scale: 0.8,
  /** Media anchura y alto aproximados del animal por talla (ya a escala): nadie asoma por el borde de su recinto. */
  halfW: { small: 21, medium: 46, large: 55, huge: 60 },
  landHalf: { small: 38, medium: 56, large: 72, huge: 84 },
  bodyH: { small: 34, medium: 36, large: 46, huge: 47 },
  /** Distancia del enriquecimiento al borde derecho del recinto. */
  enrich: 40,
  /** Adultos que se dibujan por recinto (el resto cuenta igual para los fondos). */
  shown: { small: 3, medium: 3, large: 2, huge: 2 },
  /** Lo mismo en el Gran Aviario: con las alas abiertas ocupan el doble. */
  aloft: { small: 3, medium: 3, large: 2, huge: 1 },
  /** Espacio que guardan entre sí dos adultos (veces su media anchura): de tierra, semiacuáticos y grandes nadadores. */
  room: { land: 1.8, shore: 1.9, water: 2.2 },
  /** Oceanario: superficie, fondo y ancho de las rocas de cada orilla. */
  surface: 58,
  bed: 133,
  shore: 24,
  /** Gran Aviario: techo de vuelo, suelo y ancho del pie de las columnas. */
  ceiling: 19,
  floor: 122,
  mast: 10,
  /** Cambio de altura o de profundidad por segundo (fracción del espacio libre). */
  drift: 0.09,
  /** Posaderos del aviario [fracción del ancho, y de los pies]: altos para los pequeños y bajos para los grandes. */
  highPerches: [[0.13, 66], [0.3, 78], [0.52, 58], [0.71, 74], [0.88, 64]],
  lowPerches: [[0.24, 112], [0.62, 106], [0.82, 114]],
  glide: 52,
  settle: 0.9,
  /**
   * Un aviario sin nadie en el aire no parece un aviario: antes de volver a posarse vuelan al menos `minAir`
   * segundos, descansan un rato corto y siempre queda alguien volando. Un ejemplar solo descansa `lone` s.
   */
  minAir: 16,
  restMin: 6,
  restMax: 10,
  nightRestMin: 9,
  nightRestMax: 14,
  lone: 5,
  perchChance: 0.4,
  /** Salto: avance (px/s) y cuánto asoma sobre el agua (px desde la superficie al centro del cuerpo). */
  leapSpeed: 62,
  leapRise: 24,
  splashSeconds: 0.9,
  /** Público en pie tras un salto (s) y función del Oceanario: cada cuánto, cuánto dura y pausa entre saltos. */
  cheer: 3,
  showEvery: 60,
  showFirst: 12,
  showSeconds: 17,
  showGap: 2.4,
} as const

/**
 * (L5·37) Pradera Mixta: atractivo extra de las dos especies («Ecosistema Vivo»), cuántas caben en el parque, parte del ancho de
 * la menor que se suma al de la mayor, y los encuentros entre las dos: parte de los saludos que son dentro, distancia a la que se
 * buscan (parte del ancho del recinto) y parte de su medio cuerpo que las separa al encontrarse.
 */
export const MEADOW = { appeal: 0.1, max: 4, extra: 0.55, mingleShare: 0.6, reach: 0.55, nose: 1.02 } as const

/**
 * (L5·38) Bancos de peces y amonitas del Oceanario: cuántos van en cada uno, lo que ocupa [ancho, alto] (px), ritmo de la
 * ruta (rad/s) y de las amonitas, hondura de cada banco (0 superficie, 1 fondo), y cómo se abren: medio cuerpo del nadador
 * (veces su alto), px de cortesía alrededor, tamaño del hueco (0–1) y rapidez con la que se apartan y vuelven (1/s, con tope en px/s).
 */
export const SHOAL = {
  members: { silver: 12, reef: 7, ammonite: 5, lantern: 10 },
  spread: { silver: [30, 11], reef: [26, 10], ammonite: [44, 14], lantern: [32, 13] },
  rate: 0.05,
  drift: 0.45,
  depth: [0.3, 0.74, 0.56],
  margin: 46,
  body: 1.75,
  reach: 24,
  gap: 0.76,
  ease: 3.2,
  dash: 62,
} as const

/** Vuelo por talla: fotogramas de aleteo por segundo, aletazos seguidos y segundos de planeo con las alas abiertas. */
export const WINGBEAT = {
  small: { fps: 9, beats: 4, glide: 0.6 },
  medium: { fps: 7, beats: 3, glide: 2.2 },
  large: { fps: 6, beats: 2, glide: 3.8 },
  huge: { fps: 6, beats: 2, glide: 4.2 },
  /** Fotogramas de un aletazo y cuál lleva las alas horizontales. */
  frames: 6,
  level: 1,
} as const

/** (L4·38) Recintos mixtos de los semiacuáticos: orilla de piedra a la izquierda y poza a la derecha. */
export const AMPHIBIAN = {
  /** Parte del recinto que es orilla (el resto es poza). */
  shore: 0.4,
  /** Distancia (px) en la que el fondo baja de la orilla a lo hondo. */
  bank: 30,
  /** Cuánto se hunde (px) al vadear lo hondo y al bucear del todo. */
  sink: 14,
  dive: 13,
  /** Superficie del agua sobre el suelo (px). */
  surface: 7,
  diveChance: 0.55,
  diveSeconds: 6,
  /** Segundos que tarda en sumergirse o salir. */
  diveEase: 1.1,
  /** Safari: segundos en tierra y en el agua, y lo que tarda en pasar de un sitio a otro. */
  safariStay: 7,
  safariMove: 6,
  /** Safari: ancho de la poza de cada recinto (al lado del mar), sitio de descanso en la orilla y distancia a lo hondo. */
  safariPool: 250,
  safariHomes: [352, 1052],
  safariReach: 210,
} as const

// ---------------------------------------------------------------- combate automático por oleadas

/**
 * Contención ofensiva no sangrienta: dardos tranquilizantes, bastón de choque, pulsos sónicos,
 * drones criogénicos y arpones con red. «Someter» = el dinosaurio queda dormido y se le extrae ADN.
 */
/**
 * (L4·41) Ataques telegrafiados. Segundos: aviso normal, salida hasta el equipo y lo que levanta el golpe;
 * `charged` y `bigFx` agrandan los cargados. `clear` = hueco mínimo con el equipo (px) y `rise` = lo que
 * gana de altura un volador antes de zambullirse.
 * Cada ataque: avance máximo, salto y retroceso al prepararse (px) y segundos de recogida.
 */
export const STRIKE = {
  wind: 0.44,
  /** s que tarda en dar la espalda para un coletazo. */
  spin: 0.26,
  rush: 0.15,
  fx: 0.42,
  charged: 1.35,
  bigFx: 1.4,
  clear: 12,
  rise: 12,
  move: {
    bite: { dist: 34, hop: 2, back: 5, recover: 0.36 },
    snap: { dist: 38, hop: 0, back: 6, recover: 0.38 },
    leap: { dist: 52, hop: 20, back: 6, recover: 0.42 },
    stomp: { dist: 26, hop: 0, back: 3, recover: 0.4 },
    butt: { dist: 46, hop: 0, back: 7, recover: 0.42 },
    claw: { dist: 28, hop: 0, back: 4, recover: 0.38 },
    kick: { dist: 34, hop: 5, back: 4, recover: 0.36 },
    charge: { dist: 58, hop: 0, back: 9, recover: 0.46 },
    tail: { dist: 26, hop: 0, back: 2, recover: 0.5 },
    dive: { dist: 110, hop: 0, back: 10, recover: 0.95 },
    wave: { dist: 44, hop: 0, back: 7, recover: 0.4 },
  },
} as const

/**
 * (Extra·6) Destello del impacto recibido: suave, se apaga solo y deja una pausa mínima entre uno y otro. Con seis
 * especialistas atacando a la vez, un destello por golpe tapaba el dibujo del animal y parpadeaba sin parar.
 */
export const HIT_FLASH = { seconds: 0.13, gap: 0.6, alpha: 0.42 } as const

export const COMBAT = {
  /** Oleadas por nivel: 1–5 salvajes, la 6 es el Jefe Apex. */
  waves: 6,
  /** Dinosaurios por oleada normal: base + 1 cada `enemiesPerLevels` niveles, hasta `enemiesMax`. */
  enemiesBase: 2,
  enemiesPerLevels: 3,
  enemiesMax: 4,
  /** Transición (s) entre dinosaurios y recuperación de HP del escuadrón entre oleadas. */
  transition: 2.4,
  waveHeal: 0.25,
  // Escuadrón: estadísticas base.
  baseHp: 210,
  hpPerLevel: 0.1,
  hpPerOutfit: 0.06,
  baseAtk: 6,
  atkPerLevel: 0.12,
  atkPerGear: 0.09,
  baseDef: 0.05,
  defPerOutfit: 0.02,
  baseCrit: 0.05,
  critPerGadget: 0.008,
  critMult: 1.5,
  apsPerGadget: 0.02,
  leaderBonus: 0.25,
  // Roles: [multiplicador de daño, ataques por segundo].
  role: {
    tracker: [1, 1.4],
    vet: [0.4, 0.8],
    photographer: [0.5, 0.7],
    paleontologist: [0.8, 0.6],
    ranger: [0.55, 0.8],
    engineer: [0.5, 0.8],
  } as Readonly<Record<'tracker' | 'vet' | 'photographer' | 'paleontologist' | 'ranger' | 'engineer', readonly [number, number]>>,
  /** (F5·38) Perímetro Seguro: 15 s con −50 % de daño recibido. */
  perimeterSeconds: 15,
  perimeterReduce: 0.5,
  /** Explorador: aturdimiento (s) en críticos. */
  stunOnCrit: 0.6,
  /** Veterinario: cura % de HP cada N s y sedante (-15 % ATK/DEF del objetivo durante N s). */
  vetHeal: 0.06,
  vetHealEvery: 5,
  sedate: 0.15,
  sedateSeconds: 4,
  /** Fotógrafo: flash de punto débil (+crítico del grupo) cada N s y fondos extra al someter. */
  weakSpotEvery: 6,
  weakSpotSeconds: 4,
  weakSpotCrit: 0.2,
  photoFunds: 0.25,
  /** Paleontólogo: salpicadura al siguiente en la cola y ADN extra por baja. */
  splash: 0.35,
  paleoDna: 0.25,
  // Energía compartida y Definitivas.
  energyMax: 100,
  energyPerHit: 1.6,
  energyPerPulse: 1,
  ultNetDamage: 6,
  ultNetStun: 2,
  ultHeal: 0.35,
  ultShield: 0.2,
  ultShieldSeconds: 6,
  ultStrobeSeconds: 5,
  ultStrobeFunds: 1.5,
  ultQuakeDamage: 4,
  // Enemigos.
  enemyHp: 40,
  enemyAtk: 4,
  enemyAttackEvery: 1.6,
  rarityHp: [1, 1.3, 1.7, 2.3] as readonly number[],
  rarityAtk: [1, 1.1, 1.25, 1.5] as readonly number[],
  /** Élite / Alfa: probabilidad por oleada (3, 4, 5) y multiplicadores. */
  eliteChance: [0, 0, 0.15, 0.25, 0.35] as readonly number[],
  eliteHp: 2.2,
  eliteAtk: 1.4,
  eliteScale: 1.15,
  eliteFunds: 2.5,
  eliteDna: 2,
  /** Jefe Apex que no está entre los seis principales (`CORE_APEX_BOSSES`). */
  bossHp: 5.5,
  bossAtk: 1.8,
  bossScale: 1.25,
  bossChargeEvery: 7,
  bossChargeTime: 0.85,
  bossChargeMult: 3,
  // Avance y derrota.
  regroupSeconds: 3,
  bossFailsToLevelDown: 2,
  /** Victorias contra el Jefe Apex necesarias para subir de nivel (Dominio del nivel). */
  clearsToAdvance: 3,
  /** Clic de impulso: +50 % velocidad de ataque. */
  boostSeconds: 3,
  boostAps: 0.5,
  boostCooldown: 6,
  boostDamage: 1.5,
  // Recompensas por baja.
  fundsBase: 8,
  dnaBase: 1,
  xpBase: 6,
  /** Afijos de Élite. */
  armoredDef: 0.3,
  frenzyAtk: 0.5,
  regenPerSecond: 0.02,
  currentShield: 0.3,
} as const

/** (Extra·2) Cansancio: tras `after` s de forcejeo el dinosaurio deja de regenerarse y cede cada vez más (hasta +`max` de daño). */
export const FATIGUE = {
  after: 40,
  perSecond: 0.025,
  max: 1.5,
} as const

/**
 * (Extra·2) Avance inteligente: se sube de nivel cuando el escuadrón puede con el siguiente a buen ritmo, no solo
 * por acumular victorias. Los segundos son los previstos con el daño base (las Definitivas los acortan bastante).
 */
export const ADVANCE = {
  /** Dinosaurio salvaje medio y Jefe Apex del nivel siguiente. */
  killSeconds: 9,
  bossSeconds: 110,
  /** Fracción del Poder Recomendado que hay que tener. */
  minPower: 0.6,
  /** Tras bajar de nivel por fallar el Hito Apex, no se vuelve a intentar hasta tener esto por el Poder de entonces. */
  learn: 1.15,
  /** Si el siguiente nivel pide menos de esta fracción, basta una victoria para subir. */
  easy: 0.4,
  /** Un combate más largo que esto (salvaje / Jefe) acaba en repliegue táctico. */
  retreatSeconds: 75,
  retreatBossSeconds: 210,
} as const

// ======================================================================= Balance definitivo

/**
 * Curva de dificultad. Hasta `softenStartLevel` cada nivel multiplica vida y ataque por la tasa temprana; desde el
 * siguiente, por la tardía: el final del juego sigue siendo más duro, pero sin volverse un muro.
 */
export const DIFFICULTY_CURVE = {
  hpPerLevel: 1.38,
  atkPerLevel: 1.24,
  softenStartLevel: 20,
  hpPerLevelLate: 1.3,
  atkPerLevelLate: 1.19,
  /** Escudo periódico de los Jefes Apex: fracción de su vida, lo que crece por nivel, su tope y cada cuántos s vuelve. */
  bossShieldStartLevel: 4,
  bossShieldBasePct: 0.15,
  bossShieldPerLevel: 0.015,
  bossShieldCapPct: 0.35,
  bossShieldEverySec: 9,
  /** Margen del Poder Recomendado sobre el estrictamente necesario contra el Jefe. */
  powerMargin: 1.2,
} as const

/** Multiplicador de vida, ataque y botín de cada isla. */
export const BIOME_DIFFICULTY: Readonly<Record<string, number>> = {
  // Principales.
  fern_valley: 1,
  amber_canyon: 1.7,
  coral_lagoon: 2.6,
  tar_marsh: 3.4,
  frost_plateau: 4.4,
  ash_peaks: 5.6,
  // Exteriores y final del juego.
  geothermal_rift: 7.2,
  ochre_dunes: 8.4,
  primordial_canopy: 10.2,
  magnolia_vale: 12.5,
  permian_basin: 15.5,
  mirror_salt: 19,
  // Las dos últimas en llegar, entre las que ya estaban.
  golden_grove: 6.4,
  twilight_deep: 11.3,
}

/** Dureza de una isla (1 si no se conoce). */
export function biomeDifficulty(biomeId: string): number {
  return BIOME_DIFFICULTY[biomeId] ?? 1
}

/** Crecimiento acumulado desde el nivel 1 con el tramo suavizado. Admite niveles con decimales (es continuo). */
function growth(level: number, early: number, late: number): number {
  const soft = DIFFICULTY_CURVE.softenStartLevel
  return Math.pow(early, Math.min(Math.max(1, level), soft) - 1) * Math.pow(late, Math.max(0, level - soft))
}

/** Vida de un enemigo de ese nivel respecto al nivel 1 (sin la isla). No asigna: vale para cualquier bucle. */
export function levelHp(level: number): number {
  return growth(level, DIFFICULTY_CURVE.hpPerLevel, DIFFICULTY_CURVE.hpPerLevelLate)
}

/** Ataque de un enemigo de ese nivel respecto al nivel 1 (sin la isla). */
export function levelAtk(level: number): number {
  return growth(level, DIFFICULTY_CURVE.atkPerLevel, DIFFICULTY_CURVE.atkPerLevelLate)
}

/** Multiplicadores de vida y ataque de un enemigo según su nivel y su isla. */
export function levelMultipliers(level: number, biomeId: string): { hp: number; atk: number } {
  const b = biomeDifficulty(biomeId)
  return { hp: levelHp(level) * b, atk: levelAtk(level) * b }
}

/** Escudo periódico de un Jefe Apex de ese nivel (fracción de su vida; 0 = aún no lo levanta). */
export function bossShieldPct(level: number): number {
  const c = DIFFICULTY_CURVE
  return level < c.bossShieldStartLevel ? 0 : Math.min(c.bossShieldCapPct, c.bossShieldBasePct + c.bossShieldPerLevel * (level - c.bossShieldStartLevel))
}

/**
 * Emergencias de contención del Parque: de vez en cuando un animal se salta la cerca y el escuadrón lo seda con el
 * motor de combate de siempre. Se resuelven solas y nunca se pierde nada: si el equipo cae, acuden drones de respaldo.
 */
export const CONTAINMENT_EMERGENCY = {
  minParkLevel: 2,
  /** Segundos de juego activo entre dos emergencias. */
  cooldown: { min: 14 * 60, max: 22 * 60 },
  /** Cumplida la espera, probabilidad por segundo (× los multiplicadores del recinto y del clima). */
  chancePerSecond: 1 / 90,
  /** Peso al elegir quién se escapa: carnívoros y grandes terópodos, recintos descontentos y cercas cortas. */
  weight: { carnivore: 3, bigTheropod: 2, unhappy: 2, weakFence: 2 },
  unhappyBelow: 75,
  mult: { storm: 1.8, lowWelfare: 1.6, weakFence: 1.5 },
  lowWelfare: 70,
  /** Simulacro a mano: espera (s), y la parte de los Fondos y la experiencia que da. */
  drill: { cooldown: 5 * 60, rewards: 0.25 },
  /** Aviso y llegada del equipo, drones de respaldo, sedación y vuelta al recinto (s). */
  alertSeconds: 2.4,
  /** Ruge un momento junto a la cerca rota antes de echar a andar (s). */
  roarSeconds: 0.55,
  droneSeconds: 3,
  sedateSeconds: 1.6,
  returnSeconds: 2.6,
  /** Puesta en escena (px): el animal planta cara un poco a la derecha del centro del recinto, y el equipo, delante. */
  stage: { ahead: 92, gap: 58, run: 240, spacing: 42, warnPad: 18, breach: 124, breachPad: 76 },
  /** Nivel del animal: el del Parque por esto, o el de la expedición si es mayor. */
  levelPerParkLevel: 1.5,
  /** Vida y ataque respecto a un salvaje de su nivel (`levelMultipliers`). */
  hpMult: 5,
  atkMult: 1.5,
  /** La vida se ajusta para que el escuadrón tarde entre estos segundos (con su daño previsto × `pace` por las Definitivas). */
  fight: { min: 23, max: 31, pace: 1.3 },
  /** Y el ataque, para que se lleve al menos esta parte del Aguante, y nunca más de esta otra, en `span` segundos. */
  threat: { min: 1.7, max: 2.6, span: 26 },
  /** Escudo de Adrenalina de las especies raras y legendarias: parte de su vida, y a qué vida lo vuelve a levantar (una vez). */
  adrenaline: { rare: 0.12, legendary: 0.2, again: 0.45, share: 0.6 },
  /** Embate o rugido telegrafiado: cada cuánto, aviso, golpe y lo que frena el rugido al equipo (s). */
  charge: { first: 4, every: 6.5, warn: 0.85, ram: 2.6, roar: 1.3, roarSlow: 2.5 },
  /** Bloquearlo lo deja aturdido (s) y da Adrenalina al equipo. */
  parryStun: 1.4,
  /** Cansancio: pasado este tiempo cede cada vez más; y pasado el límite, acuden los drones. */
  tired: { after: 34, perSecond: 0.06, max: 3, limit: 75 },
  /** Fondos de Seguridad: fijo por nivel del Parque + minutos de ingresos. Con drones de respaldo, solo la parte `backup`. */
  funds: { base: 240, perLevel: 0.6, minutes: 3, backup: 0.4 },
  xp: { base: 40, perLevel: 9 },
  goodwill: { contained: 3, backup: 1 },
  /** Participar a mano (parar el embate o apoyar en el animal): más Fondos y ADN de su especie. */
  manual: { funds: 0.35, dna: [4, 6, 9, 14] as readonly number[] },
  /** Perímetro Reforzado: bienestar del recinto reparado y segundos que dura. */
  reinforced: { welfare: 15, seconds: 10 * 60 },
} as const

/** (L5·24) Herramienta de contención según el fugado: cuándo sale por primera vez, lo que dura y la espera hasta la siguiente (s). */
export const CONTAINMENT_RIG = {
  first: { net: 2.6, buoy: 2.2, barrier: 0, lure: 3 },
  seconds: { net: 3.2, buoy: 6, barrier: 2.4, lure: 3.4 },
  every: { net: 9, buoy: 6.5, barrier: 16, lure: 11 },
  /** Bajo la red los dardos entran mejor, y lo que baja (px). */
  netYield: 1.35,
  netDrop: 15,
  /** Con la boya cantando, el ritmo al que ataca. */
  buoyPace: 0.55,
  /** Lo que la barrera deja pasar de una embestida, y lo que lo aturde rebotar (s). */
  barrierThrough: 0.2,
  bounceStun: 1.5,
  /** Aguante que recupera el equipo mientras come. */
  lureRest: 0.06,
  /** No sale a medio golpe: s desde el último y hasta el siguiente. */
  settle: 0.7,
  brace: 0.45,
  /** Dónde flota la boya y dónde se posa el cebo (px desde el costado del animal hacia el equipo). */
  at: { buoy: 10, lure: 12 },
  /** Lo que tardan en desplegarse y en recogerse (s). */
  raise: 0.4,
  fold: 0.5,
} as const

/** (L5·25) Protocolos de respuesta: ritmo de la contención, bienestar con el que vuelve y ADN del fugado. */
export const PROTOCOL = { swiftPace: 1.2, gentleWelfare: 25, studyDna: 1.4 } as const

/** Mecánica propia de cada Jefe Apex principal. */
export type ApexMechanic = 'regen' | 'roar_slow' | 'current_shield' | 'spore_cloud' | 'glacial_frenzy' | 'volcanic_bleed'

export interface CoreApexBoss {
  readonly speciesId: string
  /** Vida, ataque y golpe cargado respecto a un salvaje de su especie y nivel. */
  readonly hpMult: number
  readonly atkMult: number
  readonly chargeMult: number
  /** Segundos de aviso del golpe cargado (la ventana para bloquearlo). */
  readonly telegraphSec: number
  /** Fracción de vida a la que se desata y lo que crece su ataque. */
  readonly enragedThreshold: number
  readonly enragedAtkMult: number
  /** Bajas de su especie que cuenta vencerlo. */
  readonly defeatCredit: number
  readonly mechanic: ApexMechanic
}

const APEX_COMMON = { telegraphSec: 0.85, enragedThreshold: 0.5, enragedAtkMult: 1.25, defeatCredit: 25 } as const

/** Los seis Jefes Apex principales, uno por isla (los demás de su rotación usan los valores de `COMBAT`). */
export const CORE_APEX_BOSSES = {
  fern_valley: { speciesId: 'spinosaurus', hpMult: 5.5, atkMult: 1.75, chargeMult: 2.8, ...APEX_COMMON, mechanic: 'regen' },
  amber_canyon: { speciesId: 'trex', hpMult: 5.8, atkMult: 1.9, chargeMult: 3.2, ...APEX_COMMON, mechanic: 'roar_slow' },
  coral_lagoon: { speciesId: 'mosasaurus', hpMult: 5.6, atkMult: 1.8, chargeMult: 3, ...APEX_COMMON, mechanic: 'current_shield' },
  tar_marsh: { speciesId: 'suchomimus', hpMult: 5.4, atkMult: 1.85, chargeMult: 2.9, ...APEX_COMMON, mechanic: 'spore_cloud' },
  frost_plateau: { speciesId: 'yutyrannus', hpMult: 5.7, atkMult: 1.95, chargeMult: 3.1, ...APEX_COMMON, mechanic: 'glacial_frenzy' },
  ash_peaks: { speciesId: 'carcharodontosaurus', hpMult: 6.2, atkMult: 2.05, chargeMult: 3.4, ...APEX_COMMON, mechanic: 'volcanic_bleed' },
} as const satisfies Readonly<Record<string, CoreApexBoss>>

/** Números de cada mecánica (fracciones y segundos). */
export const APEX_MECHANICS = {
  /** Al desatarse, una vez por combate. Sedado durante la ventana rinde la mitad; la Sedación Profunda la corta. */
  regen: { perSecond: 0.02, seconds: 5, sedated: 0.5 },
  /** Rugido: frena los ataques del escuadrón. */
  roar_slow: { every: 12, seconds: 3, aps: 0.15 },
  /** Escudo de Corriente (la penetración de escudo lo atraviesa). */
  current_shield: { every: 9, shield: 0.22 },
  /** Nube de esporas: la limpia una cura del Veterinario o el Perímetro Seguro del Guardabosques. */
  spore_cloud: { every: 8, seconds: 4, aps: 0.25 },
  /** Frenesí Glacial: más ataque cada vez, hasta su tope. */
  glacial_frenzy: { every: 10, atk: 0.05, max: 0.3 },
  /** Sangrado tras el golpe cargado, si no se bloquea. */
  volcanic_bleed: { perSecond: 0.03, seconds: 4 },
} as const

/** Las seis estaciones de un nivel de expedición, en su orden. */
export type FieldStationType = 'excavation' | 'safari' | 'rescue' | 'apex_milestone'

/**
 * Estaciones de campo de la expedición. Usan las mismas cuentas que el combate (`DIFFICULTY_CURVE`, `COMBAT`,
 * `CORE_APEX_BOSSES`): el «daño» es trabajo hecho y los «golpes», el desgaste del entorno. Nadie ataca a un animal.
 */
export const FIELD_STATIONS = {
  cycle: ['excavation', 'safari', 'excavation', 'safari', 'rescue', 'apex_milestone'] as readonly FieldStationType[],
  /** Eficacia de un especialista en la estación que domina. */
  focus: 1.2,
  focusOf: {
    excavation: ['paleontologist'],
    safari: ['photographer'],
    rescue: ['vet'],
    apex_milestone: ['tracker', 'ranger', 'engineer'],
  } as Readonly<Record<FieldStationType, readonly string[]>>,
  /** Excavación: ADN extra, probabilidad de que salga una esquirla de ámbar y veta dorada (se puede tocar). */
  digDna: 1.35,
  digShard: 0.12,
  /** (L5·21) Integridad de la roca en la que se pasa a la segunda capa y a la del fósil (ahí asoma la silueta del hallazgo). */
  layers: [0.7, 0.4] as readonly [number, number],
  vein: { chance: 0.45, first: [1.2, 3.2] as readonly [number, number], seconds: 4.5, extract: 0.15, amber: 2 },
  /** Safari: fondos extra, estrellas mínimas de la foto con pose y s que dura la pose especial. */
  safariFunds: 1.35,
  poseStars: 2,
  poseSeconds: 1.6,
  /** Rutina natural de un animal que se deja fotografiar: probabilidad de pasear, comer y rugir (o saltar). */
  routine: { walk: 0.3, eat: 0.32, roar: 0.2 },
  roam: 26,
  roamSpeed: 15,
  /**
   * Los animales son salvajes: a una manada se la estudia a escondidas. Px que se deja de más hasta ella (todos a partir de
   * `room[1]` px de escena, ninguno por debajo de `room[0]`), hueco entre el animal y la mata más cercana, separación entre
   * matas y cuántas hay antes de llegar y, en total, como mucho. Cada `look` s (al llegar, a los `first`) un
   * animal levanta la cabeza y mira hacia el equipo durante `stare` s.
   */
  wild: {
    gap: 64, room: [420, 1000] as readonly [number, number], near: 42, step: 90, back: 3, max: 8,
    first: [0.4, 1.6] as readonly [number, number], look: [10, 16] as readonly [number, number], stare: [1.6, 2.6] as readonly [number, number],
  },
  /** Despedida de cada estación (s): el fósil sale a la luz, el animal se marcha tranquilo. */
  outro: { excavation: 0.75, safari: 0.9, rescue: 1.1, apex_milestone: 1.4 } as Readonly<Record<FieldStationType, number>>,
  /** Distancia (px) del líder al centro del yacimiento, normal y colosal. */
  digGap: 78,
  colossalGap: 122,
  /**
   * Los yacimientos de una tanda están repartidos por la escena y la cámara no se mueve mientras se trabaja en ellos:
   * separación, lo que avanza el suelo al llegar a una tanda nueva en una incursión (en la isla manda `JOURNEY`) y margen
   * que se deja a la derecha (px).
   */
  siteGap: 150,
  siteEntry: 200,
  siteMargin: 110,
  /** s entre un yacimiento y el siguiente de la misma tanda: la cámara no se mueve, así que basta un respiro. */
  siteNext: 1,
  /** s que tarda en cubrirse lo ya excavado cuando se levanta el campamento y el equipo se aleja. */
  dugFade: 4.5,
  /** Zona de clic del yacimiento (px). */
  digBox: { w: 92, h: 60 },
  colossalBox: { w: 196, h: 86 },
  /** Cuánto crece la zona de clic, hacia arriba y hacia el equipo, mientras se avisa de una ráfaga (px). */
  warnPad: 22,
} as const

/**
 * Giro de animales y paseantes: s que tarda un animal (más cuanto más largo, por px), los de los paseantes de 16 px
 * (`small`) y los s sin verse a partir de los que alguien reaparece ya vuelto.
 */
export const TURNING = { base: 0.55, perPx: 0.0036, small: 0.36, forget: 0.3 } as const

/**
 * El equipo suelto por la escena (`CrewStage`): velocidades reales a escala (35 px = 1 m), en px/s. Solo es puesta en
 * escena: no cambia el ritmo de trabajo ni el aguante.
 */
export const CREW_STAGE = {
  /** Pasean a 1,1 m/s, cargados algo menos; solo trotan en la Arena, en una emergencia o si la marcha pasa de `hurry`. */
  walk: 38,
  carry: 30,
  run: 92,
  hurry: 72,
  runOn: 78,
  runOff: 68,
  /** Paso de marcha: lo más que apura quien se ha quedado atrás; lejos de su sitio (`brisk` px) también se aviva el paso. */
  hike: 72,
  stride: 52,
  brisk: 120,
  hikeOn: 42,
  hikeOff: 39,
  /** Px que recorre una vuelta completa del paso, paseando y de marcha. */
  gait: { walk: 36, hike: 46 },
  /** De marcha: px/s que uno se adelanta o se rezaga respecto del grupo, y px que busca el sitio siguiente. */
  drift: 15,
  wander: [-20, 170] as readonly [number, number],
  wanderEvery: [3.5, 7.5] as readonly [number, number],
  /** Paradas en ruta: cuántas a la vez y camino (px) que debe quedar para hacer una. */
  halts: 2,
  /** Cuántos se paran a la vez ante un paraje y desde qué distancia se acercan (px). */
  sights: 3,
  sightReach: 150,
  haltRoom: 220,
  settleStep: 24,
  /** Px del pie de una escalera a los que ya se pisa el primer peldaño. */
  rung: 4,
  /** Ante una especie sociable: px en los que se reparte la gente, contando desde ella. */
  meet: 250,
  /** Fondo (px) al que se pone, como poco, quien quede a la altura de un animal que se ha arrimado: detrás, para no taparlo. */
  shy: 3,
  /** Cuánto más «cuesta» volver sobre los propios pasos con el grupo en marcha. */
  backtrack: 5,
  /** De viaje: a cuántos px de la puerta se sube, lo que se retrasa cada uno en echar a andar y s entre uno y otro al bajar. */
  board: 9,
  boardLag: 1.1,
  /** …y si hay que salir corriendo. */
  rushLag: 0.35,
  alight: 0.75,
  doorStep: 12,
  /** Lo más que se espera a quien se ha quedado lejos (s). */
  boardWait: 9,
  /** Los últimos px de la marcha: cada cual se va ya hacia lo que quiere mirar. */
  fanOut: 130,
  /** Hasta dónde se reparte la gente de marcha (parte del ancho). */
  marchFar: 0.62,
  /** Por debajo de esta velocidad (px/s) están quietos. */
  still: 4,
  /** s que tarda alguien en darse la vuelta: primero gira y luego echa a andar. */
  turn: 0.44,
  accel: 90,
  accelGuard: 260,
  brake: 60,
  /** Fondo de la escena: px que suben o bajan los pies, y por dónde se cruza por detrás o por delante de algo. */
  back: -7,
  front: 4,
  depthSpeed: 9,
  /** s que se toma cada uno, como mucho, antes de ponerse con otra cosa. */
  lag: 1.8,
  /** Distancia mínima entre dos personas: en planos distintos y en el mismo (px). */
  apart: 26,
  apartNear: 40,
  /** Sitio de carga del vehículo, desde su punto de referencia, y lo que se deja libre a su lado (px). */
  truck: -118,
  aisle: 40,
  /** Hueco alrededor de lo que se está estudiando, y lo más lejos que alguien se va a por un sitio (px). */
  keepOff: 12,
  /** …ni delante de la torreta desplegada. */
  apartPost: 36,
  reach: 330,
  /** Lo más lejos que se lleva una caja o se va a charlar. */
  haul: 230,
  /** Por el campo: hasta dónde se busca el sitio siguiente, por detrás y por delante (px). */
  stroll: [-70, 300] as readonly [number, number],
  /** Gente por yacimiento (y en uno colosal), y cuántos acuden cuando le toca a uno en el que no hay nadie. */
  crew: 2,
  crewBig: 4,
  call: 1,
  callBig: 3,
  callPatient: 3,
  callCub: 2,
  /** A un animal atrapado se acude desde más lejos (px), y cada cuánto se mira si lo han dejado solo (s). */
  reachPatient: 900,
  recall: 0.8,
  /** Parte de las veces en que se prefiere lo que hay que hacer aquí a pasear, dibujar el plano o sentarse. */
  onTask: 0.62,
  /** Al elegir tarea, px de paseo que «cuesta» saltarse el turno de otra y pararse a descansar o charlar. */
  turnCost: 22,
  restCost: 90,
  /** s que se respetan de una tarea recién empezada antes de llamar a alguien a otro sitio. */
  settle: 7,
  /** Lo que cansa se interrumpe cada tanto para secarse la frente (s). */
  breather: 3.8,
  breatherEvery: [9, 15] as readonly [number, number],
  /** Al charlar: distancia entre las dos personas (px) y lo que habla cada una (s). */
  talkGap: 44,
  talkTurn: 3,
  /** Alegría por lo de todos los días y por algo grande (s). */
  glad: 2.4,
  gladBig: 3,
  /** Paso atrás o adelante en guardia y cada cuánto se da (s). */
  guardStep: 9,
  guardEvery: [2.6, 6] as readonly [number, number],
  /**
   * Cerca de una manada: px/s que se anda agachado, a cuántos px de ella se agachan, desde dónde se llega a tiro de mata y
   * lo que se separan del centro de la mata los dos que caben. `eye`: s que tarda el más lento en darse cuenta de que los
   * miran, y en volver a moverse.
   */
  wild: { pace: 33, hush: 270, seek: 420, aside: 15, eye: [0.45, 1.3] as readonly [number, number] },
  /** Quienes rodean al animal: hueco hasta él y entre ellos (px). */
  flankGap: 46,
  flankStep: 34,
} as const

/**
 * «Tomar el mando» (`Command.ts`): el juego va solo, y quien quiera lleva a una persona con el teclado un rato, en la mina o en
 * un safari. No se gana ni más ni menos: un golpe vale lo que un clic y la foto, lo que la foto. A escala: 35 px = 1 m.
 */
export const COMMAND = {
  /** s sin tocar una tecla hasta que vuelve sola a lo suyo, y s antes de eso en los que se avisa. */
  idle: 20,
  warn: 6,
  /** s que se recuerda una pulsación: saltar o golpear un instante antes de poder también vale. */
  buffer: 0.14,
  /** Paso a pie (1,7 m/s) y agachado; lo que tarda en arrancar y en parar (px/s²) y cuántas veces más deprisa se da la vuelta. */
  walk: 60,
  sneak: 24,
  accel: 300,
  brake: 360,
  turn: 2.2,
  /** Salto: 9,8 m/s², 46 cm de alto; en una galería, lo que deja el techo; bajo el agua, más despacio y más alto. s de flexión al caer. */
  gravity: 343,
  jump: 16,
  low: 7,
  water: { gravity: 60, jump: 22 },
  land: 0.16,
  /** px/s a los que vuelve al suelo si se suelta el mando a medio salto. */
  drop: 90,
  /** En la mina: s entre golpe y golpe con la tecla pulsada, en qué momento de la vuelta empieza el primero, y a cuántos px se llega con el pico. */
  swing: 1.2,
  from: 0.3,
  reach: 50,
  /** Hasta dónde se arrima a la pared, a cuántos px del centro se llega a una losa, a un fósil o a una raíz, y s que se tarda en colgar una antorcha. */
  wall: 24,
  near: { vault: 40, lake: 40, root: 30 },
  torch: 1.3,
  /** La vista: entre qué partes del ancho se mueve quien va al mando sin que la cámara lo siga. */
  view: [0.36, 0.62] as readonly [number, number],
  /** En un safari: px que se puede adelantar a los demás y que se puede quedar atrás; px/s a partir de los que se oye y s que dura una seña. */
  ahead: 40,
  behind: 40,
  /** Si se ha adelantado de más, parte del paso de los demás a la que anda mientras lo alcanzan. */
  ease: 0.5,
  loud: 6,
  sign: 1.6,
  /** Cada foto a mano, desde otro ángulo (px); lo cerca que hay que estar para ofrecer un bocado (px). */
  angle: 22,
  offer: 60,
  /** s quieto con los que una manada que los ha visto se tranquiliza, s para pensárselo ante una carga y con una especie esquiva, parte del margen normal para quedarse quieto. */
  hold: 0.6,
  think: 0.5,
  shy: 0.78,
  /** s con las teclas explicadas en pantalla antes de dejar solo lo que hace falta, y s con el nombre sobre la cabeza. */
  learn: 9,
  named: 1.5,
  /** s sin poder usarse hasta que se suelta solo: lo justo para pasar de un animal de la manada al siguiente. */
  grace: 3.4,
} as const

/**
 * Px por debajo del borde del suelo (`GROUND_Y`) en los que pisa quien va por el carril `z` (`CREW_STAGE.back`…`front`).
 * El fondo de la escena son carriles, no altura: por atrás que se vaya, los pies siempre quedan dentro de la franja de tierra.
 */
export function laneY(z: number): number {
  return z < 0 ? Math.max(0, 2.5 + (2.5 * z) / -CREW_STAGE.back) : 3 + Math.min(CREW_STAGE.front + 1, z)
}

/** Cómo llega y se marcha el equipo de una emergencia del Parque (px y s). */
export const RESPONSE_TEAM = {
  /** El todoterreno entra desde esta distancia y tarda esto; para a `truckGap` del último de la fila. */
  approach: 760,
  approachSeconds: 1,
  truckGap: 30,
  /** Desde el morro hasta la puerta, y lo que tarda en bajar cada uno tras el anterior. */
  door: 74,
  stagger: 0.09,
  /** Si la vista llega antes de este momento del aviso, se ve la llegada entera. */
  freshSeconds: 0.6,
  /** Buceando: lo que tardan en bajar (o en subir), y desde qué altura. */
  diveSeconds: 1.5,
  diveDepth: 92,
  /** Al acabar esperan como mucho `boardSeconds` a que suban todos y salen acelerando (px/s²). */
  boardSeconds: 5.5,
  driveOff: 260,
  driveOffSeconds: 2.6,
  /** Balizas y valla rota: lo que tardan en levantarse y en recogerse. */
  raiseSeconds: 0.35,
  lowerSeconds: 0.9,
} as const

/** Qué se excava en cada isla (el arte de cada uno está en `FossilSiteArt`). */
export type FossilSiteKind = 'sediment' | 'amber' | 'reef' | 'tar' | 'ice' | 'basalt'
/** Qué peligro del entorno desgasta al equipo y atrapa a los animales. */
export type FieldHazard = 'flood' | 'heat' | 'current' | 'tar' | 'blizzard' | 'ash' | 'spores'
export const FIELD_BIOME: Readonly<Record<string, { readonly site: FossilSiteKind; readonly hazard: FieldHazard }>> = {
  fern_valley: { site: 'sediment', hazard: 'flood' },
  amber_canyon: { site: 'amber', hazard: 'heat' },
  coral_lagoon: { site: 'reef', hazard: 'current' },
  tar_marsh: { site: 'tar', hazard: 'tar' },
  frost_plateau: { site: 'ice', hazard: 'blizzard' },
  ash_peaks: { site: 'basalt', hazard: 'ash' },
  geothermal_rift: { site: 'basalt', hazard: 'ash' },
  ochre_dunes: { site: 'sediment', hazard: 'heat' },
  primordial_canopy: { site: 'amber', hazard: 'spores' },
  magnolia_vale: { site: 'sediment', hazard: 'flood' },
  permian_basin: { site: 'sediment', hazard: 'heat' },
  mirror_salt: { site: 'ice', hazard: 'heat' },
  golden_grove: { site: 'sediment', hazard: 'flood' },
  twilight_deep: { site: 'reef', hazard: 'current' },
}

/** (L5·21) Tono del pico en cada roca: la brea lo apaga, el hielo lo aclara. */
export const SITE_PITCH: Readonly<Record<FossilSiteKind, number>> = { sediment: 1, amber: 0.96, reef: 1.07, tar: 0.8, ice: 1.2, basalt: 0.89 }

/** Color del polvo y las lascas que saltan de cada tipo de roca. */
export const SITE_DUST: Readonly<Record<FossilSiteKind, readonly string[]>> = {
  sediment: ['#d9c39a', '#a98a5e', '#f1e4c4'],
  amber: ['#e8a24a', '#c4632e', '#ffe08a'],
  reef: ['#e6dcc0', '#a9b8b0', '#fffbe8'],
  tar: ['#4a3d4c', '#2a2130', '#b98a5a'],
  ice: ['#e2f3ff', '#9ccbee', '#ffffff'],
  basalt: ['#5c5660', '#3a3540', '#ff9a2e'],
}

export function siteOf(biomeId: string): FossilSiteKind {
  return FIELD_BIOME[biomeId]?.site ?? 'sediment'
}

/** (L5·21) Capa del yacimiento según la integridad que le queda (0–1): costra, roca firme o lecho del fósil. */
export type DigLayer = 0 | 1 | 2
export function digLayer(left: number): DigLayer {
  const [firm, bed] = FIELD_STATIONS.layers
  return left < bed ? 2 : left < firm ? 1 : 0
}

export function hazardOf(biomeId: string): FieldHazard {
  return FIELD_BIOME[biomeId]?.hazard ?? 'flood'
}

/** Estación de una oleada (1–6). */
export function stationOfStage(stage: number): FieldStationType {
  const c = FIELD_STATIONS.cycle
  return c[Math.min(c.length, Math.max(1, stage)) - 1] ?? 'excavation'
}

/** ¿Domina ese especialista esta estación? */
export function stationFocus(station: FieldStationType, specialist: string): number {
  return FIELD_STATIONS.focusOf[station].includes(specialist) ? FIELD_STATIONS.focus : 1
}

/** Previsión de campo (`OfflineSystem`): lo que en vivo sale de muchos detalles, resumido en promedios. */
export const FORECAST = {
  maxHours: 12,
  /** s entre un objetivo y el siguiente de la misma estación (la marcha hasta ella sale de `JOURNEY`). */
  walk: 1.5,
  /** Objetivos por estación, como mucho. */
  maxQueue: 4,
  /** Lo que suman Definitivas, afinidades, fotos y clima al ritmo de base. */
  ultimates: 1.35,
  /** Ráfagas telegrafiadas de un Hito Apex sobre su desgaste normal. */
  gusts: 1.5,
  /** Aguante que repone el Veterinario por segundo (fracción del máximo). */
  healing: 0.02,
  /** Victorias medias antes de subir y fallos seguidos fuera del Hito antes de bajar un nivel. */
  clears: 2,
  patience: 3,
} as const

export type BalanceRarity = 'common' | 'uncommon' | 'rare' | 'legendary'

/** Desbloqueo de especies: bajas por rareza, escalado del principio, créditos por baja y ADN de cada huevo. */
export const UNLOCK_BALANCE = {
  baseDefeats: { common: 400, uncommon: 900, rare: 2000, legendary: 5000 } as Readonly<Record<BalanceRarity, number>>,
  minDefeats: { common: 16, uncommon: 36, rare: 80, legendary: 200 } as Readonly<Record<BalanceRarity, number>>,
  /** Fracción de `baseDefeats` con el Parque vacío y lo que sube con cada especie que ya vive en él (hasta 1). */
  scaleBase: 0.04,
  scalePerSpecies: 0.032,
  creditNormal: 1,
  creditElite: 3,
  creditBoss: 25,
  dnaPerEgg: { common: 40, uncommon: 70, rare: 130, legendary: 240 } as Readonly<Record<BalanceRarity, number>>,
} as const

/** Bajas que pide hoy una especie de esa rareza con `unlockedSpeciesCount` especies en el Parque. */
export function effectiveUnlockDefeats(rarity: BalanceRarity, unlockedSpeciesCount: number): number {
  const u = UNLOCK_BALANCE
  const scale = Math.min(1, u.scaleBase + u.scalePerSpecies * Math.max(0, unlockedSpeciesCount))
  return Math.max(u.minDefeats[rarity], Math.round(u.baseDefeats[rarity] * scale))
}

/**
 * Topes de los bonos de combate. `park`: curva hiperbólica de cada bono del Parque (nunca llega a `cap`; con
 * `raw = knee` va por la mitad). `global`: techo de la suma de todo (base, equipo, Calibración, Reliquias, Genoma,
 * Parque y efectos temporales).
 */
export const PARK_COMBAT_CAPS = {
  park: {
    atkPct: { cap: 1.8, knee: 1.2 },
    maxHpPct: { cap: 2, knee: 1.3 },
    defPct: { cap: 0.35, knee: 0.25 },
    critChance: { cap: 0.25, knee: 0.2 },
    critMult: { cap: 1.2, knee: 0.9 },
    attackSpeed: { cap: 0.6, knee: 0.45 },
    energyGain: { cap: 0.75, knee: 0.55 },
    flierBonusDmg: { cap: 0.5, knee: 0.35 },
    shieldPen: { cap: 0.65, knee: 0.45 },
    bossResist: { cap: 0.35, knee: 0.25 },
    hpRegenPerWave: { cap: 0.2, knee: 0.15 },
  },
  global: {
    defPct: 0.6,
    critChanceBase: 0.75,
    critChanceBuffed: 0.95,
    /** Sobre el ×1,5 de base. */
    critMultBonus: 4,
    attackSpeedBonus: 1.5,
    energyGainBonus: 1.5,
    shieldPen: 0.85,
    bossResist: 0.5,
    /** Vida que se recupera entre oleadas, contando la de base. */
    hpRegenPerWave: 0.45,
  },
} as const

/** Rendimiento decreciente: crece siempre y se acerca a `cap` sin tocarlo. */
export function applyParkSoftCap(raw: number, cap: number, knee: number): number {
  return raw > 0 ? cap * (raw / (raw + knee)) : 0
}

/** Jefes Apex por bioma (rotan con el nivel). */
export const APEX_BOSSES = {
  fern_valley: ['spinosaurus', 'baryonyx', 'dilophosaurus'],
  amber_canyon: ['trex', 'giganotosaurus', 'carnotaurus'],
  coral_lagoon: ['mosasaurus', 'kronosaurus', 'liopleurodon'],
  tar_marsh: ['suchomimus', 'postosuchus', 'spinosaurus'],
  frost_plateau: ['yutyrannus', 'nanuqsaurus', 'trex'],
  ash_peaks: ['carcharodontosaurus', 'mapusaurus', 'saurophaganax'],
  /** (L3·27) Jefe Apex rotativo de la Sima (cambia con el nivel y con la semana ISO). */
  geothermal_rift: ['trex', 'spinosaurus', 'giganotosaurus', 'carcharodontosaurus', 'yutyrannus', 'mapusaurus'],
  // (L4·21–23) Islas de la ampliación.
  // (L4·35) Tres Jefes nativos y rotativos en Dunas, Dosel y Pérmico.
  ochre_dunes: ['tarbosaurus', 'gigantoraptor', 'saichania'],
  primordial_canopy: ['acrocanthosaurus', 'concavenator', 'austroraptor'],
  magnolia_vale: ['trex', 'baryonyx', 'nanuqsaurus'],
  permian_basin: ['inostrancevia', 'dimetrodon', 'deinosuchus'],
  mirror_salt: ['giganotosaurus', 'mapusaurus', 'spinosaurus'],
  golden_grove: ['yutyrannus', 'therizinosaurus', 'allosaurus'],
  twilight_deep: ['kronosaurus', 'tylosaurus', 'dunkleosteus'],
} as const

/** (Fase 2) Lo que dan las bajas de una especie que ya vive en el Parque (para desbloquearla: `UNLOCK_BALANCE`). */
export const UNLOCK = {
  /** Maestría de Campo tras desbloquear: bajas → +daño contra esa especie. */
  mastery: [50, 150, 400] as readonly number[],
  masteryDamage: [0.05, 0.1, 0.15] as readonly number[],
  masteryLoot: 0.1,
} as const

/** (Fase 3) Bonos de combate del Parque. */
export const PARK_COMBAT = {
  /** Bono base por especie según rareza (se reparte según el plano corporal). */
  rarity: [0.02, 0.03, 0.045, 0.07] as readonly number[],
  /** Cada nivel de cerca/tanque por encima de 1 suma este % del bono. */
  perFence: 0.15,
  /** Eficiencia por bienestar. */
  euphoria: 95,
  euphoriaMult: 1.15,
  okFrom: 75,
  lowMult: 0.6,
  /** Foco del Escuadrón al completar un Pomodoro. */
  focusSeconds: 10 * 60,
  focusAtk: 0.3,
  focusXp: 0.3,
  focusDna: 0.5,
} as const

/** Parque-safari en islas: el Rover lleva al equipo de isla en isla (2 dinosaurios por isla como máximo). */
export const SAFARI = {
  /** Ancho de una isla (40 m) y del puente entre islas (px de mundo). */
  islandW: 1400,
  bridgeW: 460,
  /** Dos recintos por isla, cada uno de su especie ([inicio, fin]); entre los dos, la estación. */
  zones: [[16, 460], [944, 1388]],
  dinosPerIsland: 2,
  /** Dónde aparca el Rover, y los puestos del laboratorio y del Museo. */
  bay: 590,
  labStops: [238, 1166],
  museumStops: [118, 1290],
  roverSpeed: 80,
  walkSpeed: 40,
  /** Separación entre quienes trabajan junto al mismo animal (algo más de un metro: nadie tapa a nadie). */
  gap: 38,
  /** La cámara nunca corre más que el Rover por encima de esto (px/s). */
  panSpeed: 90,
  /**
   * Los animales recorren su recinto: distancia (px) a cada lado de su sitio por talla, segundos que tardan en
   * cruzarlo y que descansan, y los que tardan en volver a su sitio cuando baja el equipo.
   */
  roam: { small: 130, medium: 110, large: 80, huge: 56 },
  roamMove: 9,
  roamRest: 5,
  roamHome: 5,
  /** Vaivén de los que vuelan y los que nadan (px y vueltas por segundo). */
  glide: 104,
  glideRate: 0.42,
  swim: 128,
  swimRate: 0.26,
  /** Segundos que dura cada tarea junto a un dinosaurio. */
  taskSeconds: 9,
  /** Pausa al aparcar antes de bajar y antes de arrancar. */
  parkPause: 1.2,
  /** Recompensas por tarea completada (multiplicadas por la rareza del animal). */
  fundsPerTask: 40,
  dnaPerTask: 3,
  welfarePerTask: 4,
  /** Valor de la foto de safari para el Álbum (0-100). */
  photoValue: 72,
  /** Un Laboratorio de incubación cada N islas. */
  labEvery: 3,
  /** Laboratorio: segundos de incubación que suma la revisión de los huevos y raciones de la despensa. */
  labEggSeconds: 180,
  labRations: 6,
  /** (L4·70) Al saltar de isla a mano, el Laboratorio y el Museo solo premian de nuevo pasados estos segundos. */
  labRest: 170,
  museumRest: 600,
} as const

/**
 * Hallazgos únicos: objetos con nombre que solo se encuentran una vez. Probabilidad por fuente (muy
 * baja, al estilo del botín de Taskbar Hero) y peso de cada rango. Los míticos salen solo de Jefes Apex.
 */
export const UNIQUES = {
  chance: { normal: 0.0001, elite: 0.002, boss: 0.012, fossil: 0.0015, safari: 0.0005 } as Readonly<Record<'normal' | 'elite' | 'boss' | 'fossil' | 'safari', number>>,
  tierWeight: { rare: 62, epic: 28, legendary: 9, mythic: 1 } as Readonly<Record<'rare' | 'epic' | 'legendary' | 'mythic', number>>,
} as const

/** Recursos de campo: raciones para el escuadrón, madera y piedra para construir el santuario. */
export const RESOURCES = {
  start: { rations: 30, wood: 25, stone: 15 },
  /** (L4·17) Raciones que caben en el vehículo sin mejoras (lo que ya se tenía de más no se pierde). */
  rationCap: 60,
  /** El escuadrón come 1 ración por cada N s de combate; sin raciones pelea con −25 % de daño. */
  eatEvery: 60,
  hungryAtk: 0.25,
  /** Cosecha al terminar una isla del safari, por ambiente. */
  harvest: {
    land: { rations: 3, wood: 4, stone: 2 },
    aviary: { rations: 2, wood: 3, stone: 1 },
    aquatic: { rations: 4, wood: 0, stone: 3 },
    shore: { rations: 4, wood: 2, stone: 3 },
  },
  /** Expedición: por oleada superada y por nivel completado. */
  wave: { rations: 0, wood: 1, stone: 1 },
  level: { rations: 5, wood: 5, stone: 5 },
  /** Comprar raciones en la Tableta. */
  buyAmount: 10,
  buyCost: 150,
  /** Coste extra de construir: cerca (por nivel actual) y nivel del Parque. */
  fenceWood: 8,
  fenceStone: 5,
  parkWood: 30,
  parkStone: 25,
  /** (L4·64) Los dos últimos niveles piden mucho más material: [madera, piedra] desde el nivel 6 y desde el 7. */
  parkSummit: [[3000, 2500], [12000, 9000]] as readonly (readonly [number, number])[],
} as const

/** (F3·29) Hábitats de recinto: bonificación de bienestar en el preferido y coste de reacondicionar. */
export const HABITAT = {
  welfareBonus: 15,
  costBase: 120,
  /** El coste crece con el nivel del santuario. */
  costPerParkLevel: 80,
} as const

/** (F4·32–37) Atlas del archipiélago: niebla por sectores, avistamientos, campamentos, Crónica y sector sembrado. */
export const ATLAS = {
  /** Metros (px recorridos) acumulados en un bioma para revelar cada uno de sus 4 sectores. */
  sectorMeters: [1, 4000, 12000, 25000] as readonly number[],
  /** Cada cuántos segundos activos aparece un avistamiento y cuánto dura (15 min). */
  sightingEvery: 600,
  sightingLife: 900,
  maxSightings: 2,
  /** Bono mientras la expedición está en el bioma del avistamiento. */
  sightingLuck: 0.5,
  sightingRare: 0.05,
  /** Campamentos base: 3 niveles; cada uno pide sectores revelados = nivel + 1. */
  campMax: 3,
  campFunds: [900, 4500, 16000] as readonly number[],
  campWood: [20, 60, 150] as readonly number[],
  campStone: [10, 40, 120] as readonly number[],
  campFundsPerLevel: 0.04,
  campXpPerLevel: 0.04,
  campEnemyAtkPerLevel: -0.02,
  /** (L5·29) Líneas de suministro: nivel de campamento que piden en las dos islas, lo que suma cada una a su madera, piedra y raciones, y el tope por isla. */
  supply: { camp: 3, bonus: 0.05, max: 0.15 },
  /** Crónica: requisitos de los capítulos 2–6. */
  chapterSpecies: 4,
  chapterSectors: 6,
  chapterCamps: 2,
  chapterParkLevel: 4,
  chapterFinalSpecies: 12,
  /** (L4·91) Sectores que piden los capítulos 7–9 en su isla y el epílogo en todas, y ámbar puro con el que se celebra. */
  lateSectors: 2,
  epilogueAmber: 12,
  /** Decisiones finales. */
  decisionWelfare: 10,
  decisionDna: 0.2,
  /** (L2·47) Notas por pares: las notas 2b+1 y 2b+2 son del bioma b; con ambas, +5 % de ADN allí. */
  noteDna: 0.05,
  /** (L5·26) Cada paraje dibujado suma esto, para siempre, a los fondos o al ADN de su isla. */
  sketchGift: 0.02,
  /** (L4·91) Sectores de la isla que piden sus dos notas, de la Sima en adelante. */
  outerNotes: [2, 3] as readonly number[],
  decisionFunds: 0.15,
  /** Sector sembrado: duración en segundos activos. */
  sectorLife: 1200,
} as const

/** (F4·37) Efectos de cada modificador de Sector Inexplorado (mismas claves que WeatherFx). */
export const SECTOR_FX: Readonly<Record<'rich' | 'wild' | 'calm' | 'ancient', WeatherFx>> = {
  rich: { ...NO_FX, funds: 0.25 },
  wild: { ...NO_FX, enemyAtk: 0.15, rare: 0.1 },
  calm: { ...NO_FX, xp: 0.1, enemyAtk: -0.1 },
  ancient: { ...NO_FX, dna: 0.15, luck: 1 },
}

/** (F5·42) Vehículos del grupo: todoterreno de campo y dron de reconocimiento. */
export const VEHICLES = {
  /** Los vehículos acompañan al equipo desde el principio; el santuario de nivel 2 paga el motor: +10 % de velocidad entre encuentros. */
  jeepParkLevel: 2,
  jeepSpeed: 0.1,
  /** El dron llega con 6 sectores cartografiados. */
  droneSectors: 6,
  /** (L4·16) Escaneo: radar cada N s de marcha y probabilidad de que el barrido destape una pista. */
  droneEvery: 10,
  droneRadar: 3,
  droneClue: 0.35,
  /** Fotografía Aérea: una foto extra cada N s de combate, a esta fracción de su valor. */
  dronePhotoEvery: 14,
  dronePhotoValue: 0.5,
  /** Soporte Médico: micro-curación (fracción de la vida) cada N s de combate. */
  droneMedEvery: 15,
  droneMedHeal: 0.05,
  /** (L4·17) Mejoras de chasis: coste por nivel, raciones extra por nivel y hallazgo de fósiles de la sonda (nivel 3). */
  upgrades: [{ wood: 40, stone: 30 }, { wood: 110, stone: 90 }, { wood: 240, stone: 220 }] as readonly { readonly wood: number; readonly stone: number }[],
  rationsPerLevel: 20,
  probeLevel: 3,
  probeFossil: 0.1,
} as const

/** (F5·43) Sinergias de pareja: nivel = umbrales (5/12/20) que superan ambos; bono por nivel. */
export const SYNERGY = {
  levels: [5, 12, 20] as readonly number[],
  patrolRare: 0.02,
  bioarchiveDna: 0.05,
  reportFunds: 0.04,
  rescueEnemyAtk: -0.03,
  fieldXp: 0.05,
  /** (L4·13) Malla Inteligente (defensa y escudo en su Maniobra) y Escáner Láser (hallazgo de fósiles y piezas). */
  meshDef: 0.1,
  meshShield: 0.18,
  meshShieldSeconds: 8,
  laserFossil: 0.1,
  /**
   * (L2·24) Sinergias pasivas con enfriamiento interno (s): Avistamiento Exclusivo (×2 fondos, si el Fotógrafo ha
   * logrado una Foto de Portada) y Biopsia Sin Estrés (+50 % ADN, si el equipo acaba con al menos `calmHp` de Aguante).
   */
  procCooldown: 3,
  calmHp: 0.5,
  coverFunds: 2,
  intactDna: 0.5,
  /** Diálogos: cada cuánto (s, aleatorio entre min y max) y cuánto dura la burbuja. */
  banterMin: 240,
  banterMax: 420,
  banterLife: 5,
  banterLines: 6,
  /** (L4·13) Diálogos a dúo de la Bio-Ingeniera: líneas por pareja y probabilidad de que salga uno. */
  duoLines: 3,
  duoChance: 0.3,
} as const

// ---------------------------------------------------------------- Fase 6 (44–50)

/** (44) Tutorial de 4 pasos (~3 min). Recompensa al completarlo. */
export const ONBOARDING = {
  steps: 4,
  rewardFunds: 300,
} as const

/** (48) Productividad: presets de Pomodoro, tareas diarias y estado de flujo. */
export const PRODUCTIVITY = {
  /** [foco, descanso] en segundos. */
  presets: { micro: [15 * 60, 3 * 60], short: [25 * 60, 5 * 60], long: [50 * 60, 10 * 60] },
  /** (L4·86) Perfil a medida (min): de dónde a dónde llegan foco y descanso, y con cuánto empieza. */
  custom: { focus: 40, focusMin: 10, focusMax: 90, focusStep: 5, rest: 8, restMin: 2, restMax: 20 },
  /** Actividad continua necesaria para entrar en flujo (s). */
  flowSeconds: 5 * 60,
  /** (L2·39) Silencio que rompe el flujo (s). */
  flowGap: 120,
  /** +20 % de fondos y XP en flujo. */
  flowBonus: 0.2,
  /** (L2·39) Concentración de Campo: +20 % de incubación y de velocidad de rastreo. */
  flowHatch: 0.2,
  flowTrack: 0.2,
  dailyCount: 3,
  /** Recompensa por tarea: fondos base × (1 + 0,5 × (nivel del santuario − 1)) y ADN. */
  dailyFunds: 250,
  dailyXp: 120,
  /** Objetivos por tipo de tarea. */
  dailyTargets: { photo: 12, rescue: 3, defeat: 40, hatch: 1, incident: 2, pomodoro: 1, explore: 3000, care: 5 },
} as const

/** (Extra·5) Próximos pasos: tres metas cercanas, de tipos distintos. */
export const NEXT = {
  count: 3,
  /** Mejoras de equipo que pide la meta de equipo. */
  gearStep: 3,
  /** Tipos recientes que esperan su turno y cuánto pierden el último y los anteriores. */
  memory: 5,
  restPenalty: 1.6,
  /** Preferencia de cada tipo (se suma a lo avanzada que esté la meta). */
  weight: { level: 0.15, biome: 0.1, park: 0.2, gear: 0.1, rescue: 0.3, egg: 0.1, bond: 0.05, fence: 0.6, contract: 0.1, daily: 0.05, bones: 0 },
  /** Metas de largo plazo a la vez: las demás se cumplen jugando un rato. */
  slowMax: 1,
  slowPenalty: 3,
  /** Premio: minutos de ingresos del Parque, con un mínimo; y fósiles cada tantas metas. */
  minutes: 1.5,
  minFunds: 60,
  fossilEvery: 5,
  fossils: 2,
} as const

/** (L2·38) Misiones del Escritorio: +15 % al huevo y fondos por tarea (como mucho 3 al día). */
export const DESK = { count: 3, maxLength: 40, eggBoost: 0.15, funds: 150 } as const

/** (47) Estrellas de foto: valor × (1 + 0,25 × (estrellas − 1)). */
export const PHOTO_STARS = {
  bonusPerStar: 0.25,
} as const

/** (49) Game feel. */
/** (L2·5) Fosa Abisal: la Laguna de noche, tras estas expediciones completadas allí. */
export const ABYSS = {
  minRuns: 3,
  /** Probabilidad extra de variante rara y ADN extra mientras dura. */
  rare: 0.25,
  dna: 0.15,
} as const

/** (L2·7) Estaciones del parque por mes real (0 = enero). Hemisferio norte. */
export const SEASON_BY_MONTH = ['winter', 'winter', 'spring', 'spring', 'spring', 'summer', 'summer', 'summer', 'autumn', 'autumn', 'autumn', 'winter'] as const

export const FEEL = {
  /** Flash del obturador (s) y opacidad máxima. */
  shutterSeconds: 0.18,
  shutterAlpha: 0.55,
  /** Ping de sonar del dron/radar (s) y radio máximo (px). */
  sonarSeconds: 0.9,
  sonarRadius: 70,
  /** Pisada de saurópodo en el parque: cada cuántos segundos y amplitud (px). */
  footstepEvery: 1.1,
  footstepShake: 1.5,
} as const

/** (50) Versión demo: 2 biomas y 8 especies; la partida se transfiere a la versión completa. */
export const DEMO = {
  biomes: ['fern_valley', 'amber_canyon'],
  species: ['triceratops', 'velociraptor', 'brachiosaurus', 'stegosaurus', 'pteranodon', 'trex', 'parasaurolophus', 'ankylosaurus'],
  /** Especies que en la demo aparecen además en un bioma de la demo. */
  extra: { fern_valley: ['parasaurolophus'], amber_canyon: ['ankylosaurus'] },
  /** Sus Hitos Apex: los de la versión completa no están entre las 8. */
  apex: { fern_valley: ['brachiosaurus', 'triceratops'], amber_canyon: ['trex', 'stegosaurus'] },
} as const

// ---------------------------------------------------------------- Tercera lista · Fase 1 (1–8): combate táctico
export const TACTICS = {
  /** (1) Jefe Apex Desatado al bajar de esta fracción de vida. */
  unleashAt: 0.5,
  unleashAtk: 1.25,
  /** Embestida doble: la carga llega antes y golpea dos veces (el segundo golpe a esta fracción). */
  ramChargeEvery: 0.6,
  ramSecond: 0.5,
  /** Escudo de emergencia: fracción de la vida máxima. */
  emergencyShield: 0.2,
  /** Ventana extra de Calma Perfecta al desatarse (s) y su valor multiplicado. */
  unleashWindow: 1.4,
  unleashCalm: 2,
  /** (2) Maniobra Coordinada: cada cuántas Definitivas y nivel de sinergia que la habilita siempre. */
  comboEvery: 3,
  comboSynergyLevel: 3,
  comboPower: 0.35,
  /** (3) Formaciones (fracciones). */
  vanguardAtk: 0.15,
  vanguardDef: -0.1,
  containmentDef: 0.2,
  containmentHeal: 0.2,
  containmentAtk: -0.1,
  harvestLoot: 0.15,
  harvestAtk: -0.1,
  /** (4) Afijos de Élite avanzados. */
  packCallAps: 0.3,
  chameleonCrit: 0.3,
  heavyEvery: 4.5,
  heavyTime: 1.1,
  heavyMult: 2.6,
  sporesEvery: 6,
  sporesAps: 0.25,
  /** (6) Adrenalina por bloqueo perfecto. */
  adrenalineSeconds: 5,
  adrenalineAps: 0.25,
  adrenalineCrit: 0.15,
  /** (7) Ímpetu: por oleada sin caer. */
  momentumMax: 10,
  momentumPer: 0.02,
  /** (8) Monitor: segundos de la ventana móvil. */
  monitorSeconds: 60,
} as const

/** Caja (px) de cada tamaño de dinosaurio en la franja: clics y separaciones. */
export const DINO_BOX: Readonly<Record<'small' | 'medium' | 'large' | 'huge', { readonly w: number; readonly h: number }>> = {
  small: { w: 48, h: 44 },
  medium: { w: 64, h: 36 },
  large: { w: 70, h: 50 },
  huge: { w: 84, h: 80 },
}

/** (L4·1) Afinidades: daño extra contra la familia vulnerable y reducción contra la resistente. */
export const AFFINITY = { vulnerable: 0.2, resistant: 0.15 } as const

/**
 * (L4·2) Modos tácticos de cada especialista. `dmg` y `aps` multiplican su ataque automático; el resto son
 * efectos propios del modo (el estándar no cambia nada).
 */
export const STANCE = {
  dmg: { tracker: 1.5, vet: 0.9, photographer: 0.9, paleontologist: 1, ranger: 0.8, engineer: 1.6 } as Readonly<Record<'tracker' | 'vet' | 'photographer' | 'paleontologist' | 'ranger' | 'engineer', number>>,
  aps: { tracker: 0.6, vet: 1, photographer: 1, paleontologist: 1, ranger: 1, engineer: 0.6 } as Readonly<Record<'tracker' | 'vet' | 'photographer' | 'paleontologist' | 'ranger' | 'engineer', number>>,
  /** Red Pesada: ralentiza (s). */
  netSlow: 3,
  /** Crioterapia: curación extra a cambio de no sedar. */
  cryoHeal: 0.35,
  /** Estrobo: desorienta (s) en cada disparo; el punto débil dura la mitad y las fotos valen menos. */
  strobeDisorient: 2.5,
  strobeWeakSpot: 0.5,
  strobePhoto: 0.6,
  /** Escáner Focalizado: daño extra a Jefes (sin salpicadura). */
  scanBoss: 0.25,
  /** (L4·11) Arco de Plasma: daño multiplicado mientras el objetivo tenga escudo. */
  plasmaShield: 1.8,
} as const

/** (L4·3) Estados alterados. */
export const STATUS = {
  /** Ralentizado: velocidad de ataque del enemigo. */
  slow: 0.25,
  /** Desorientado: probabilidad de fallar y duración del flash crítico del Fotógrafo (s). */
  disorientMiss: 0.2,
  disorientOnCrit: 2,
  disorientUlt: 5,
  /** Sobrecarga Estática: duración (s) y fracción del daño recibido que estalla al expirar. */
  staticSeconds: 3,
  staticShare: 0.2,
  /** Sedación Profunda: cargas, caducidad de la carga (s), parada (s) y espera hasta poder repetirse (s). */
  deepCharges: 3,
  deepChargeSeconds: 8,
  deepSeconds: 1.2,
  deepCooldown: 7,
} as const

/** (L4·4) Eventos en plena oleada: uno cada 3–5 oleadas normales. */
export const WAVE_EVENTS = {
  everyMin: 3,
  everyMax: 5,
  /** Estampida: 4 pequeños, frágiles y rápidos, con más fondos. */
  stampede: { count: 4, hp: 0.5, atk: 0.7, funds: 0.3, time: 0.5 },
  /** Emboscada Aérea: altura (px) desde la que se lanza, primer aviso (s), daño del picado y aturdimiento al bloquearlo. */
  ambush: { dive: 72, delay: 0.35, warn: 1.2, mult: 2.4, parryStun: 1.5 },
  /** Manada Protectora: segundos por turno de escudo y escudo (fracción de la vida). */
  guard: { count: 2, turn: 4, shield: 0.12, hp: 1.15, funds: 0.15 },
  /** Lluvia de Micro-Meteoritos: energía por segundo y energía extra por golpe. */
  meteors: { perSecond: 2, perHit: 0.5 },
  /** Probabilidad de que un evento pendiente caiga sobre una excavación (si no, espera al próximo safari). */
  digMeteors: 0.35,
} as const

/** (L4·5) Cría perdida: probabilidad (oleadas 2–5), plazo (s), ADN (fracción de un huevo) e impulso a la incubadora. */
export const CALF = { chance: 0.08, fromStage: 2, seconds: 18, dna: 0.3, incubator: 0.15, gap: 42, leaveSeconds: 1.2, runSpeed: 130, hitPad: 6, floatDrop: 16 } as const

/**
 * (L5·23) Rescate doble: parte de los rescates en que la madre tiene a su cría atrapada al lado. `first`: parte del trabajo
 * que se lleva la pequeña, que es a la que se saca primero; `work`: lo que piden las dos respecto a una sola. Con las dos a salvo, el ADN se multiplica y el huevo de la incubadora
 * avanza esa parte de su tiempo (sin huevo, `egg` de ADN para el suyo).
 */
export const RESCUE_PAIR = {
  chance: 0.15,
  first: 0.55,
  work: 1.7,
  dna: 2,
  incubator: 0.2,
  egg: 0.3,
  /** Un clic en la cría la calma: parte del rescate que se adelanta. */
  soothe: 0.1,
  /** Tamaño de la cría respecto a la madre, px entre las dos, los que se dejan hasta el borde derecho y parte de medio cuerpo de la madre a la que se arrima. */
  half: 0.5,
  gap: 16,
  edge: 26,
  beside: 0.62,
  /** s que se sacude al verse libre y px/s a los que corre con su madre. */
  shake: 0.7,
  run: 52,
  hitPad: 8,
} as const

/** (L4·6) Dúo de Caza: cada 3 niveles desde el 10. Cada Jefe tiene esta fracción de vida, ataque y botín. */
export const DUO = {
  fromLevel: 10,
  every: 3,
  hp: 0.58,
  atk: 0.7,
  share: 0.5,
  bonus: 0.5,
  /** El segundo Jefe apoya con golpes a esta fracción de su ataque, a contratiempo del primero. */
  support: 0.45,
  gap: 124,
} as const

/** (L4·7) Fiebre de Ámbar. */
export const FEVER = {
  chance: 0.25,
  seconds: 15,
  /** Vida del portador: segundos de daño del escuadrón. */
  killSeconds: 9.5,
  /** Suelta fondos cada vez que pierde esta fracción de vida (y cuánto, en bajas normales). */
  dropEvery: 0.1,
  dropFunds: 0.5,
  winFunds: 3,
  shardsMin: 3,
  shardsMax: 5,
  shardsFled: 1,
  /** Esquirlas para un Huevo de Ámbar. */
  shardsPerEgg: 12,
  fossilChance: 0.35,
  runSpeed: 74,
  runOffset: 46,
  fleeSpeed: 190,
  /** Arranque de la persecución: s y px hasta coger el paso (sin tirón de cámara). */
  entrySeconds: 1.8,
  entryGround: 80,
  outro: 0.4,
} as const

/** (L4·8) Domo de Emergencia del Guardabosques: una vez por expedición. */
export const DOME = { at: 0.25, shield: 0.25, seconds: 6 } as const

/** (L4·9) Objetivo Prioritario: entra con menos ataque y ralentizado; tope de daño salpicado en espera. */
export const TARGET_LOCK = { atk: 0.12, slowSeconds: 4, woundCap: 0.6 } as const

/** (5) Insumos de Campo: coste (Madera, Piedra, Raciones), efecto y existencias máximas. */
export const FIELD_SUPPLIES = {
  max: 9,
  darts: { wood: 12, stone: 8, rations: 4, effect: 0.2 },
  lure: { wood: 10, stone: 4, rations: 6, effect: 0.15 },
  extraction: { wood: 6, stone: 10, rations: 6, effect: 0.25 },
  /** (L4·19) Uso inmediato: +40 % de energía y +30 % de la vida del escuadrón. */
  battery: { wood: 6, stone: 14, rations: 2, effect: 0.4 },
  repair: { wood: 14, stone: 4, rations: 4, effect: 0.3 },
} as const

/** (L4·19) Uso automático contra Jefes Apex: umbrales (fracción de vida y energía) y espera (s) entre usos. */
export const QUICK_USE = { repairBelow: 0.35, batteryBelow: 0.4, cooldown: 15 } as const

/**
 * (L4·12) Torreta Bio-Sónica: duración y cadencia (s), daño de cada pulso (fracción del ataque de la
 * Bio-Ingeniera) y su sitio delante del líder. Solo cuenta en combate: durante la marcha va plegada. Pasivas: cercas más baratas y más producción de suministros.
 */
export const TURRET = { seconds: 14, every: 0.55, damage: 0.26, ahead: 25, deploySeconds: 0.4 } as const
export const ENGINEER = { fenceDiscount: 0.15, supplyBoost: 0.1 } as const

/** (L4·14) Reliquias de Expedición: hito que las desbloquea y efectos (fracciones). */
type FxTable = Readonly<Partial<Record<'atk' | 'hp' | 'def' | 'crit' | 'aps' | 'energy' | 'heal' | 'funds' | 'dna' | 'xp' | 'radar' | 'photo' | 'elite' | 'thrift' | 'fossil', number>>>
export const RELICS = {
  amber_compass: { stat: 'sectors', need: 3, fx: { radar: 0.3 } as FxTable },
  ultrasonic_whistle: { stat: 'kills', need: 60, fx: { elite: 0.25, atk: 0.05 } as FxTable },
  polarized_lens: { stat: 'photos', need: 40, fx: { crit: 0.05, photo: 0.3 } as FxTable },
  geo_battery: { stat: 'parkLevel', need: 3, fx: { energy: 0.2, hp: -0.05 } as FxTable },
  field_journal: { stat: 'albumSeen', need: 10, fx: { xp: 0.15 } as FxTable },
  obsidian_amulet: { stat: 'deepest', need: 5, fx: { atk: 0.14, def: -0.1 } as FxTable },
  fossil_shell: { stat: 'incidents', need: 5, fx: { def: 0.2, aps: -0.06 } as FxTable },
  raptor_feather: { stat: 'threeStars', need: 3, fx: { aps: 0.1, hp: -0.08 } as FxTable },
  amber_tear: { stat: 'hatched', need: 3, fx: { heal: 0.25, energy: 0.05 } as FxTable },
  field_canteen: { stat: 'rescues', need: 120, fx: { thrift: 0.5, hp: 0.05 } as FxTable },
  genetic_prism: { stat: 'speciesInPark', need: 8, fx: { dna: 0.15, funds: -0.05 } as FxTable },
  dig_trowel: { stat: 'camps', need: 2, fx: { fossil: 0.25 } as FxTable },
} as const

/** (L4·15) Crías acompañantes: efecto, y si solo rinde en el agua. `scale`: tamaño de cría entrenada; `room`: px que ocupa en la fila. */
export const PETS = {
  compsognathus: { fx: { funds: 0.08 } as FxTable, waterOnly: false, scale: 0.6, room: 34 },
  protoceratops: { fx: { def: 0.08 } as FxTable, waterOnly: false, scale: 0.55, room: 38 },
  dimorphodon: { fx: { radar: 0.1 } as FxTable, waterOnly: false, scale: 0.6, room: 34 },
  archelon: { fx: { dna: 0.1 } as FxTable, waterOnly: true, scale: 0.45, room: 40 },
} as const

/** (L3·ajuste) Escuadra a la izquierda y oleada en espera repartida por el lado derecho. */
export const WAVE_VIEW = {
  /** Frente del escuadrón como fracción del ancho (con margen para el todoterreno a la izquierda). */
  frontRatio: 0.28,
  frontMin: 392,
  frontMax: 430,
  /**
   * Ventana estrecha (menos de unos 980 px de escena): el frente es esta parte del ancho y, en una esquina, algo más
   * (`corner`, hasta `cornerMax` px), para que el todoterreno quepa entero con el equipo por delante de él.
   */
  narrow: 0.4,
  corner: 0.5,
  cornerMax: 240,
  /** Punto de combate respecto al frente y distancia de ahí al primer dinosaurio en espera (a 1280 px). */
  fightOffset: 90,
  firstGap: 170,
  /** Los que esperan se reparten hasta este margen del borde derecho, con esta separación mínima. */
  rightMargin: 340,
  gapMin: 120,
  /** Las distancias crecen con ventanas más anchas, hasta este factor. */
  gapScaleMax: 1.5,
  /** Dinosaurios en espera visibles como máximo. */
  maxWaiting: 3,
  /** Segundos que tarda una oleada nueva en entrar desde el borde derecho. */
  entrySeconds: 4.4,
  /** Y una manada en el campo, que llega sin prisa. */
  herdSeconds: 5.2,
  /** Px que avanza el suelo hasta cada rival (en la Arena) y hasta una tanda nueva de animales; el resto lo camina el dinosaurio. */
  scrollPerTransition: 70,
  entryScroll: 120,
} as const

/**
 * (L3·ajuste) Destino de la expedición: Guarida del Apex (cueva), Hábitat del Apex (nido), Base de investigación
 * abandonada… Está al final del camino: solo se ve al llegar al Hito Apex y se explora al terminarlo.
 */
export const DESTINATION = {
  /** Largo de cada destino (px; 35 por metro) y alto común del dibujo. */
  span: { cave: 560, nest: 560, outpost: 770, pit: 680, tower: 650, geode: 580, station: 700, dock: 660, arena: 640, shaft: 620 },
  height: 118,
  /** En pantallas estrechas no se mete bajo el escuadrón: deja libre esta distancia tras el líder. */
  clear: 90,
  /** Margen al borde derecho con el destino entero a la vista. */
  margin: 18,
  /** Velocidad a la que se coloca en una incursión (px/s). */
  approachSpeed: 64,
  /** Fundido al cambiar de escenario (s). */
  fadeSeconds: 1.6,
  /** Pesos de aparición (cada bioma excluye los que no caben allí; el Muelle solo sale en la Laguna). */
  weights: { cave: 24, nest: 18, outpost: 16, pit: 12, tower: 10, geode: 8, station: 12, dock: 22, arena: 0, shaft: 0 },
  /** Botín al explorar; `funds` es una fracción de los fondos de completar la expedición. */
  loot: {
    cave: { rations: 0, wood: 4, stone: 14, funds: 0.6 },
    nest: { rations: 10, wood: 8, stone: 2, funds: 0.4 },
    outpost: { rations: 4, wood: 6, stone: 6, funds: 1.2 },
    // (L4·27) Fosa de Fósiles, Torre de Radio, Geoda de Ámbar, Estación Meteorológica y Muelle Hundido.
    pit: { rations: 0, wood: 2, stone: 16, funds: 0.5 },
    tower: { rations: 0, wood: 6, stone: 4, funds: 2 },
    geode: { rations: 0, wood: 0, stone: 12, funds: 0.8 },
    station: { rations: 6, wood: 6, stone: 4, funds: 0.8 },
    dock: { rations: 16, wood: 14, stone: 2, funds: 1 },
    // (L4·74–75) Escenarios de las incursiones: no se exploran.
    arena: { rations: 0, wood: 0, stone: 0, funds: 0 },
    shaft: { rations: 0, wood: 0, stone: 0, funds: 0 },
  },
  /** Recursos +15 % por nivel por encima del 1. */
  levelScale: 0.15,
  /** Probabilidad de Huevo de Ámbar en el Hábitat; la Base siempre guarda 1 insumo de campo. */
  nestEggChance: 0.15,
  /** (L4·27) Fosa de Fósiles: fósiles y probabilidad de pieza de esqueleto. */
  pitFossils: 4,
  pitSkeleton: 0.9,
  /** (L4·27) Torre de Radio: radar y Medallas de Campo. */
  towerRadar: 60,
  towerMedals: 2,
  /** (L4·27) Geoda: Ámbar Puro y probabilidad de inclusión. */
  geodeAmber: 4,
  geodeInclusion: 0.6,
  /** (L4·27) Estación: XP (fracción de la de completar); además pronostica el mejor clima de la isla. */
  stationXp: 0.8,
  /** (L4·27) Muelle Hundido: ADN de dos reptiles marinos. */
  dockDna: 4,
} as const

/**
 * El viaje de una expedición (`world/Journey.ts`): el equipo sale de una guarida, camina de estación en estación y ve
 * llegar la siguiente al final. Un nivel es una de las seis regiones de la isla: 137 m de costa. Escala: 35 px por metro.
 */
/**
 * (L5·28) Desvíos entre estaciones: la veta de ámbar (ADN) o el mirador (fondos y fotos). Se elige con un clic y, si no, a los
 * `seconds` s el equipo hace lo que tenga por costumbre. `room`: px de más que tienen que quedar hasta el primero cuando se acabe esa
 * espera, para no pasarse de largo. Empiezan tras las primeras `runs` expediciones, cuando ya se sabe de qué va esto.
 */
export const SIDE_FORK = {
  seconds: 8, room: 70, runs: 2,
  /** `stay` = s que se quedan; `pay` = s que faltan para irse cuando se cobra; `half` = medio ancho de lo que se pica; `hit` = cada cuántos s salta ámbar. */
  vein: { stay: 18, pay: 3.4, dna: 48, half: 58, hit: 1.7 },
  /**
   * `shots` = s que faltan para irse en cada foto; `base` + `funds` por nivel = lo que dejan las vistas; `stars` = estrellas de las fotos, como poco; `down` = a los que
   * empiezan a bajar; `wait` = s de más, como mucho, que se espera a quien siga en la escalera.
   */
  lookout: { stay: 20, pay: 7.6, base: 400, funds: 300, shots: [13, 10.6, 8.2] as readonly number[], stars: 2, down: 7.4, wait: 6 },
  /**
   * Mirador, desde su centro (px, 35 = 1 m): pie y final de la escalera, extremo de la tarima, su altura (1 m), el fondo por el que se
   * anda ahí arriba y los puestos de quien fotografía, anota y otea.
   */
  deck: { foot: -78, top: -34, end: 74, h: 34, z: -3, stands: { photographer: 56, paleontologist: 20, tracker: -14 } },
} as const

export const JOURNEY = {
  /**
   * Paso de marcha (px/s): 1,3 m/s, andando tranquilos. Las velocidades a las que corre el suelo son múltiplos de 15: a 30 FPS
   * son siempre los mismos píxeles por fotograma, sin los tirones que marean.
   */
  pace: 45,
  /** s que el equipo lleva andando cuando el encuadre echa a andar tras él, y s en coger el paso o en soltarlo. */
  lead: 0.9,
  ramp: 2.2,
  /**
   * Camino (px) hasta cada una de las seis estaciones y en cuáles se sigue andando mientras se trabaja (safaris). De aquí
   * sale el sitio fijo de cada estación en su región (`world/Island.ts`): con la exploración y los paseos suman una región.
   */
  march: [978, 220, 360, 1700, 400, 462] as readonly number[],
  roams: [false, true, false, true, false, false] as readonly boolean[],
  /**
   * Safari: la manada pasea a ratos y el equipo la acompaña. Camino por safari (px), velocidad y aceleración, s que
   * anda y s que se para a pastar, y lo que avanza el suelo al pasar de un animal al siguiente.
   */
  herd: { ground: 250, speed: 30, accel: 16, walk: [5, 7.5] as readonly [number, number], graze: [2.8, 4.4] as readonly [number, number], step: 34, stampede: 40 },
  /** Exploración de la guarida tras el Hito Apex: s que dura y px que avanza el equipo por ella. */
  explore: { seconds: 7.1, ground: 180 },
  /** Lo que se ve de la guarida al llegar (px) y lo más lejos que se para el equipo de ella en pantallas anchas. */
  lairView: 480,
  lairReach: 560,
  /**
   * Los tramos largos se hacen en el vehículo: desde cuántos px, s para que suba todo el mundo, velocidad (9 km/h, de paseo:
   * más deprisa, el paisaje marea) y s en cogerla. `pickup`: lo que se adelanta el vehículo a buscar a la gente (px) y s
   * que tarda; `lookBack`: dónde se le ve cuando va hacia el oeste (parte del ancho), con camino a la vista por delante; `turn`: s que
   * tarda en dar la vuelta, y `swing`: lo que se abre al darla (px).
   */
  drive: { from: 1200, board: 6.2, pace: 90, ramp: 3, pickup: 330, reach: [60, 420], pickupSeconds: 4.4, lookBack: 0.66, settle: 0.7, turn: 2.6, swing: 30 },
  /** s que el equipo se queda en un sitio al que se le ha mandado, y px/s a los que se marcha un animal al que deja. */
  visit: 9,
  leave: 46,
  /** El animal del Hito Apex sale de su guarida cuando ya se ha andado esta parte de la marcha. */
  apexOut: 0.35,
  /** Lo que aparece ya a la vista (pantallas anchas) sale de la bruma en estos s. */
  mist: 2.4,
  /**
   * Con más camino, y andado sin prisa, cada tarea del campo pide menos trabajo y desgasta en proporción: el primer dinosaurio
   * llega pronto y los hallazgos por hora son casi los de siempre. El Hito Apex no cambia.
   */
  work: 0.58,
  /** Parte del camino que cuenta como terreno cartografiado (Atlas y retos del día): se anda más del doble que antes. */
  mapShare: 0.33,
} as const

/**
 * Cada isla es un terreno continuo que se recorre siempre por la costa: seis regiones y vuelta a empezar, sin principio
 * ni final. Todo sale de la semilla del mundo y está siempre en el mismo sitio (`world/Island.ts`). El largo hace que todos los
 * planos del paisaje encajen al dar la vuelta. Medidas en px desde el inicio de la región (35 = 1 m).
 */
export const ISLAND = {
  regions: 6,
  /**
   * Las manadas mansas ante una carga: desde qué distancia se apartan por delante y por detrás, a qué velocidad corren y vuelven
   * (px/s), lo más que se alejan y desde cuánto fuera de la vista se dan por vueltas.
   */
  shy: { ahead: 640, behind: 230, run: 238, walk: 27, accel: 320, far: 1100, out: 90 },
  region: 4800,
  /** Borde izquierdo de la guarida de cada región, y a cuántos px de ella se para el equipo en una ventana de 1280 px. */
  lairAt: 4160,
  lairGap: 408,
  /** El embarcadero, al empezar la primera región: su sitio, su largo, dónde espera el equipo y lo que corre a las tres primeras estaciones. */
  harbor: { at: 150, w: 330, stand: 336, shift: 300 },
  /** Bocamina: ancho del claro (está en el tramo largo de una región que elige la semilla), dónde espera el equipo desde el pozo y desde cuántos px antes se decide bajar. */
  mine: { w: 270, stand: 74, notice: 620 },
  /** Helipuerto (el helicóptero espera en el centro): ancho, dónde espera el equipo, desde cuándo se decide subir y aire que se le busca a los lados. */
  pad: { w: 316, stand: 96, notice: 620, room: 26 },
  /**
   * (L5·28) Los desvíos del tramo largo: ancho de la veta de ámbar y del mirador (px, a escala), dónde espera el equipo desde el
   * centro de cada uno, aire que se les busca a los lados, entre los dos y a las puntas del tramo, lo que el mirador puede tapar de la
   * orilla de un paraje y lo más lejos que le queda la manada.
   */
  /** (L5·29) Los bultos de la línea de suministro, junto al embarcadero: ancho y lo que se apartan de él. */
  cargo: { w: 104, gap: 2 },
  fork: { vein: 130, lookout: 168, stand: 44, air: 8, ends: 30, apart: 16, over: 22, view: 640 },
  /** Cartel de la encrucijada, desde el primer yacimiento de la región, y centro de la pradera de su manada. */
  sign: 572,
  herd: 2230,
  /** Lo que se pasea cada animal mientras pasta (px). */
  graze: 34,
  /** Pradera sin parajes para la manada de cada región (px). */
  pasture: 440,
  /** Lo que cambia de una semilla a otra (px): guarida (hacia el oeste), estaciones cercanas, tramo en vehículo y manada. */
  vary: { lair: 260, near: 45, drive: 220, herd: 160 },
  /** Terreno interactivo por isla, y charcos (solo se ven si llueve). */
  terrain: 13,
  puddles: 7,
  /** Al cargar una partida de antes, el equipo aparece a estos pasos de su estación (px). */
  steps: 120,
  /** Lo que se considera «ya estamos» al volver a planear el camino (px). */
  slack: 40,
  /** Un paraje se vuelve a poder estudiar cuando el equipo se ha alejado esta parte de la isla. */
  forget: 0.3,
} as const

/**
 * El paisaje de cada isla (`world/Scape.ts`): zonas que se suceden a lo largo de la costa y lo que crece en ellas, planta a
 * planta, en cada plano. Cada plano se mueve a una parte de la velocidad del suelo (`plane`); con ese largo de isla todos dan
 * la vuelta a la vez que ella y su lámina de 480 px cae siempre en su sitio.
 */
export const SCAPE = {
  plane: { far: 0.15, hills: 0.3, mid: 0.45, ground: 1, near: 1.3 },
  /** Zonas por isla (mínimo y máximo), lo que puede variar el largo de una y lo que dura el paso de una a otra (partes de vuelta). */
  zones: [10, 12] as readonly [number, number],
  uneven: 0.45,
  blend: 0.016,
  /** Lo que tarda la luz en pasar de una hora del día a la siguiente (s). */
  turn: 5,
} as const

/**
 * La mina de cada isla (`world/Mine.ts`): diez niveles bajo la bocamina (del −1 al −10), en casillas de 24 px (69 cm). Una
 * galería mide tres casillas de alto (2 m: cabe cualquiera con casco) y va separada de la siguiente por dos de roca. Todo
 * sale de la semilla de la isla; de lo que haya picado el equipo se guarda qué casillas están abiertas.
 */
export const MINE = {
  tile: 24,
  /** Casillas a cada lado del pozo, medio ancho del pozo y filas en total. */
  half: 84,
  shaft: 2,
  rows: 55,
  galleries: 10,
  /** Las primeras cinco se generan aparte de las demás: así, las minas empezadas cuando solo había cinco siguen igual. */
  band: 5,
  /** Terrenos que se atraviesan bajando y niveles que dura cada uno. */
  zones: ['roots', 'stone', 'crystal', 'ember', 'amber'],
  perZone: 2,
  /** Fila del techo de la primera galería, filas de alto y filas de una galería a la siguiente. */
  first: 3,
  tall: 3,
  pitch: 5,
  /** Anchurón junto al pozo que se abre con cada galería (casillas a cada lado, desde el pozo). */
  station: 5,
  /** Columnas que hay que abrir en una galería para profundizar el pozo hasta la siguiente. */
  unlock: [14, 16, 18, 20, 22, 24, 26, 28, 30] as readonly number[],
  /** Golpes que aguanta cada cosa, lo que endurece la roca en cada galería y lo que pica una persona de cada golpe. */
  hits: { soft: 1.4, stone: 2, hard: 3, bone: 2, amber: 2.4, ore: 3 },
  tough: [1, 1.12, 1.26, 1.42, 1.6, 1.72, 1.84, 1.96, 2.08, 2.2] as readonly number[],
  /** Parte de tierra blanda y de roca dura en cada galería (el resto, piedra). */
  rock: [[0.72, 0.03], [0.5, 0.08], [0.3, 0.14], [0.16, 0.26], [0.1, 0.36], [0.1, 0.38], [0.14, 0.4], [0.1, 0.44], [0.16, 0.42], [0.12, 0.48]] as readonly (readonly [number, number])[],
  /** s que dura un golpe de pico y en qué momento de la vuelta se clava (lo marca la animación `dig`). */
  swing: { secs: 3, hit: 0.578 },
  /** Lo que rinde quien sabe de esto. */
  knack: { paleontologist: 1.2, engineer: 1.2 } as Readonly<Partial<Record<string, number>>>,
  /** Golpe de un clic, en golpes de pico; s entre clics que cuentan y casillas que se pueden dejar marcadas. */
  click: 1.2,
  clickEvery: 0.16,
  marks: 12,
  /** Una veta cada tantas columnas de galería (de media), y casillas que ocupa. */
  veinEvery: 6.5,
  vein: [2, 6] as readonly [number, number],
  /** De cada veta, las que son de ámbar (el doble en el Cañón de Ámbar), y cuánto más hay en los niveles del ámbar. */
  amberShare: 0.24,
  amberDeep: 1.7,
  /** Peso de cada categoría de mineral (común, raro, precioso) en cada galería. */
  tiers: [[1, 0.14, 0], [0.85, 0.5, 0.05], [0.7, 0.75, 0.14], [0.55, 0.8, 0.3], [0.45, 0.8, 0.55], [0.38, 0.8, 0.66], [0.32, 0.78, 0.78], [0.26, 0.76, 0.9], [0.2, 0.74, 1.02], [0.14, 0.72, 1.15]] as readonly (readonly [number, number, number])[],
  /** Cavidades por galería y ancho (casillas). */
  caves: [2, 3] as readonly [number, number],
  cave: [6, 12] as readonly [number, number],
  /** Un esqueleto por galería: 10 × 4 casillas (240 × 96 px, la lámina del Laboratorio). */
  bones: { w: 10, h: 4, from: 16, to: 60 },
  /** Entibado y antorchas que pone el equipo solo (cada tantas casillas), y madera que cuesta una antorcha a mano. */
  frameEvery: 6,
  torchEvery: 7,
  torchWood: 1,
  maxTorches: 320,
  /** Piezas que da cada casilla de mineral. */
  pieces: [1, 3] as readonly [number, number],
  /** Fondos por casilla y nivel de la expedición: mineral de cada categoría, ámbar, hueso y una cavidad o un esqueleto enteros. */
  funds: { tier: [190, 380, 900] as readonly number[], amber: 460, bone: 34, cave: 900, skeleton: 2600 },
  /** Muestras de ADN: ámbar, hueso, cavidad y esqueleto. La primera pieza de cada mineral da además estos fondos por nivel. */
  dna: { amber: 14, bone: 1, cave: 12, skeleton: 60 },
  xp: { tile: 0.12, ore: 3, cave: 10, skeleton: 30 },
  firstFind: 1500,
  /** Agotada la isla entera, la mina se cierra y se abre en otra veta: premio en fondos por nivel. */
  spent: 60000,
  /** Mejoras de la mina (pico, lámpara, vagoneta y entibado): niveles, efecto por nivel y precio en piezas por categoría y en fondos. */
  tools: {
    max: 5,
    pick: 0.18,
    lamp: 0.2,
    cart: 0.12,
    props: 0.2,
    cost: [[12, 0, 0], [26, 4, 0], [40, 14, 0], [60, 30, 3], [90, 55, 10]] as readonly (readonly [number, number, number])[],
    funds: [3000, 14000, 60000, 240000, 900000] as readonly number[],
  },
  /** Visitas automáticas: s de juego hasta la primera, entre una y otra, y lo que duran dentro; y lo que dura una mandada a mano sin tocar nada. */
  auto: { first: 1200, every: 1500, stay: 150 },
  manualStay: 420,
  /** Ascensor: velocidad, aceleración (px/s) y s que se espera a que suba todo el mundo. */
  lift: { speed: 74, accel: 46, wait: 40, halfW: 52 },
  /** Vagoneta: paso de quien la empuja (px/s), cuántas paladas caben y largo (px). */
  cart: { push: 30, room: 8, w: 50, reach: 26 },
  /** Piedra que se aprovecha de cada vagoneta. */
  cartStone: 3,
  /** Vista bajo tierra: parte del ancho en la que se queda el frente, velocidad (px/s), s que tarda en asentarse y s hasta volver sola. */
  view: { front: 0.7, speed: 150, settle: 1.1, idle: 25, stride: 0.45, run: 520 },
  /** Dónde trabaja cada cual, en px por detrás del frente: quienes pican, quien palea, la vagoneta y la zona de los demás. */
  /** Px que se dejan libres junto al borde de la ventana al buscar un sitio en la galería. */
  edgeRoom: 26,
  posts: { dig: [31, 43] as readonly number[], under: 15, shovel: 84, cart: 138, zone: [96, 470] as readonly [number, number] },
  /** Cuántos pican a la vez (y con encargos pendientes), s de tajo antes de pasar el pico a otro y paladas a la vista. */
  diggers: 2,
  diggersBusy: 3,
  shift: [34, 58] as readonly [number, number],
  rubble: 7,
  /** Sin que nadie juegue en la mina, casillas alrededor del tajo que responden al ratón (el resto deja pasar los clics). */
  reach: 5,
} as const

/**
 * El cielo de cada isla (`world/Sky.ts`): cinco niveles de pilares de roca entre las nubes (del +1 al +5), a los que se
 * sube en helicóptero. Alturas y anchos en px (35 = 1 m). Todo sale de la semilla de la isla; de lo que haga el equipo se
 * guarda cuánto lleva cada puente y cada hallazgo.
 */
export const SKY = {
  levels: 5,
  /** Paisaje de cada nivel, de abajo arriba. */
  zones: ['jungle', 'spires', 'clouds', 'nests', 'floating'],
  /** Altura del primer nivel (30 m) y de uno al siguiente (20 m). */
  base: 1063,
  step: 709,
  /** Cuánto se levanta en la ventana la línea del suelo para que se vean los bordes y el mar de nubes (px). */
  raise: 12,
  /** Pilares a cada lado del de aterrizaje; ancho de la cima y del vacío hasta el siguiente. */
  side: [2, 3] as readonly [number, number],
  top: [560, 740] as readonly [number, number],
  home: 900,
  gap: [240, 410] as readonly [number, number],
  /** Dónde está el pilar de aterrizaje respecto del helipuerto de la isla, y el helicóptero y el campamento respecto de su centro. */
  drift: [130, 310] as readonly [number, number],
  pad: -190,
  camp: 205,
  /** Aire que se deja entre el borde y lo que se encuentra en la cima, y lo que cae el puente en el medio. */
  shore: 150,
  sag: 9,
  /** Cosas que recoger a mano en cada cima. */
  picks: [1, 3] as readonly [number, number],
  /** Trabajo de cada hallazgo (s de una persona) y lo que cuesta en cada nivel; cuántos se ponen a la vez. */
  work: { nest: 150, fossil: 180, grove: 150, ruin: 160, spring: 130, geode: 170, beacon: 190, summit: 230, camp: 90 },
  tough: [1, 1.12, 1.26, 1.42, 1.6] as readonly number[],
  hands: 4,
  /** Puente: px que arma una persona por segundo y cuántas lo arman; largo de una tabla. */
  build: 3.1,
  builders: 3,
  plank: 9,
  /** Vuelo en ala delta de quien lleva la primera cuerda: px/s, s que tarda en prepararse y lo que se eleva (px). */
  glide: { speed: 64, ready: 2.6, rise: 20 },
  /** Lo que ayuda un clic (parte de una tarea entera) y s entre clics que cuentan. */
  click: 0.022,
  clickEvery: 0.16,
  /** Fondos por nivel de la expedición de cada hallazgo, muestras de ADN y experiencia; crece con la altura. */
  funds: { nest: 700, fossil: 1500, grove: 600, ruin: 1250, spring: 520, geode: 1100, beacon: 900, summit: 5200, camp: 350, bridge: 260, pick: 90, balloon: 620 },
  dna: { nest: 44, fossil: 34, spring: 22, summit: 80 },
  xp: { find: 14, bridge: 5, summit: 60 },
  rise: [1, 1.25, 1.55, 1.9, 2.3] as readonly number[],
  /** Madera de una arboleda, minerales de una roca flotante, y agotado todo el cielo de una isla: premio en fondos por nivel. */
  wood: 6,
  gems: [3, 6] as readonly [number, number],
  spent: 42000,
  /** Lo que se trae: fibra, orquídeas y piedra de cielo por hallazgo (de menos a más), y a partir de qué nivel salen las dos últimas. */
  goods: { fiber: [3, 6], orchid: [1, 3], stone: [1, 2] } as Readonly<Record<'fiber' | 'orchid' | 'stone', readonly [number, number]>>,
  /** Mejoras (alas, cuerdas, prismáticos y depósito): efecto por nivel y precio en fibra, orquídeas y piedra, y en fondos. */
  tools: {
    max: 5,
    wing: 0.2,
    rope: 0.2,
    scope: 0.15,
    tank: 0.2,
    cost: [[8, 0, 0], [18, 3, 0], [30, 10, 0], [46, 20, 3], [70, 36, 9]] as readonly (readonly [number, number, number])[],
    funds: [4000, 18000, 75000, 280000, 1000000] as readonly number[],
  },
  /** Visitas automáticas: s de juego hasta la primera, entre una y otra y lo que duran; y lo que dura una mandada a mano sin tocar nada. */
  auto: { first: 2100, every: 2400, stay: 135 },
  manualStay: 480,
  /**
   * Helicóptero: velocidad en vertical (y en un trayecto largo) y aceleración (px/s), s en coger vueltas,
   * lo que se eleva antes de irse y con qué calma se posa, dónde está la puerta desde su centro y s que se espera a la gente.
   */
  heli: { speed: 150, long: 200, accel: 62, spool: 2.8, hop: 58, land: 26, door: 14, wait: 45 },
  /** Vista: parte del ancho en la que vuela el helicóptero y en la que queda el trabajo. */
  /**
   * La vista en los pilares: parte del ancho en la que vuela el helicóptero y en la que queda lo que se mira. Quienes trabajan
   * (a `stand` px del borde del pilar) nunca se van a menos de `keep` px de la orilla de la ventana; por estrecha que sea, `reach`
   * px de juego. Quien descansa deja libres `edge` px junto a la orilla.
   */
  view: { heli: 0.42, focus: 0.5, stand: 120, keep: 170, reach: 40, edge: 100 },
  /** Globo sonda que pasa a la deriva: cada cuántos s, a qué velocidad y a qué altura sobre la cima. */
  balloon: { every: [50, 95] as readonly [number, number], speed: 17, y: 62 },
} as const

// ---------------------------------------------------------------- Lista 5 · Fase 2 (11–20): la mina y el cielo por dentro

/**
 * (L5·11) Vía de cable de una galería: dos vagonetas atadas al mismo cable, que se cruzan a mitad de camino en un
 * apartadero. Se tiende sola detrás del tajo.
 */
export const RAIL = {
  /** Casillas que la vía va por detrás del tajo, y las que hacen falta desde el pozo para montar el cable. */
  lag: 4,
  link: 16,
  /** Mineral de más que se aprovecha en una galería con cable. */
  yield: 0.1,
  /** Velocidad y aceleración (px/s), s que espera una vagoneta a medio llenar y s que tarda en vaciarse. */
  speed: 42,
  accel: 16,
  wait: 34,
  pause: 4,
  /** Largo del apartadero (px), cada cuántos px se puede plantar y lo que se separan en él las dos vías. */
  siding: 208,
  step: 96,
  part: 8,
} as const

/** (L5·12) Bóveda sellada: una por isla, detrás de una losa en la pared del fondo de una galería honda. */
export const VAULT = {
  /** Galerías en las que puede estar (−5 a −10), casillas desde el pozo y ancho de la losa. */
  from: 4,
  near: [13, 46] as readonly [number, number],
  w: 6,
  /** Nivel del pico o del entibado que la abre a la primera; si no, a la segunda bajada llevan cuñas. */
  tool: 3,
  visits: 2,
  /** Golpes que aguanta, cuántos se ponen a la vez y a qué distancia de su centro (px). */
  hits: 30,
  hands: 3,
  stand: [52, -52, 80] as readonly number[],
  /** Premio: fondos por nivel de la expedición, muestras y, si toca un filón, piezas de los minerales hondos de la isla. */
  funds: 5200,
  dna: 40,
  xp: 40,
  lode: [16, 24] as readonly [number, number],
} as const

/** (L5·13) Lagos subterráneos de los niveles −7 a −10, con pasarela de luces y un animal marino fosilizado en la orilla. */
export const SUNKEN = {
  from: 6,
  w: [10, 13] as readonly [number, number],
  near: [11, 62] as readonly [number, number],
  odds: 0.72,
  /** Fondos por nivel al dar con uno; muestras del animal marino y s que tarda el equipo en sacarlas si nadie lo toca. */
  funds: 1500,
  dna: 64,
  xp: 14,
  /** Cuántos se ponen a ello y a qué distancia del centro (px). */
  stand: [-24, 30] as readonly number[],
  wait: 26,
} as const

/** (L5·17) Raíces fosilizadas de los niveles −1 y −2: cada una suelta semillas de plantas antiguas para el Parque. */
export const ROOTS = {
  galleries: 2,
  each: [5, 7] as readonly [number, number],
  seeds: [1, 2] as readonly [number, number],
  /** s que tarda el equipo en recoger cada una que quede a la vista. */
  every: 26,
  dig: 7,
  funds: 120,
} as const

/** (L5·17) Arboleda fósil de un recinto: semillas que cuesta, y bienestar y atractivo que da. */
export const GROVE = { seeds: 4, welfare: 3, appeal: 0.04, kinds: 12 } as const

/** (L5·17) Resina que gotea en los Jardines del Cielo (+5): cada cuántos s, a qué velocidad cae (px/s) y lo que vale. */
export const RESIN = {
  tier: 4,
  every: [13, 24] as readonly [number, number],
  fall: 26,
  from: 104,
  /** s que se queda en el suelo; si nadie la coge, el equipo aprovecha esta parte. */
  rest: 7,
  idle: 0.35,
  funds: 420,
  dna: 9,
} as const

/** (L5·14) Sismógrafo: desde qué puntuación una veta es rica, casillas de la ventana en que se mide y peso de cada cosa. */
export const SEISMO = { span: 7, rich: 27, amber: 2.4, tiers: [0.8, 1.9, 4] as readonly number[] } as const

/** (L5·19) Puestos de relevo de los niveles −5 y +3: el equipo repone lámparas y aguante sin volver a la superficie. */
export const RELAY = {
  gallery: 4,
  tier: 2,
  /** Dónde está respecto del pozo (px) y dónde se pone cada cual. */
  at: -150,
  seats: [-66, -40, -14, 16, 44, 70] as readonly number[],
  /** Dónde está el refugio del cielo respecto del centro del pilar de aterrizaje (px). */
  camp: 4,
  /** s que dura el descanso y parte del tiempo de la visita que devuelve. */
  rest: 20,
  refill: 0.75,
  /** Lo que cuesta montarlos: minerales por categoría o materiales del cielo, y fondos. */
  mine: { cost: [24, 10, 1] as readonly [number, number, number], funds: 22000 },
  sky: { cost: [20, 6, 2] as readonly [number, number, number], funds: 28000 },
} as const

/** (L5·15) Corrientes térmicas de los niveles +3 a +5: suben por el vacío y llevan el ala delta. */
export const THERMAL = {
  from: 2,
  /** Medio ancho (px), cuánto se acelera el vuelo dentro y lo que se eleva de más (px). */
  half: 62,
  boost: 2,
  lift: 15,
  /** Nido escondido en la cornisa de un pilar: px desde el borde, por debajo de la cima, muestras y fondos por nivel. */
  ledge: 20,
  below: 15,
  dna: 26,
  funds: 640,
} as const

/** (L5·16) Observatorio meteorológico de altura (+4 o +5). */
export const OBSERVATORY = {
  tiers: [3, 4] as readonly number[],
  /** Dónde está respecto del centro del pilar de aterrizaje (px). */
  at: 4,
  cost: { fiber: 16, stone: 6 },
  funds: 60000,
  /** Cada cuánto se puede pedir un clima (ms de reloj), lo que dura (s de juego) y climas que anuncia. */
  everyMs: 3600_000,
  seconds: 300,
  ahead: 2,
} as const

/**
 * (L5·18) Canopy de los pilares: la mitad de los vacíos se cruza colgado de un cable y la otra mitad por un puente, nunca
 * las dos cosas en el mismo. El cable va de torre a torre, solo por encima del vacío.
 */
export const ZIPLINE = {
  /** Lo más rápido que se cruza y lo que se tarda en coger y perder velocidad (px/s, px/s²). */
  speed: 84,
  accel: 30,
  /** Alto del cable en las torres; de los pies a la polea de quien cuelga, y lo que la lleva por delante; de la torre al borde (px). */
  mast: 72,
  hang: 66,
  grip: 9,
  stand: 18,
  /** Lo que cede en el medio, y lo que cuelga de más mientras se tensa (px). */
  sag: 24,
  slack: 26,
  /** Parte de la obra que se va en levantar las torres; el resto es pasar y tensar el cable. */
  towers: 0.45,
  /** s que se tarda en engancharse, px entre uno y el siguiente en el cable, y entre los que hacen cola. */
  clip: 1.1,
  apart: 96,
  queue: 25,
} as const

/** Mover la vista por la isla sin el equipo (`world/IslandView.ts`). */
export const ISLAND_VIEW = {
  /** Una pulsación de la flecha (parte del ancho), velocidad al mantenerla (px/s) y s en cogerla. */
  stride: 0.55,
  run: 560,
  ease: 0.35,
  /** s que tarda en llegar a un sitio, como poco y como mucho, y velocidad media (px/s). */
  minGlide: 0.7,
  maxGlide: 2.6,
  speed: 620,
  /** Más lejos que esto (anchos de ventana) se funde y se aparece ya cerca (px). */
  jump: 2.2,
  approach: 170,
  /** Sin tocar nada, la vista vuelve sola con el equipo (s). */
  idle: 25,
  /** Alto (px desde el suelo) de la zona que se puede tocar mientras se mira lejos del equipo. */
  hitH: 62,
  /** Alto de guaridas, parajes y embarcadero para el clic. */
  hitTop: 104,
} as const

/**
 * «Cámara quieta»: nada de lo que se ve se desliza al avanzar. `margin`: px que se dejan a cada lado; `room`: los que tienen que
 * quedar por delante tras cambiar de encuadre (como mucho `roomShare` del ancho); `inset`: desde qué parte del ancho se arrima el
 * grupo al borde del que viene; `spare`: px que no merecen otro cambio; `stay`: px que se andan, como poco, entre un cambio y el
 * siguiente; `lead`: px desde la orilla a los que se ve, como poco, a quien va delante; `settle`: s parados hasta volver al
 * encuadre de siempre; `leap`: px de golpe que ya no son andar. `dock`: lo mismo en la mina y el cielo: parte del ancho que se
 * puede ir lo que se mira sin cambiar de encuadre (en el cielo, `air` px o más, mientras quede a `shore` px de la orilla), cuánto
 * de eso se le deja por delante y a cuántos px ya no se ve ni a la jaula ni al helicóptero. `park`: parte del ancho que salta el
 * paseo del Parque y s que se queda en cada sitio. `rover`: px a los que aparece el Rover por la izquierda, parte del ancho que
 * cruza y la que puede irse lo que se mira en una isla.
 */
export const STILL_CAMERA = {
  margin: 20,
  room: 150,
  roomShare: 0.3,
  inset: 0.12,
  spare: 30,
  stay: 64,
  lead: 60,
  settle: 0.3,
  leap: 60,
  dock: { band: 0.26, lead: 0.7, air: 140, shore: 300, gone: 96 },
  park: { stride: 0.72, stay: 24 },
  rover: { inset: 80, out: 0.94, band: 0.24 },
} as const

/** Por debajo de este ancho (px de escena) la ventana es pequeña: avisos y carteles más estrechos, y un aviso cada vez. */
export const SMALL_SCENE = 600

/** Lo excavado se queda en su sitio y pasa de largo; solo se borra si el camino es más corto que esto (px). */
export const DUG_CLEAR = 200

/** Parajes del camino (`Landmarks.ts`): lugares propios de cada isla entre estación y estación. */
export const LANDMARK = {
  /** Camino despejado (px) entre uno y otro. */
  gap: [210, 470] as readonly [number, number],
  /** Se pintan cuando están a tantos px de asomar. */
  ahead: 320,
  behind: 60,
  /** Px que se dejan libres a los lados de la guarida, del embarcadero y de la bocamina. */
  lairRoom: 70,
  /** Dónde se para el equipo que va a estudiarlo (parte de su ancho). */
  stand: 0.35,
  /** Camino medio (px) entre uno y el siguiente, para la previsión rápida. */
  every: 640,
  /** Frecuencia de los seis de cada isla. */
  weights: [30, 26, 22, 18, 10, 5] as readonly number[],
  /** Ancho de cada uno, a escala (35 px = 1 m). */
  span: {
    log: 256, spring: 240, arch: 286, boneyard: 284, grove: 238, nests: 222, camp: 246, outcrop: 208, tracks: 226, pools: 248, lookout: 186, pillars: 236,
    reef: 276, kelp: 236, bow: 296, clams: 214, skeleton: 288, vents: 234, sponges: 262,
  },
  /** Bruma que los separa del primer término. */
  haze: 0.13,
  /** Al pasar: ADN de la especie del tramo y fondos × nivel. */
  dna: 3,
  funds: 28,
  /** Estudiarlo con un clic: lo mismo, por este factor, y experiencia × nivel. */
  study: 2,
  xp: 3,
  /** La primera vez que se ve: ADN y fondos × nivel. Los seis de una isla: ADN. */
  /** Rastros (créditos hacia el Parque) para la especie de la isla a la que menos le falte. */
  traces: 1,
  foundDna: 8,
  foundFunds: 60,
  setDna: 50,
  /** Zona de clic del distintivo (px) y altura de su centro sobre el suelo. */
  pin: 20,
  pinY: 67,
  /** Separación mínima (px) entre el distintivo y el poste del cartel de la encrucijada. */
  pinSign: 54,
} as const

/**
 * La maravilla de cada isla: un lugar único (`world/Landmarks.ts`), siempre en la pradera de una de sus manadas, que elige la
 * semilla. Verla por primera vez da ADN de la especie que se sigue, fondos × nivel y experiencia × nivel, y queda en el Atlas.
 */
export const WONDER = {
  /** Doce metros de largo y todo el alto de la escena (px; 35 por metro). */
  span: 420,
  height: 125,
  haze: 0.05,
  /** Aire (px) que se le busca a los lados con todo lo demás de la isla. */
  room: 40,
  dna: 60,
  funds: 260,
  xp: 12,
  /** Todas vistas: ADN, además. */
  allDna: 200,
  /** Su lupa va a un lado (fracción del ancho): en el centro está lo que se viene a ver. */
  pin: 0.13,
  /** La manada de su pradera pasta a los lados: a partir de aquí (px desde el centro) y algo más junta. */
  aside: 214,
  squeeze: 0.7,
} as const

/** (Extra·5) Encrucijada: el cartel con dos destinos posibles. */
export const CROSSROADS = {
  /** Se cierra cuando el líder está a esta distancia del poste. */
  reach: 34,
  offscreen: 44,
  fadeSeconds: 0.9,
  turnSeconds: 0.5,
  /** Tablas, medidas desde el suelo: alto de cada una y borde inferior de la elegida y de la otra. */
  boardW: 50,
  boardH: 20,
  mainY: 60,
  otherY: 37,
  /** Lo que sobresale la punta de cada tabla desde el poste. */
  tip: 36,
} as const

/** (L3·9–16) Fase 2: genética avanzada, fósiles y laboratorio vivo. */
export const LAB = {
  /** (9) Probabilidad de pieza de esqueleto por fuente. */
  skeletonChance: { fossil: 0.08, tarpit: 0.15, boss: 0.12, destination: 0.35 },
  /** (9) Bono permanente de cada esqueleto completo. */
  skeletonBonus: 0.04,
  /** (10) Rasgos nuevos. Topes al sumar varias especies con el mismo rasgo. */
  vigorousHp: 0.1,
  vigorousCap: 0.3,
  packWelfare: 10,
  bioluminescentNight: 0.2,
  silentCrit: 0.08,
  silentCap: 0.24,
  /** (L4·54) Seis rasgos más. Los que suman varias especies tienen tope. */
  alpinistYield: 0.1,
  alpinistCap: 0.3,
  amphibianWelfare: 15,
  majesticVip: 0.15,
  majesticCap: 0.45,
  quickHatch: 0.1,
  livingFossil: 0.05,
  livingFossilCap: 0.15,
  poise: 0.15,
  poiseCap: 0.3,
  /** (L4·53) Combinaciones que guarda el Banco de Semillas. */
  bankSlots: 3,
  /** (L4·51) Catalizador Supremo: Ámbar Puro que cuesta asegurar un Ámbar Cristalino en el huevo actual. */
  supremeAmber: 20,
  /** (L4·58) Resonancia Genética: coste, duración (s), tope acumulable (s), +ADN y puntos de probabilidad de morfo. */
  resonanceCost: 3,
  resonanceSeconds: 900,
  resonanceMax: 3600,
  resonanceDna: 0.25,
  resonanceMorph: 0.15,
  /** (L4·57) El relevo automático no llena un recinto por encima de esto (salvo la especie marcada como objetivo). */
  autoEggMax: 6,
  /** (11) Catalizador de Morfo: multiplica la probabilidad de morfo y su coste. */
  catalystMult: 3,
  catalystAmber: 2,
  catalystFossils: 4,
  /** (12) Cámara Climática: incubación más rápida con el bioma de origen; auto con Paleontólogo Nv. 15. */
  chamberBonus: 0.15,
  chamberAutoLevel: 15,
  /** (13) Refinado: ADN por cada Ámbar Puro; inyección de Ámbar Puro a la incubadora. */
  dnaPerAmber: 10,
  injectCost: 1,
  injectBoost: 0.2,
  /** (14) Linaje: atractivo por generación y tope. */
  lineageAppeal: 0.03,
  lineageCap: 0.15,
  /** (15) Micro-ámbar: cada 30 min activos; espera 2 min y se recoge sola; +10 % ADN durante 5 min. */
  sampleEvery: 1800,
  sampleWait: 120,
  sampleBoost: 0.1,
  sampleBoostSeconds: 300,
  /** (16) Inclusiones: probabilidad por fuente y bono por inclusión. */
  inclusionChance: { vein: 0.2, excavation: 0.25, fossil: 0.04 },
  inclusionHatch: 0.01,
  inclusionLuck: 0.01,
} as const

/**
 * (L3·17–24) Santuario profundo: Museo de Esqueletos, Cúpula climática, Monorraíl y Tour VIP, Puestos
 * de visitantes, Parada panorámica, Taller del Safari, Festivales estacionales y Comentarios.
 */
export const SANCTUARY = {
  /** (17) Museo: se abre con el primer esqueleto restaurado; cada esqueleto expuesto suma fondos y VIPs. */
  museumFundsPerSkeleton: 0.03,
  museumVipWeightPerSkeleton: 0.5,
  /** Parada del Museo en el Safari: propina VIP (× nivel del parque) y buena voluntad. */
  museumTip: 60,
  museumGoodwill: 1,
  /** (18) Cúpula de Refugio Climático. */
  domeLevel: 4,
  domeCost: { funds: 25000, wood: 60, stone: 80 },
  domeFactor: 0.5,
  /** Penalización de bienestar objetivo por mal tiempo (la Cúpula la reduce a la mitad). */
  weatherWelfare: { clear: 0, fog: 0, aurora: 0, rain: 4, storm: 12, ash: 10, sandstorm: 10, spores: 0, mineral: 6, eclipse: 0 },
  /** (19) Monorraíl: nivel del parque, bono de fondos, velocidad (px/s) y pausa entre pasadas (s). */
  monorailLevel: 5,
  monorailFunds: 0.1,
  trainSpeed: 34,
  trainGapMin: 14,
  trainGapMax: 30,
  /** Tour VIP: cada 8–12 min, abierto 60 s; propina = minutos de ingresos (mínimo fijo). */
  tourMin: 480,
  tourMax: 720,
  tourWindow: 60,
  tourMinutes: 3,
  tourMinTip: 150,
  /** (20) Puestos: Cafetería (Familias) y Tienda de Fósiles (Fotógrafos), 5 niveles. */
  stallMax: 5,
  stallTipPerLevel: 0.25,
  stallFundsBase: 800,
  stallFundsGrowth: 2.2,
  stallWood: 10,
  stallStone: 8,
  /** (21) Parada panorámica: pausa extra del Rover (s) y valor de la foto de 3 estrellas. */
  panoramaPause: 2.6,
  panoramaValue: 95,
  /** (22) Taller del Safari: 3 niveles por mejora. */
  workshopMax: 3,
  workshopSpeed: 0.2,
  workshopHarvest: 0.25,
  workshopDna: 0.1,
  workshopFundsBase: 1500,
  workshopFundsGrowth: 3,
  workshopWood: 20,
  workshopStone: 15,
  /** (23) Festivales estacionales automáticos. */
  festivalBloom: 0.15,
  festivalNight: 0.2,
  festivalMigration: 0.15,
  festivalAurora: 0.2,
  /** (24) Comentarios de visitantes: uno cada 40–70 s, se guardan los 5 últimos. */
  commentMin: 40,
  commentMax: 70,
  commentKeep: 5,
} as const

// ---------------------------------------------------------------- Cuarta lista · Fase 7 (61–70): santuario avanzado
/** (L4·61) Distritos temáticos: recintos seguidos con el mismo hábitat, que además es su preferido. */
export const THEME = { min: 3, appeal: 0.15, welfare: 5 } as const

/** (L4·62) Guardería del Parque: las crías recién nacidas juegan juntas sus primeros minutos. */
export const NURSERY = {
  level: 3,
  cost: { funds: 6000, wood: 40, stone: 30 },
  /** Segundos de vida que pasan en la guardería, y cuántas se dibujan a la vez. */
  seconds: 20 * 60,
  shown: 6,
  /** Con crías dentro: propinas de las Familias, y cuántas más vienen. */
  familyTips: 0.2,
  familyWeight: 1.5,
  /** Dónde están los dos charcos (fracción del ancho) y el margen (px) con la valla. */
  puddles: [0.255, 0.579],
  margin: 58,
  /** (L5·36) Con tantas crías a la vez se anima: aparecen un tercer charco, un balancín y un móvil colgante (s de fundido). */
  lively: 3,
  fade: 1.8,
  extraPuddle: 0.795,
  mobile: 0.474,
  /** Tronco balancín: dónde está, a cuántos px del centro se sientan, altura del eje, grosor, inclinación (rad), vaivén y subida (s). */
  seesaw: { at: 0.695, seat: 35, up: 13, r: 5, tilt: 0.2, period: 2.5, mount: 0.45, stayMin: 9, stayMax: 14 },
  /** Ronda del Veterinario: primera visita y cada cuánto (s), paso (px/s), crías por visita, s de revisión y de apuntar, y bienestar. */
  vet: { first: 9, everyMin: 75, everyMax: 130, speed: 38, kids: 3, check: 4.4, note: 2.6, spin: 0.36, welfare: 2, patience: 8 },
  /** Bolas de heno: patada (px/s), bote, gravedad, rozamiento y radio (px). */
  balls: 2,
  kick: 96,
  hop: 92,
  gravity: 300,
  bounce: 0.5,
  drag: 0.9,
  ballR: 7,
  /** Carrera de una cría tras la bola (px/s) y alcance de su morro (px). */
  run: 54,
  reach: 15,
  /** Saltos en el charco: segundos por salto y altura (px). */
  hopSeconds: 0.5,
  hopHeight: 7,
} as const

/** (L4·63) Clínica Veterinaria de Campo. */
export const CLINIC = {
  level: 4,
  cost: { funds: 24000, wood: 90, stone: 90 },
  /** Los incidentes se resuelven solos un 30 % antes. */
  autoMult: 0.7,
  /** Vacuna preventiva: segundos sin incidentes en ese recinto y coste (× nivel del parque). */
  vaccineSeconds: 4 * 3600,
  vaccineCost: 90,
} as const

/** (L4·64) Ventajas de los dos últimos niveles y recintos que se pueden fijar en exhibición. */
export const SUMMIT = {
  genomicsLevel: 7,
  genomicsHatch: 0.15,
  heritageLevel: 8,
  heritageFunds: 0.1,
  pins: 10,
  pinsHeritage: 12,
} as const

/** (L4·65) Visita de Inspectores: miércoles y sábado (0 = lunes) o tras cobrar varios contratos. */
export const INSPECTION = {
  days: [2, 5],
  contracts: 3,
  minSpecies: 3,
  seconds: 180,
  /** Umbrales de cada criterio para 1, 2 y 3 puntos: bienestar medio, cercas al día y hábitats distintos. */
  welfare: [55, 75, 90],
  fences: [0.6, 0.85, 1],
  habitats: [2, 4, 5],
  /** Puntos (de 9) para los rangos B, A y S. */
  ranks: [4, 7, 9],
  /** Por rango (C, B, A, S): subvención en minutos de ingresos y mínima (× nivel), Medallas y buena voluntad. */
  minutes: [2, 5, 10, 20],
  minFunds: [60, 150, 300, 600],
  medals: [0, 1, 2, 4],
  goodwill: [0, 1, 2, 3],
  /** Paseo del grupo por el parque (px/s), separación (px) y segundos que se paran a anotar. */
  crew: 3,
  walk: 17,
  gap: 17,
  noteEvery: [6, 11],
  noteSeconds: 4.5,
} as const

/** (L4·66) Encuesta de la semana: fondos de los recintos de la familia más pedida. */
export const SURVEY = { funds: 0.2 } as const

/** (L4·69) Ronda General: se repone lo que está por debajo de `low` hasta `fill` (fracciones del tope). */
export const ROUND = { low: 0.5, fill: 0.85 } as const

// ---------------------------------------------------------------- Tercera lista · Fase 4 (25–32): endgame
/** (L3·27) Variantes Ancestrales de la Sima Geotérmica y especie migratoria (L3·29). */
export const ANCESTRAL = {
  hp: 1.3,
  atk: 1.15,
  funds: 1.6,
  dna: 2,
  /** Peso de aparición de la especie migratoria en la isla a la que llegó. */
  migrantWeight: 3,
} as const

export const ENDGAME = {
  // (25) Expedición Semanal del Archipiélago: 2 modificadores por semana ISO (lunes) y 3 premios.
  weeklyTiers: 3,
  /** Expediciones completadas en la reserva para abrir la semanal (o la Sima ya abierta). */
  weeklyMinRuns: 5,
  weeklyMedals: [3, 5, 8] as readonly number[],
  weeklyFossils: [5, 8, 12] as readonly number[],
  weeklyAmber: [0, 2, 5] as readonly number[],
  // (26) Encargos de la Dra. Mar Arce: premios por hito (fondos × nivel de parque, medallas, Ámbar Puro).
  researchFunds: 2500,
  researchMedals: 3,
  researchAmber: 2,
  // (28) Árbol de Patentes: 5 rangos por rama; el rango k cuesta k patentes.
  treeRanks: 5,
  ecoFunds: 0.06,
  ecoBreed: 0.08,
  genoDna: 0.08,
  genoMorph: 0.1,
  expDamage: 0.05,
  expXp: 0.06,
  /** (L4·79) Santuario y Visitantes: puntos de reputación, propinas, cría natural y velocidad del Safari, por rango. */
  visitReputation: 0.1,
  visitTips: 0.1,
  visitBreed: 0.08,
  visitSafari: 0.06,
  /** Reasignar fuera de la Nueva Reserva cuesta Medallas (al fundar una reserva es gratis). */
  respecMedals: 10,
  // (30) Récords de sector guardados (los más recientes).
  sectorRecords: 24,
  // (31) Tienda de Medallas de Campo.
  shopPalette: 12,
  shopStatue: 20,
  shopArch: 16,
  shopLanterns: 10,
  shopBait: 4,
  shopBaitLures: 2,
  shopCatalyst: 6,
  /** Paletas exclusivas del Guardarropa (se suman a las 8 normales). */
  exclusivePalettes: 4,
} as const

/** (L4·46–47) Metas de los cosméticos de cuenta: pinturas de los vehículos y marcos de fotografía. */
export const COSMETICS = {
  paint: { jungle: 60, gobi: 25, arctic: 5, obsidian: 20, gold: 3 },
  /** (L5·49) Estilos del Parque: hallazgos estudiados, horas de enfoque y esqueletos completos. */
  style: { canyon: 150, steel: 10, amber: 5 },
  frame: { polaroid: 10, timber: 100, fern: 5, bone: 1, gold: 15, aurora: 7, field: 3, dossier: 2, submarine: 50, volcanic: 25, permian: 5 },
} as const

// ---------------------------------------------------------------- Cuarta lista · Fase 8 (71–80): economía científica
/**
 * (L4·71) Centro de I+D: 15 tecnologías permanentes en 3 ramas de 5. Cada escalón cuesta [fondos, fósiles, material];
 * `lean` reparte el material en [madera, piedra] según la rama.
 */
export const TECH = {
  cost: [[12_000, 4, 24], [90_000, 10, 70], [700_000, 20, 180], [5_000_000, 36, 420], [28_000_000, 60, 900]] as readonly (readonly [number, number, number])[],
  lean: { infra: [0.75, 1.25], bio: [1.25, 0.75], field: [1, 1] },
  // Infraestructura
  solar: 0.3,
  feeders: 0.2,
  water: 0.15,
  fence: 0.25,
  grid: 0.08,
  // Biociencia
  cryo: 2,
  thermal: 0.1,
  biobank: 0.1,
  telemetry: 3,
  nests: 0.25,
  // Campo
  mapping: 0.05,
  depot: 20,
  ballistics: 0.06,
  medic: 0.08,
  airlift: 0.15,
} as const

/** (L4·72) Barco de Suministros: 3 trueques por bloque de 2 h, uno de cada. Las cantidades crecen con el nivel del Parque. */
export const BARTER = {
  rotateMs: 2 * 60 * 60 * 1000,
  rollbackToleranceMs: 5 * 60 * 1000,
  slots: 3,
  /** Multiplicador del material y de lo científico por nivel del Parque (1–8). */
  material: [1, 1.5, 2.5, 4, 6, 9, 13, 18] as readonly number[],
  science: [1, 1, 1.5, 1.5, 2, 2, 3, 3] as readonly number[],
  /** Precio en fondos: minutos de la producción actual, con un mínimo. */
  fundsMin: 600,
  supplyMinutes: 4,
  woodMinutes: 8,
} as const

/** (L4·73) Subvenciones: 10 proyectos de 3 etapas. Metas por etapa y premios (fondos: el mayor entre el mínimo y los minutos). */
export const GRANTS = {
  stages: 3,
  goals: {
    marine: [3, 7, 11],
    feathered: [5, 12, 22],
    permian: [2, 5, 9],
    sky: [3, 6, 10],
    rift: [20, 200, 1000],
    genebank: [10, 45, 140],
    observatory: [500, 5000, 20000],
    births: [10, 60, 180],
    route: [40, 110, 200],
    variation: [4, 15, 40],
  } as Readonly<Record<string, readonly [number, number, number]>>,
  funds: [20_000, 150_000, 1_000_000],
  minutes: [20, 45, 90],
  fossils: [8, 20, 40],
  medals: [5, 10, 20],
  amber: [0, 5, 10],
  /** Exclusivos de la tercera etapa: marcos de foto y número de paletas del Guardarropa. */
  frames: ['reef', 'whorl', 'altitude', 'observatory', 'voyage'],
  palettes: 5,
} as const

/** (L4·74–75) Desafíos: Simulacro de Contención (5 Jefes seguidos) y Expedición Sin Fin. */
export const RAID = {
  // Simulacro
  rushBosses: 5,
  /** Expediciones completadas en la reserva para abrirlo. */
  rushMinRuns: 12,
  /** Poder de cada Jefe, como fracción del nivel más duro ya conquistado. */
  rushPower: [0.85, 1, 1.15, 1.3, 1.5] as readonly number[],
  /** Los Jefes del Simulacro pegan más de lo que les toca por poder: sin refuerzos, cada golpe cuenta. */
  rushAtk: 2,
  /** Vida que recupera el escuadrón entre Jefe y Jefe, y parte de cada cura que llega durante el Simulacro. */
  rushHeal: 0.2,
  rushMedicine: 0.25,
  rushMedals: [1, 1, 2, 2, 4] as readonly number[],
  rushFossils: [2, 2, 3, 4, 7] as readonly number[],
  /** Botín de fondos y ADN de los Jefes del Simulacro (son dinosaurios del santuario: no valen lo que uno salvaje). */
  rushLoot: 0.4,
  // Sin Fin
  /** Niveles que sube la dificultad en cada oleada y cada cuántas llega un Jefe. */
  endlessStep: 0.3,
  endlessMark: 5,
  /** Se empieza a esta fracción del récord (en un múltiplo de 5). */
  endlessCheckpoint: 0.5,
  /** …y nunca donde un Jefe pida más de esta fracción del poder actual del escuadrón. */
  endlessEase: 0.7,
  /** Ámbar Puro por marca de 5 oleadas: hasta la 25, hasta la 50 y a partir de ahí. */
  endlessAmber: [1, 2, 3] as readonly number[],
  endlessAmberAt: [25, 50] as readonly number[],
  /** Segundos del cartel final antes de volver a la expedición. */
  outro: 4,
} as const

/** (L4·76) Retos RETO-XXXX: el código guarda la semana en la que se hizo (cuenta hasta 16); la especie objetivo aparece más y siempre antes del Jefe. */
export const RETO = {
  weeks: 16,
  weight: 6,
  /** Premios por superar un reto, y cuántos se cobran por semana. */
  medals: 2,
  fossils: 4,
  rewardsPerWeek: 3,
  /** Retos guardados con su mejor marca. */
  kept: 12,
} as const

/** (L4·77) Reciclaje: parte del material que devuelve un insumo y lo que vale un lote de 10 raciones. */
export const RECYCLE = {
  supply: 0.6,
  batch: 10,
  wood: 3,
  stone: 3,
  /** Fondos de emergencia por lote: el mayor entre el mínimo y estos segundos de producción. */
  fundsMin: 60,
  fundsSeconds: 6,
} as const

/** (L4·78) Hitos de presupuesto: fondos generados en toda la cuenta. Se turnan Rover, almacén y cola de huevos. */
export const BUDGET = {
  marks: [100_000, 500_000, 2_000_000, 8_000_000, 25_000_000, 75_000_000, 200_000_000, 500_000_000, 1_200_000_000, 3_000_000_000, 8_000_000_000, 20_000_000_000] as readonly number[],
  speed: 0.02,
  storage: 0.05,
  queue: 1,
} as const

/** (L4·80) Resumen de la última jornada: ausencia que la cierra, lo mínimo jugado para contarla y lo que se queda (s). */
export const RETURN = { awaySeconds: 3600, minPlayed: 5 * 60, cardSeconds: 16 } as const

/**
 * (L5·1) Revelación progresiva de la Tableta: hitos que destapan cada módulo avanzado, segundos entre una presentación y
 * la siguiente, y lo que se queda la tarjeta en pantalla.
 */
export const PANELS = {
  gear: 5,
  pureAmber: LAB.resonanceCost,
  rdPark: 3,
  servicesPark: 2,
  inspectSpecies: INSPECTION.minSpecies,
  tradeRuns: 1,
  watchRuns: 3,
  challengeRuns: ENDGAME.weeklyMinRuns,
  cladeSeen: 6,
  gap: 40,
  cardSeconds: 24,
  giftSeconds: 60,
} as const

/**
 * (L5·27) Guardia nocturna de campo: cuánto más aparecen la fauna nocturna y el Plumaje Luminoso, y los faroles que jalonan
 * el camino (px entre uno y otro, y lo que se desvía cada uno).
 */
export const NIGHT_WATCH = { fauna: 0.2, morph: 0.2, pitch: 236, jitter: 58 } as const

/** (L5·3) Travesía marítima entre dos islas: lo que dura (s) y fila desde la que un clic la salta (encima solo hay cielo). */
export const VOYAGE = { seconds: 7, clickTop: 30 } as const

/**
 * (L5·4) Cría dirigida: registro de nacidos por recinto, probabilidad de heredar el morfo de un progenitor (el Ámbar Cristalino,
 * mucho menos) y su adaptación, ADN que cuesta (veces el de un huevo) y bienestar que pide la pareja.
 */
export const LINEAGE = { keep: 14, morph: 0.3, crystal: 0.06, region: 0.4, dna: 1.5, minWelfare: 60 } as const

/**
 * (L5·31, 34, 35, 40) Hoja de vida: cuántas se guardan por especie, días de cortesía para celebrar un aniversario que cayó con
 * el juego cerrado, confianza que regala el de cada mes y el de cada año, y desde cuántos adultos hay líder.
 */
export const LIFE = { keep: 16, grace: 3, month: 1, year: 4, herd: 3 } as const

/**
 * (L5·31) Carácter: con qué frecuencia hace lo suyo en cada decisión (una sola tirada aparte, que no toca las demás) y cuánto
 * dura (s). `night`: lo que duerme de más el dormilón y de menos el vigía. `wish`: cada cuánto pide lo que va con él.
 */
export const PERSONA = {
  chance: { curious: 0.26, sleepy: 0.24, glutton: 0.3, playful: 0.26, lookout: 0.28, photogenic: 0.24 },
  seconds: { peek: 4, nap: [6, 11], frolic: 3.4, watch: 5.6, pose: 3.6 },
  night: 0.2, wish: 0.35, frolic: 1.7, hop: { small: 6, medium: 4, large: 0, huge: 0 }, hopSeconds: 0.46,
} as const

/**
 * (L5·32) Saludos entre recintos vecinos: cada cuánto (s) con el Parque a la vista, lo que esperan al otro, lo que dura y a qué
 * paso van. (L5·35) Marcha tras el líder: cuántas escenas de manada son suyas, la llamada, lo que tarda en arrancar cada uno y el
 * paso.
 */
export const SOCIAL_LIFE = {
  greetEvery: [24, 46], greetFirst: 9, greetRetry: 5, greetWait: 34, greetSeconds: 5.2, greetPace: 1.35,
  lead: 0.6, call: 1.1, lag: 0.7, pace: 1.15, feed: 6, flock: 1.25,
} as const

/**
 * (L5·5) Fenómenos del archipiélago: cada cuánto (s), lo que dura cada estampa y su efecto, y los efectos: incubación, fotos,
 * bienestar y ADN de cada hallazgo de la marea. `rainSeconds`: lo que tiene que haber llovido para que salga el arcoíris.
 */
export const PHENOMENA = {
  minSeconds: 600, maxSeconds: 720, retry: 30, fade: 5, boonSeconds: 300, rainSeconds: 25, rainbowGap: 300,
  seconds: { comets: 150, flock: 130, lowTide: 130, rainbow: 150 },
  hatch: 0.2, photo: 0.15, welfare: 10, finds: 7, dna: 2, reach: 90,
} as const

/** (L5·6) El claro del campamento: su ancho y, desde su borde izquierdo, dónde se hace cada cosa (px). */
export const CAMP = { width: 1100, sniff: 908, pet: 672, curl: 850, look: 1010 } as const
/**
 * (L5·6) Visitantes del campamento: segundos de descanso hasta que viene uno, lo que se queda en cada sitio, a qué paso anda
 * (px/s), la despedida al volver alguien y lo que se encuentra en sus huellas.
 */
export const CAMP_VISIT = {
  after: 600, retry: 60, speed: 17, bye: 26, pause: 0.7, leave: 3.6, dna: 3, photo: 72,
  stay: { look: 9, sniff: 26, pet: 24, curl: 120 },
} as const

/**
 * (L5·10) Pedestales de la plaza: cuántos hay y lo que pide cada pieza: rangos S de los Inspectores, inclusiones de ámbar
 * distintas, islas cartografiadas y emergencias contenidas.
 */
export const PEDESTAL = { slots: 4, goal: { trophy: 1, fountain: 8, model: 12, bell: 10 } } as const

/**
 * (L5·10) Paquetes cosméticos (`packs/*.json`): cuántos archivos y de qué tamaño (bytes), piezas de cada clase por paquete,
 * signos de un nombre, lado del dibujo de un emblema y sus signos mínimos. Contrastes: texto sobre los fondos, figura sobre
 * su campo, y hasta qué luminancia es oscuro (o desde cuál, claro) un fondo que deja leer los avisos.
 */
export const PACK = {
  format: 'amber-frontier-pack', version: 1, maxFiles: 32, maxBytes: 32768,
  max: { themes: 4, uniforms: 8, crests: 8 }, nameMax: 28, figure: 11, figureMin: 12,
  minContrast: 4.5, crestContrast: 1.8, darkTo: 0.046, lightFrom: 0.54,
} as const

/** (L5·61) Niveles a los que cada especialista escribe una página de su diario. */
export const DIARY_LEVELS: readonly number[] = [10, 25, 40, 60, 80]
/** (L5·68) Letras de un nombre propio. */
export const SQUAD_NAME_MAX = 14
/**
 * (L5·62) Al volver de un descanso de al menos `min` s, quien lidera se despide del campamento: dura `seconds`; cada cual
 * se levanta `step` s después del anterior y el bocadillo sale a los `talk` s.
 */
export const HOMECOMING = { min: 60, seconds: 5.4, step: 0.28, rise: 0.45, talk: 0.7, lines: 2 } as const
/** (L5·63) Lo que hace falta para que cada recuerdo aparezca en el claro del campamento. */
export const KEEPSAKE = { skeletons: 5, parkLevel: 6, reserveLevel: 4 } as const
/** (L5·65) Velocidad de la incubadora por cada rango de maestría del equipo, con alguien trabajando. */
export const MASTERY_HATCH = 0.02
/** (L5·67) Hitos con carta: morfos míticos, especies vistas, el fondo de la mina, la cima del cielo y horas de foco. */
export const LETTER = { crystal: 1, species: 50, mine: 10, sky: 5, focus: 100 } as const
/**
 * (L5·70) Insignias de servicio: comportamientos estudiados, sectores, km; rescates, nacimientos, cuidados; fotos de tres
 * estrellas, fotos, especies con retrato de tres estrellas; bloques picados, esqueletos de la mina, inclusiones de ámbar;
 * emergencias contenidas, incidentes, simulacros; calibraciones, puentes y tirolinas, tecnologías.
 */
export const SERVICE_GOAL = {
  studies: 120, sectors: 40, km: 400,
  rescues: 50, hatched: 60, cares: 150,
  stars3: 100, photos: 600, portraits: 40,
  blocks: 1000, digs: 12, inclusions: 8,
  contained: 25, incidents: 60, drills: 10,
  calibrations: 120, spans: 40, techs: 9,
} as const

/** (L5·7) Bitácora de la Reserva: hitos que guarda. */
export const RESERVE_LOG = { keep: 40 } as const

/**
 * (L5·8) Visita a otra Reserva: prefijo de su código, recintos que lleva, lo más largo que se lee de un texto pegado y el ritmo
 * de las tareas del Rover allí (como con actividad). `species`: con cuántas propias aparece en la Tableta.
 */
export const VISIT = { prefix: 'PARQUE-', pens: 6, maxText: 4000, pace: 1.5, species: 3 } as const

/** (L5·9) «Atenuar»: a qué nivel queda todo el sonido (sin silenciarlo). */
export const DUCK = { level: 0.2 } as const

/**
 * «El Acecho» (`StalkSystem.ts`): el estudio de un animal salvaje desde un puesto camuflado. Medidas en px (35 = 1 m),
 * tiempos en s. Dura siempre lo mismo, sea cual sea el Poder del equipo: aquí no se gana por fuerza sino por paciencia.
 */
export const STALK = {
  /** px por encima del animal que también valen al hacer clic: ahí está el ojo que avisa. */
  eyeHit: 34,
  /**
   * Expediciones completas antes del primero (antes, lo que cuenta es el primer dinosaurio), probabilidad en cada safari (y si
   * la especie es esquiva: de otra forma no hay quien la estudie) y safaris seguidos sin ninguno tras los que toca seguro.
   */
  from: 3,
  chance: 0.12,
  shy: 0.5,
  atLeast: 3,
  /** A quién se sigue: parte de las veces que es un gran cazador (si los hay), y cuánto más se busca a quien le falta algo por enseñar o no se ha visto nunca. */
  hunters: 0.45,
  want: { missing: 2, unseen: 3 },
  /** Tras un acecho encargado desde el Mapa: safaris que han de pasar para encargar otro. */
  rest: 2,
  /** Rastro a pie, lo mínimo si la estación siguiente está cerca, últimos metros agachados y paso en cada tramo (px/s). */
  trail: 400,
  trailMin: 110,
  creep: 92,
  pace: { trail: 45, creep: 21 },
  /** Lo más que se espera a que todos se bajen y se junten (s), px que puede ir rezagado el último y los que se adelanta el primero. */
  gather: 7,
  stray: 90,
  lead: 46,
  /** Del primero del equipo al animal: parte de lo que queda de pantalla y tope; y aire que se deja entre el animal y lo que haya en la estación siguiente. */
  gap: { share: 0.54, max: 380, clear: 24 },
  /** s de observación tranquila que hacen falta para llegar a lo que se vino a ver: con un cazador y con los demás. Desde qué parte de ellos asoma quien falte. */
  studySeconds: { hunter: 26, other: 20 },
  entrance: 0.62,
  /** s que dura cada estado del animal, y los de más si le ha extrañado algo. */
  mood: { first: [6, 8], feed: [5, 8], sniff: [1.6, 2.3], look: [2.8, 3.8], doubt: 1.4 } as {
    readonly first: readonly [number, number]; readonly feed: readonly [number, number]
    readonly sniff: readonly [number, number]; readonly look: readonly [number, number]; readonly doubt: number
  },
  /** s que pasan desde que levanta la cabeza hasta que se sabe si alguien se ha movido. */
  reflex: 0.9,
  /** Probabilidad de quedarse quietos sin que nadie lo mande, y lo que suman o restan la noche, la experiencia, el viento y los nervios. */
  check: { base: 0.78, hidden: 0.07, skill: 0.07, wind: 0.16, alarm: 0.08, min: 0.5, max: 0.96 },
  /** Nivel de quien rastrea con el que ya no se aprende más de esto, y lo que tapan la noche y la niebla (0–1). */
  mastery: 40,
  cover: { night: 0.6, fog: 1 },
  /** Alarma (0–1): lo que sube al partirse una rama, lo que baja por segundo mientras come y lo que sube con el viento en contra. */
  alarm: { snap: [0.52, 0.7] as readonly [number, number], fade: 0.012, wind: 0.012 },
  /** A la orden («¡quietos!»): lo que se adelanta el estudio y lo que se calma el animal. */
  still: { study: 0.06, alarm: 0.14 },
  /** Foto a escondidas mientras come: lo que se anota, lo que se oye el obturador, cuántas da el carrete y cada cuánto. */
  shot: { study: 0.05, alarm: 0.07, max: 4, cooldown: 2.6, value: 0.5 },
  /** s entre cambios del viento y lo que gira por segundo. */
  wind: { every: [9, 16] as readonly [number, number], turn: 0.16 },
  /** Latidos: s entre uno y otro en calma y con el miedo en el cuerpo; y s entre los resoplidos del animal. */
  beat: { calm: 1.5, scared: 0.52 },
  breath: [4.5, 7.5] as readonly [number, number],
  /** s que dura lo que se presencia, y en qué parte de ellos sale la foto. */
  scene: 7,
  photoAt: 0.58,
  /** Px que se acerca al mirar y que corre tras una presa; px/s a los que se marcha después y s que el equipo aguarda escondido. */
  step: 12,
  lunge: 170,
  stroll: 44,
  outro: 3.4,
  /**
   * Descubiertos: s que ruge antes de arrancar; s que se tarda en salir pitando con todos dentro, velocidad del vehículo y
   * px que se aleja, s en girar, en recoger a la gente y en coger velocidad; dónde queda en la pantalla y lo que se ve del
   * animal detrás; velocidad y aceleración de este, s que persigue, distancia a la que nunca llega, px que gana y pierde,
   * y s de respiro al parar.
   */
  charge: 1.7,
  flee: { view: 46, board: 1.1, pace: 150, turn: 1.5, pickup: 1.5, ramp: 1.5, ground: 820, look: 0.56, run: 240, accel: 260, seconds: 5.8, gap: 44, surge: 16, rest: 6 },
  /** Lo que aprieta cada animal (0–1): por lo que haría si los descubre. */
  danger: { charge: 1, bluff: 0.84, bolt: 0.62 },
  /**
   * El que amaga: s que brama, que corre hacia el puesto y que resopla ya parado; px que avanza y los que deja hasta el
   * equipo; px/s a los que se va y s hasta que el equipo se atreve a moverse.
   */
  bluff: { roar: 1.3, run: 1.6, snort: 1.7, reach: 170, clear: 52, leave: 58, rest: 3 },
  /** El que se espanta: s que tarda en reaccionar, px/s a los que huye según su talla y lo que acelera, px que sube y a qué ritmo si vuela, y s hasta que el equipo se recobra. */
  bolt: { start: 0.5, run: { small: 215, medium: 225, large: 185, huge: 130 }, accel: 330, climb: 30, rise: 34, rest: 3.6 },
  /**
   * Recompensa. Dura lo que tres safaris y vale por ellos: fondos, ADN, experiencia y estudios que suma para el Parque;
   * la primera vez que se presencia algo, y lo que queda si los descubren.
   */
  loot: { funds: 10, dna: 4, credits: 4, first: 0.3, partial: 0.4, partialMin: 0.35, xp: 9 },
} as const

/**
 * El carácter de cada especie (`TRUST_OF`) decide cómo se la estudia. A la sociable se va a la vista y sin prisa: nunca se
 * asusta, se acaba antes y vale menos. A la prudente, a escondidas. A la esquiva, solo con mucho sigilo: hay que
 * aguantarle la mirada más a menudo y con menos margen, pero su estudio es el que más vale.
 */
export const TRUST = {
  /** Lo que cuesta documentarla en un safari, y lo que vale su acecho (partes de lo normal). */
  work: { sociable: 0.85, wary: 1, elusive: 1.15 },
  loot: { sociable: 0.45, wary: 1, elusive: 1.7 },
  /** En el puesto: lo que cambia la probabilidad de que nadie haga ruido y lo que se tarda en estudiarla. */
  check: { sociable: 0, wary: 0, elusive: -0.19 },
  seconds: { sociable: 1, wary: 1, elusive: 1.15 },
  /**
   * De cerca: px de paseo hasta ella, parte de la pantalla (y tope) a la que se paran, s de estudio, s que come entre visita
   * y visita, s que se queda curioseando y los que se queda al acabar, cuánto se lleva visto cuando aparece el segundo de la
   * escena, px/s a los que se acerca y hasta dónde (partes de la distancia de un safari, como poco, y de la que había), y lo
   * que adelanta un bocado (el clic) y cada cuánto se le puede dar.
   */
  open: {
    trail: 150, share: 0.36, max: 240, seconds: 11, first: [1.4, 2.2], feed: [2.4, 3.4], greet: [6, 7.4], bye: 3, entrance: 0.25, pace: 34, near: 0.94, meet: 0.58,
    treat: { study: 0.14, cooldown: 2.4 },
  } as {
    readonly trail: number; readonly share: number; readonly max: number; readonly seconds: number
    readonly first: readonly [number, number]; readonly feed: readonly [number, number]; readonly greet: readonly [number, number]
    readonly bye: number; readonly entrance: number; readonly pace: number; readonly near: number; readonly meet: number; readonly treat: { readonly study: number; readonly cooldown: number }
  },
  /**
   * En un safari, con todo el equipo a la vista. La sociable come de la mano cada tanto. La esquiva levanta la cabeza nada
   * más verlos: s hasta que se decide (nadie se mueve; un clic a tiempo y no pasa nada), probabilidad de que huya con toda la
   * manada, lo que ayudan la noche o la niebla y la experiencia, cada cuánto vuelve a mirar, lo que queda anotado si se va
   * y s que el equipo se queda mirando cómo se aleja.
   */
  herd: {
    hand: { every: [5, 9], step: 20, seconds: [2.4, 3.4] }, reflex: 1.7, spook: 0.88, hidden: 0.2, skill: 0.2, look: [6, 9], loot: 0.3, outro: 2,
  } as {
    readonly hand: { readonly every: readonly [number, number]; readonly step: number; readonly seconds: readonly [number, number] }
    readonly reflex: number; readonly spook: number; readonly hidden: number; readonly skill: number
    readonly look: readonly [number, number]; readonly loot: number; readonly outro: number
  },
} as const

/**
 * «Cara a cara»: a veces un animal carga de verdad contra el equipo. Quien juega tiene unos segundos para elegir entre huir
 * en el vehículo y plantarle cara; si no toca nada, el equipo decide según sus posibilidades.
 */
export const ATTACK = {
  /**
   * Quién carga. Descubiertos tras un rastro, un cazador siempre; quien amaga, esta parte de las veces va en serio. En un
   * safari a la vista: la parte de las veces en que un cazador esquivo ataca en vez de huir, y la de los safaris en que un cazador, o un
   * animal con cuernos, púas o corazas, está de malas y se encara en cuanto los mira.
   */
  bluff: 0.5,
  /** Quien sigue a un cazador a veces es el cazado: parte de los rastros en que sale a su encuentro, y cuánto queda entonces por andar (0–1). */
  ambush: 0.45,
  ambushAt: [0.4, 0.62] as readonly [number, number],
  shy: 0.6,
  stare: { charge: 0.55, bluff: 0.4 },
  /** Safaris que pasan como poco entre una carga y la siguiente. */
  rest: 1,
  /** s para elegir, y los que tarda el equipo si ya sabe lo que quiere quien juega; s que brama nada más verlos. */
  choose: 6.5,
  brisk: 3.4,
  menace: 1.5,
  /** Con menos posibilidades que estas, el equipo se va por su cuenta. */
  dare: 0.55,
  /** Cargas que hay que pararle según su talla, y veces que puede colarse antes de que haya que irse. */
  need: { small: 2, medium: 2, large: 3, huge: 3 },
  lives: 2,
  /**
   * Probabilidad de parar una carga: la de un equipo justo para el nivel, lo que cambia por cada punto de preparación que
   * falte o que sobre (hasta `edgeMax`), por su talla y por cada grado de rareza.
   */
  stop: { base: 0.68, short: 0.36, ahead: 0.09, edgeMax: 2, size: { small: 0.06, medium: 0.03, large: 0, huge: -0.03 }, rare: 0.012, min: 0.3, max: 0.9 },
  /** Un dardo sedante: lo que ayuda en cada carga que quede, y cuántos admite. */
  dart: { calm: 0.05, max: 4 },
  /**
   * s que se prepara la primera vez y las siguientes, que corre, que se queda parado al frenarlo y que pasan desde que se
   * cuela hasta que se aparta; y en qué parte de la carrera se sabe si se para.
   */
  round: { first: [2.4, 3], gather: [2, 2.9], rush: 1.7, judge: 0.66, halt: 1.7, slip: 2.7 } as {
    readonly first: readonly [number, number]; readonly gather: readonly [number, number]
    readonly rush: number; readonly judge: number; readonly halt: number; readonly slip: number
  },
  /**
   * El sitio: px que ha de haber de carrera como poco; los que deja hasta el equipo si nadie lo para; parte de medio cuerpo que se
   * ve siempre detrás del pecho, por pequeña que sea la ventana; parte de la carrera que lleva hecha cuando lo paran; px/s a los que
   * sale a su encuentro, y a los que vuelve a su sitio según su talla; y px que retrocede el equipo cada vez que se cuela.
   */
  run: { min: 60, clear: 30, shown: 0.4, half: 0.62, entry: 150, back: { small: 96, medium: 92, large: 82, huge: 66 }, yield: 12 },
  /**
   * El golpe, cuando los alcanza: s desde que llega hasta que muerde o embiste (primero se echa atrás: se ve venir), cuántas
   * veces más despacio que en una oleada se ve, y px que se mete entre la gente.
   */
  blow: { at: 0.72, slow: 1.7, into: 8, beside: 34 },
  /** Huyendo: probabilidad de que alcance el vehículo y se lleve parte de la carga, y s de persecución a los que lo hace. */
  catch: { base: 0.42, ahead: 0.16, min: 0.12, max: 0.6, at: 2.4 },
  /**
   * Bajo el agua: s que baja la jaula cuando los pillan fuera de ella, y px que se zarandea al recibir un golpe. Si la suya
   * estaba a menos de `near` px, no baja otra: la acercan a `tow` px/s.
   */
  cage: { drop: 1.9, sway: 7, settle: 1.5, near: 70, tow: 60 },
  /** Px alrededor del animal en los que vale el clic: va deprisa y hay que acertarle. */
  hitPad: 10,
  /** Calmado: s que se queda mirándolos, y cuándo le hacen la foto. */
  calm: 4,
  photoAt: 1.2,
  /**
   * Recompensa. Si se le calma: el botín del acecho entero (o el de lo que quedaba de manada, y algo más), con el ADN multiplicado;
   * estudios que suma; y ADN de la primera vez. Si se van a tiempo, lo que se conserva de una manada. Si gana él, nada.
   */
  loot: { herd: 1.4, dna: 1.3, credits: 2, first: 0.35, fled: 0.4 },
} as const

/**
 * Los dinosaurios también ganan (`FieldRisk.ts`). Parte de lo recogido en la salida que se pierde según lo que pase: los derriba, hiere
 * a alguien (y entonces el equipo se retira), alcanza el vehículo mientras huyen, o tumba a todo el grupo en una estación de contención.
 * Además rompe las mochilas: esa misma parte se queda por el camino de todo lo que recojan hasta volver, premio incluido (`torn`: lo más
 * que llega a perderse así). `drip`: s entre dos cosas que se les van cayendo.
 */
export const HURT = {
  loss: { knock: 0.1, wound: 0.35, cargo: 0.15, rout: 0.2 },
  torn: 0.6,
  drip: 4.5,
  /** s de juego que tarda en curarse, lo que rinde mientras (1 = del todo) y heridos a la vez como mucho. */
  heal: 600,
  fit: 0.6,
  max: 2,
  /** Raciones de una cura completa recién herido (menos cuanto menos le quede). */
  cure: 14,
  /** s que pasa en el suelo quien recibe el golpe, y px/s a los que sale despedido. */
  down: 2,
  shove: 120,
  /** s hasta que le vendan la herida. */
  dress: 5,
  /** Safaris de tregua después de que gane un animal. */
  peace: 2,
} as const

/**
 * Lo que se presencia desde el puesto (`StudyActs.ts`), en px. En una ventana estrecha: parte del segundo que ha de verse
 * (`shown`). Duelo: parte de su medio cuerpo que deja libre hasta el puesto (negativa: en la esquina la cola queda por
 * detrás de las matas), lo que se solapan las cabezas al chocar, desde dónde se retan, lo que empujan y tiembla el
 * empujón, y a cuánto se va el que cede (`seconds`: lo que dura la escena). Carreras: lo más que se apiñan y cuánto le saca
 * (partes de la suma de sus medios cuerpos), lo que corren y lo que brincan. Picado y banco de peces: cuánto suben, bajan y
 * se abren.
 */
export const STUDY_ACT = {
  shown: 0.5,
  duel: { tail: -0.45, lock: 10, stand: 34, push: 24, shove: 3, leave: 120, seconds: 7 },
  romp: { tight: 0.72, ahead: 0.82, run: 58, hop: 4 },
  dive: { up: 16, down: 31 },
  shoal: { from: 0.12, to: 0.78, wide: 40, high: 11 },
} as const

/**
 * (L5·22) Escenas de manada (`HerdScene.ts`): cuatro momentos raros del safari. Tiempos en s, medidas en px, y lo que va
 * de 0 a 1 es una parte de la escena.
 */
export const HERD_SCENE = {
  /** Probabilidad en cada safari con al menos dos animales, y safaris seguidos sin ninguna tras los que toca seguro. */
  chance: 0.25,
  atLeast: 5,
  seconds: { courtship: 8, sentinel: 8, waterhole: 9, flyby: 10 },
  /** El instante bueno: un clic entonces se lleva la mejor foto; si nadie pulsa, la hace el equipo al terminar. */
  prime: {
    courtship: [0.58, 0.8], sentinel: [0.45, 0.72], waterhole: [0.55, 0.78], flyby: [0.12, 0.28],
  } as Readonly<Record<'courtship' | 'sentinel' | 'waterhole' | 'flyby', readonly [number, number]>>,
  /** Lo que vale la foto si la hace el equipo y si se pide en el instante bueno; y ADN de la primera vez (parte de lo que cuesta un huevo). */
  photo: { auto: 1.5, prime: 2.5 },
  first: 0.25,
  /** Mientras dura, el estudio no baja de esta parte: nadie se marcha a medias. */
  hold: 0.08,
  /** Px que se acercan en el cortejo, que avanza el vigía, que suben y bajan bajo el agua; y px/s a los que el segundo vuelve a su sitio. */
  lean: 7,
  stride: 13,
  waltz: 9,
  part: 26,
  /** s que se quedan ya en su sitio, mientras se giran, antes de seguir a lo suyo. */
  settle: 1.6,
  /** Radio del bebedero según lo grandes que sean, y lo mínimo que ha de verse del segundo (px). */
  pool: { small: 24, medium: 28, large: 32, huge: 36 },
  shown: 26,
  /** En una ventana estrecha: parte de medio cuerpo que se ve del segundo, y px que se le dejan al equipo a la izquierda. */
  fits: 0.5,
  team: 66,
  /** Vuelo rasante: px que deja hasta el suelo, px que sube al pasar sobre el equipo, lo que tarda en arrancar y lo que se retrasa el segundo; y px que pasa de largo. */
  swoop: { clear: 7, rise: 24, wait: 0.06, lag: 0.08, past: 70 },
  /** Desde qué altura de la escena se puede pulsar para la foto. */
  top: 30,
  /** Px a cada lado del que vuela en los que el equipo se agacha. */
  duck: 46,
} as const

// ---------------------------------------------------------------- Quinta lista · Fase 5 (41–50): parque, visitantes y gestión
/**
 * (L5·41) Hora de Comida: cada cuántos segundos activos entra un recinto (la primera, antes), cuánto dura y propinas. `settle`: lo
 * que el Parque lleva a la vista antes de empezar; `arrive`: lo que tarda en llegar la comida; `beat`: cada cuánto hay bocado
 * nuevo. `at`: dónde se sirve (parte del ancho del recinto; en los mixtos, de la orilla). `hurry`: paso del público que se acerca.
 */
export const MEAL = {
  every: 20 * 60, first: 6 * 60, seconds: 45, tips: 2, settle: 3, arrive: 6, leave: 4, beat: 3,
  at: { land: 0.42, shore: 0.5, lagoon: 0.5, aviary: 0.5 }, hurry: 2.4,
  /** A qué paso acuden los animales (× el suyo) y cuánto se separan (× su sitio), para que nadie estorbe a nadie. */
  pace: 2, apart: 1.04,
  /** Curiosos que se suman al público, y margen (px) que dejan a los lados del recinto. */
  crowd: 12, margin: 26,
} as const

/**
 * (L5·42) Visita guiada a pie: nivel del Parque, descanso entre una y otra (s), cuánta gente lleva, paradas por visita, paso (px/s),
 * segundos que se explica en cada una, propina por persona (× nivel) y separación en la fila (px).
 */
export const GUIDE = { level: 5, first: 25, every: 100, guests: [3, 4], stops: 4, walk: 15, talk: 8, tip: 4, gap: 13, reach: 40 } as const

/** (L5·43) Mirador Fotográfico: qué cuesta, cuántos Fotógrafos más vienen, fondos del Parque, y cada cuánto posa alguien y cuánto (s). */
export const VIEWPOINT = { level: 3, cost: { funds: 9000, wood: 60, stone: 45 }, photographers: 2, funds: 0.03, every: 7, pose: 3.6, half: 48 } as const

/** (L5·44) Exposición de la semana: lo que ganan de más los recintos y los esqueletos de la rama expuesta. */
export const EXHIBITION = { bonus: 0.25, salt: 0x3e44 } as const

/** (L5·45) Escaparate: propinas de la tienda mientras luce a tu Favorito. */
export const SHOWCASE = { tips: 0.1 } as const

/** (L5·46) Semáforo de reservas: horas activas que cubren; por debajo de `ok`, ámbar, y por debajo de `low`, rojo. */
export const COVER = { ok: 1, low: 0.25 } as const

/**
 * (L5·47) Lote de Excedentes: parte de los barcos que lo traen, lo mínimo que piden de cada cosa (× nivel del Parque), qué parte de
 * lo que hay si es más, y cuántas veces el mínimo hay que tener para que cuente como excedente.
 */
export const SURPLUS = { chance: 0.4, min: { wood: 160, stone: 240, dna: 40 }, share: 0.3, over: 1.5, piece: 0.65 } as const

/** (L5·48) Objetivo sorpresa de los miércoles y sábados: Medallas que suma, y cuánto tienen que pararse ante lo que piden (s). */
export const SURPRISE = { medals: 2, look: 3 } as const

/** (L5·50) Puertas Abiertas: segundos con el Parque a la vista, visitantes y lo que tardan en salir y recogerse las guirnaldas (s). */
export const OPEN_DAYS = { seconds: 300, visitors: 1.5, fade: 2.5 } as const

// ---------------------------------------------------------------- Quinta lista · Fase 6 (51–60): genética y enciclopedia viva
/**
 * (L5·52) Repetidos: con todo por encontrar no sale ninguno; cuanto más hay en la colección, más a menudo (hasta `chance`) aparece otro
 * ejemplar de algo que ya se tenía. Uno se talla en Esquirlas de Ámbar y con varios se prepara un Suero de Adaptación.
 */
export const SPARES = { chance: 0.6, shards: 3, serum: 3, serumMax: 5, region: 0.15, max: 999, salt: 0x52d1 } as const

/** (L5·53) Peso de los esqueletos de la isla en la que se busca frente a los demás. */
export const PIECE_GUIDE = { home: 4 } as const

/** (L5·54) Pregunta del día: empujón al huevo en curso, fósiles por acertar, opciones, y especies que hay que conocer para que pregunte solo por ellas. */
export const QUIZ = { egg: 0.1, fossils: 1, options: 3, pool: 8, salt: 0x9a17 } as const

/** (L5·56) Medallas por Continente: parte de las especies que hay que haber visto (bronce, plata, oro) y Medallas que da cada una. */
export const CONTINENT = { steps: [0.34, 0.67, 1], medals: [2, 4, 8] } as const

/** (L5·57) Tira de Safari: retratos de tres estrellas que se guardan y los que entran en cada tira. */
export const STRIP = { keep: 12, pick: 4 } as const

/** (L5·59) Nota de campo de cada especie: longitud máxima. */
export const NOTE_MAX = 60

/**
 * (L5·60) Paleobotánica: indicios que da cada sitio de la isla, los que hacen falta para dar con una planta (los decide la semilla del
 * mundo), semillas que trae el hallazgo y atractivo de más si la planta y el animal vivieron a la vez.
 */
export const PLANT_HUNT = {
  clues: { landmark: 1, study: 2, destination: 4, roots: 2, grove: 5 },
  need: [8, 13] as readonly [number, number],
  seeds: 4,
  era: 0.03,
  salt: 0x60f1,
} as const

/**
 * (L5·84) Coros del Parque (s): el primero de la tarde o del chaparrón, cada cuánto se repiten, si no había quien cantara, silencio
 * después, lo que dura el gesto; preferencia por que conteste otro recinto (px) y cuánto se abre el estéreo.
 */
export const PARK_CHOIR = {
  first: 14, duskEvery: [85, 160], rainEvery: [48, 100], retry: 20, hush: 3, pose: 1.9, sameHome: 700, pan: 0.75, seed: 0xc4012,
} as const

/** (L5·87) Micro-celebración: pétalos y ámbar que caen (la mitad con batería o en noche de oficina) y s entre una y la siguiente. */
export const CELEBRATE = { petals: 18, few: 8, spread: 74, gap: 12 } as const
