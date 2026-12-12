# Taskbar Hero — Reglas del proyecto

RPG idle de escritorio para Windows que vive pegado justo encima de la barra de tareas.
Stack: Electron + Vite + TypeScript + Canvas 2D (pixel-art, `imageSmoothingEnabled = false`).

## Reglas estrictas

### 1. Separación de responsabilidades
- `src/game/` contiene **solo lógica del juego**: estado, entidades, reglas, física, hit-testing.
  - Prohibido importar `electron`, tocar el DOM, `window`, `document` o `CanvasRenderingContext2D` desde aquí.
  - Debe poder ejecutarse (y testearse) en Node puro.
- `src/game/graphics/` contiene solo la parte **lógica** de los efectos (estado de animación,
  partículas, screen shake). Lo que necesita Canvas/Image/Web Audio vive fuera de `src/game/`:
  `src/render/sprites/` (carga de PNG y sprites procedurales) y `src/audio/` (sonido).
- `npm run typecheck` compila `src/game/` **sin** la librería DOM (`tsconfig.game.json`): si alguien
  usa `window`, `document` o `canvas` ahí, falla.
- La lógica se comunica hacia fuera con eventos, nunca llamando a audio/storage:
  `src/game/events/FxEvents.ts` (presentación: sonidos/UI, se vacían cada frame) y
  `src/game/events/GameEventBus.ts` (dominio: logros, bestiario, estadísticas, Steam se suscriben ahí).
  El guardado se hace fuera de la lógica: `src/platform/SaveStore.ts` escribe `userData/saves/save.json` vía IPC
  (`electron/saveStorage.ts`: escritura atómica, copias `save.bak.1/2.json`, recuperación) o `localStorage` en el navegador;
  la lógica solo produce/consume `SaveData` (`serialize` / `parseSaveText`).
  Textos visibles: siempre con `t('clave')` de `src/i18n` (claves en `locales/es.ts`, traducción obligatoria en `en.ts`),
  y añadirla también a `pt.ts`, `fr.ts` y `de.ts` (lo que falte se ve en inglés). Nunca escribir texto visible literal.
  Idiomas: es, en, pt, fr, de. Para añadir uno: entrada en `LOCALE_INFO` (`src/i18n/types.ts`) + `locales/<código>.ts`
  (`PartialDictionary`) registrado en `DICTIONARIES`. Datos de la lógica con getters `get name() { return t(...) }`.
- `src/engine/` infraestructura del navegador independiente del gameplay (game loop con `requestAnimationFrame`).
- `src/render/` dibuja el estado del juego en el Canvas. **Lee** el estado, nunca lo muta.
- `src/input/` traduce eventos del DOM a acciones del juego y gestiona el click-through.
- `electron/` es el proceso principal (ventana, tray, IPC). Nunca contiene lógica del juego.
- `shared/` solo contiene contratos (nombres de canales IPC y tipos) compartidos entre procesos.
- El renderer solo habla con el proceso principal a través de la API expuesta en `electron/preload.ts`
  (`contextIsolation: true`, `sandbox: true`, `nodeIntegration: false`).

### 2. Rendimiento
- El game loop corre a **máximo 30 FPS** (`TARGET_FPS` en `src/game/config.ts`, aplicado por `src/engine/GameLoop.ts`). No subirlo.
- Pausado = el loop se detiene por completo (sin `requestAnimationFrame` activo).
- Nada de asignaciones por frame innecesarias, timers extra ni polling en el proceso principal.
- Evitar dependencias pesadas; cada dependencia nueva debe justificarse.

- Partículas: máximo 60 activas (+15 ambientales del bioma), con pool sin asignaciones por frame.
- Screen shake: SOLO `ctx.translate()` sobre el canvas. NUNCA mover la ventana de Electron.
- El hook global de teclado/ratón (`electron/activityTracker.ts`) envía como máximo 1 IPC cada 200 ms
  y jamás lee qué tecla se pulsó. Las estadísticas solo cuentan "pulsos" genéricos.
- Oculto con la tecla del jefe (Ctrl+Shift+H) la simulación sigue con un tick de 1 Hz sin dibujar.

### 3. Click-through dinámico obligatorio
- Las áreas transparentes de la ventana **NUNCA** deben bloquear los clics hacia Windows.
- Estado por defecto: `setIgnoreMouseEvents(true, { forward: true })`.
- Solo cuando el cursor está sobre algo interactivo (entidad del Canvas con hit-test o elemento HTML con
  `data-interactive`) el renderer pide desactivar el ignore vía IPC; al salir lo vuelve a activar.
- La ventana mide 420 px (140 de juego + 280 para el panel) y nunca se redimensiona.
  La franja superior debe seguir 100% transparente y sin capturar clics salvo el panel abierto.
- El escenario (cielo, horizonte y plano medio con parallax) vive SOLO dentro de la franja de 140 px,
  con un desvanecido a alfa 0 en sus 24 px superiores; la franja superior de 280 px sigue 100% transparente.
  Ajustes permite "Solo Suelo / Transparente" (franja de suelo de 12 px) y opacidad 35–100%.
  Es decorativo: nunca entra en el hit-testing. Tiles horneados por (bioma, fase); por frame solo drawImage.
- Las hitboxes usan la posición BASE de las entidades (knockback y shake son solo visuales).
- Todo elemento nuevo clicable debe registrarse en el sistema de hit-testing (`src/input/`). Si no, no recibe clics.
- Las Definitivas se dibujan en `#ult-layer` (toda la ventana) con `pointer-events: none`: nunca capturan
  clics. Solo el botón `[⚡ ULT]` (y el héroe en modo manual con la barra llena) es interactivo.
- Mascotas, goblin, mercader, Bastión y toasts se dibujan en el canvas; solo goblin, mercader y mascota
  son clicables (vía `GameWorld.isInteractiveAt`). Modales y panel llevan `data-interactive`.
- La escena del Bastión es decorativa: mientras se ve (incluido el fundido) `isInteractiveAt` devuelve
  false. Solo dibuja la franja inferior de 140 px (sin cielo) con un desvanecido en los 24 px de arriba.
- El tinte de atardecer/noche usa `source-atop` solo sobre los píxeles del suelo: nunca oscurece el escritorio.
- Panel desplegable: máximo 360x270 con scroll interno.
- Solo se envía IPC cuando el estado cambia (nunca en cada mousemove).
- La barra de información (nivel, 🪙 oro, 🪵🪨🌾 materias primas y botones) va ARRIBA de la franja de
  140 px para no tapar a los personajes. Personajes a escala entera x4 (jefes x4, grandes x3): hitboxes
  escaladas en `SpriteManifest` y `HERO_BASE` para que dibujo, barras y clics coincidan.

### 4. Ventaja limitada (comprar ayuda, nunca salta niveles)
- Los objetos se pueden intercambiar y vender en el Mercado de Steam (`tradable`/`marketable` = true).
- Lo comprado o recibido fuera del juego lleva `origin: 'market'` y rinde según `items/PurchaseRules.ts`:
  como mucho al nivel de botín ganado jugando + 3, y las pasivas de Míticos/Celestiales comprados
  duermen hasta Nv.28/34. Fusionar algo comprado en la Forja da un objeto comprado.
- Habilidades, armas del Camino, talentos, recursos, ciudades y ejército SOLO se ganan jugando.
- Todo nivel debe poder superarse sin comprar nada (más lento y más difícil). Comprobarlo con una
  simulación al tocar el balance: comprar adelanta, pero solo comprando el héroe se queda atascado.

### 5. TypeScript estricto, modular y escalable
- `strict: true` + `noUncheckedIndexedAccess` + `noImplicitOverride`. Prohibido `any` (usar `unknown` y estrechar).
- Un módulo = una responsabilidad. Archivos pequeños; preferir composición a herencia.
- Constantes de gameplay en `src/game/config.ts`, nunca números mágicos repartidos.
- `npm run typecheck` y `npm run build` deben pasar antes de cada commit.

### 6. Documento Maestro (siempre al día)
- `docs/DOCUMENTO_MAESTRO.md` describe TODO el juego (sistemas, números, historia, arte, arquitectura) para que
  cualquier IA (Gemini, Claude) o persona lo entienda. Tiene copia en Google Drive como Google Doc
  «Taskbar Hero — Documento Maestro» (id `1GPEumXUo7MX4IVe6kWe7xU9hnWazXVf_DzoN5X1K3WU`).
- Con CADA cambio del juego: actualizar la sección afectada, la fecha/commit de la cabecera y el historial (§15),
  y reflejarlo en Drive: preferir editar ESE MISMO Doc (conector de Google Docs) para que el enlace no cambie;
  si no es posible, crear uno nuevo con el mismo título, mover el anterior a la papelera y actualizar aquí el id. Sin emojis de 4 bytes: la importación de Drive los corrompe.

## Estructura
```
electron/              Proceso principal (main, window, tray, preload, activityTracker,
                       bossKey, displayPrefs, cardExport, twitchChat, musicFiles: diálogo y lectura
                       de .mp3/.ogg/.wav ≤ 80 MB solo para nuestra ventana)
shared/                Contratos IPC compartidos
src/game/              Lógica pura del juego (sin DOM / sin Electron)
  entities/            Combatant, Hero, Companion (grupo de 3 héroes: el elegido lidera y recibe los golpes; los otros
                       dos le siguen en fila a 58 px sin solaparse —Paladín cura, Montaraz flechas, Archimago bolas de
                       fuego— y su apoyo crece +5%/nivel con SU Maestría; ejército y mascota van detrás del grupo), Enemy (DIFFICULTY_CURVE: vida enemiga polinómica (1+0.35w)^3.2 y daño 1.12^w,
                       calibrada por simulación: Bosque Nv.3–4 ~1 h, Nv.6–7 ~3 h, Nv.10 ~6–9 h), EnemyRegistry (bestiario medieval por bioma), ProjectileSystem, PetSystem,
                       EliteAffixes (Élite con afijo del bioma al final de cada oleada)
  classes/             ClassRegistry (Paladín, Montaraz, Archimago), TalentSystem (4 Talentos por clase, 20 rangos,
                       Emblemas de Valor de Élites y Jefes, Rango del héroe con insignias; persisten al Ascender),
                       HeroPath (Camino del Héroe: 5 habilidades de combate por clase y 5 armas garantizadas
                       que se desbloquean al subir de nivel jugando),
                       ClassMastery (Maestría 0–20 por héroe ganada derrotando enemigos con él: +1.5% vida/ataque por
                       nivel, ventajas únicas en M5/10/15/20 —Paladín bloqueo/defensa/regeneración, Montaraz
                       críticos/Élites/perforación/velocidad, Archimago barrera/área/quemadura/ataque— y Legado:
                       +0.5% a todos los héroes por cada nivel de Maestría de cualquiera; persiste al Ascender)
  abilities/           UltimateSystem (Definitivas por clase: Golpe Sagrado, Lluvia de Flechas, Meteorito;
                       energía +2 pulso/+4 ataque/+8 muerte, auto solo con enemigo en rango)
  items/               ItemCatalog (armas/armaduras/herramientas, 7 rarezas, 9 Míticos y 8 Celestiales con 2 pasivas, defId estables
                       compatibles con Steam), Inventory (bóveda de 24, 3 ranuras, candados, series),
                       PurchaseRules (ventaja limitada de lo comprado),
                       ForgeSystem (fusión 3→1 por slot hasta Legendario; nunca Míticos ni Celestiales),
                       LootEngine (tablas piramidales exactas, slot por región, drops garantizados; Celestiales
                       solo de jefes de Costa/Ciudadela Astral y raramente del Jefe Pomodoro)
  integrations/        InventoryBridge (IInventoryProvider: LocalMock hoy, stub de Steam Inventory,
                       exportSteamItemDefsJson)
  world/               BiomeSystem (7 biomas: Bosque, Catacumbas, Volcán, Páramo, Costa Abisal, Ciudadela
                       Astral, Trono del Vacío; el ciclo por oleadas de guardados antiguos usa solo los 4 clásicos), BackgroundSystem (parallax 0.15x/0.45x/1x, scroll con inercia, hora visual),
                       WeatherSystem (clima por bioma cada 4–6 min, bonos por clase, rayos, pool fijo de 45
                       partículas), WorldEventSystem (goblin/mercader), DayNightSystem (día/atardecer/noche con la hora real),
                       RegionRegistry (7 regiones jugables, la 7.ª el Trono del Vacío: Sello de las Estrellas + 1 Ascensión o Nv.24; la Ascensión sigue pidiendo 4 Sellos), ExpeditionSystem (4 oleadas
                       de 3–6 enemigos en fila visible + Jefe; caer reinicia la oleada; jefe,
                       crisis del día, sellos, ascensión, Retirada táctica: 3 oleadas perdidas seguidas con
                       Auto-Avanzar → vuelve al último nivel superado a entrenar)
  events/              FxEvents (presentación), GameEventBus (dominio)
  story/               StoryCampaign (Crónica del Reino: 9 actos del Libro Primero + 3 del Libro Segundo con decisión en story/BookTwo, se desbloquean con el
                       avance real de expediciones/ascensión; solo se guardan actos leídos y anunciados;
                       BOSS_BARKS: un aliado comenta la llegada de cada Jefe de Región con un aviso)
  progression/         PowerRating (Poder del héroe vs recomendado por nivel), Ascension, Offline/AFK, ProductivityStats, Bestiary, Achievements, ToastQueue,
                       DailyQuestSystem (Tablón de Contratos: 3 misiones diarias + Cofre del Gremio),
                       StreakSystem (rachas diarias, Escudos, Refugio de Fin de Semana, bono +5%/día
                       con tope +35%, Cofres de Racha días 3/7/14/30/60, calendario de 7 días),
                       SundayBonusSystem (Guardia Dominical: 2x oro/XP/Piedra, nunca rarezas ni offline)
  audio/               MusicSystem (estado declarativo del reproductor, sincronía con Pomodoro),
                       ProceduralLofiMedieval (compositor en Re Dórico; la síntesis vive en src/audio/)
  bastion/             BastionSystem (Piedra de Reino, 4 edificios, bonos, Bien Descansado),
                       SceneSystem (escena expedición ↔ Bastión con fundido, posiciones compartidas)
  kingdom/             KingdomSystem (Reino: Madera/Piedra/Trigo por bioma, Granja/Aserradero/Cantera que
                       producen online y offline con tope de 12 h, 6 ciudades Aldea→Capital en regiones
                       conquistadas con +2% oro/nivel y bono propio; la Piedra es la del Bastión),
                       ArmySystem (Cuartel 5 niveles, Milicia/Arqueros/Ballesteros/Caballeros/Clérigos (curan al héroe) reclutados con recursos,
                       comen Trigo cada hora; con hambre no combaten ni dan bonos, nunca desertan;
                       descargas de apoyo cada 1.5 s y soldados dibujados detrás del héroe)
  social/              TwitchSystem (cooldowns y votación del Jefe del Chat)
  graphics/            SpriteAnimator, SpriteManifest (datos de sprites/hitboxes), ParticleSystem, CameraShake
  CombatSystem, GameWorld, UpgradeSystem, PomodoroSystem, SaveSystem (v16; expansión AM en `progress.expansion`: ver §18 del Documento Maestro), stats...
src/engine/            Game loop limitado a 30 FPS
src/render/            Dibujo en Canvas 2D (Renderer, BiomeRenderer)
  backgrounds/         BackgroundRenderer (caché por bioma/fase, PNG opcionales, luces animadas) y
                       ProceduralBackgrounds (7 escenarios x 3 horas en pixel art)
  WeatherRenderer.ts   Lluvia/rayos, niebla, ceniza y ventisca dentro de la franja de 140 px (destello solo
                       con source-atop sobre el escenario, nunca sobre el escritorio)
  UltimateRenderer.ts  Capa `#ult-layer` de altura completa (pointer-events: none, transparente) donde
                       las Definitivas caen desde el cielo; solo se limpia/redibuja mientras hay efecto
  bastion/             BastionRenderer (capa estática cacheada + detalles animados), ProceduralBastion
  sprites/             AssetLoader (PNG grid/strips), ProceduralSprites + MedievalSprites (respaldo pixel art)
                       refine.ts: al generar (nunca por frame) sombrea luz/sombra y aplica Scale2x/3x por celda;
                       cada enemigo humanoide tiene rasgos propios (`extra`) y los espectros `withExtras`;
                       silueta legible ante todo: nada de cuerpos casi negros (el contorno es lo único oscuro),
                       dragones/wyvern con alas membranosas, murciélago de frente.
                       HdSprites: héroes chibi (32x32 a x2: cabeza grande, ojos con brillo, mejillas) y trolls
                       jorobados (36x36 a x2, el Ancestral 32x32 a x3): mismo tamaño en pantalla, doble de detalle;
                       HdMonsters (plantilla de humanoides: goblin, orco, esqueleto, encapuchado, caballero, naga...)
                       y HdCreatures (lobo, espectros, murciélago, wyvern, fuego fatuo, gólem) en el estilo del Dragón
                       Carmesí: cada parte con contorno propio (`hdDraw`: óvalos, trazos y triángulos con contorno)
  IconArt.ts           Iconos 16x16 del menú y del HUD con contorno (sustituyen a los emojis); data URL cacheada
  backgrounds/toonPass Pasada «Dragón Carmesí» al hornear escenarios, suelo y Bastión: contorno, línea interior
                       y brillo de volumen (nunca por frame); `outlined` añade aro de 1 px a los decorados
                       Jefes HD (Caudillo Orco, Rey Eclipsado, Jefe del Chat: bossHd 32x32 a x3), Cangrejo
                       (bigHd 36x36 a x2) y mascotas (`petHd` 32x32 a x1) también al estilo del Dragón
  MapArt.ts            Ilustración pixel art del Mapa del Reino (172x62 escalada sin suavizado): mar, costas, paisaje
                       por región, caminos, Bastión y niebla en lo bloqueado; solo se repinta al desbloquear
  StatsCard.ts         Tarjeta RPG 520x280 exportable
src/audio/             SoundSystem (efectos) y MusicPlayer (música: AudioContext y volumen propios, fundidos
                       con rampas, generador planificado cada 250 ms, pistas locales como Blob URL)
src/ui/                Panel desplegable (Mapa, Mejoras, Equipo, Reino, Progreso, Ajustes) y modales
                       (estética "Pack B" en ui.css: marco de madera con ribete de oro, pestañas en relieve,
                       cintas de sección y botones de latón; el panel va con z-index sobre HUD y barra de XP)
                       (StorySection en Progreso + StoryModal: diálogos con retrato y paginado)
src/platform/          SteamBridge (logros vía GameEventBus + Rich Presence con throttle de 15 s), steamAchievements
                       (id interno → API Name), SaveStore. Steamworks real en electron/steamService.ts (steamworks.js,
                       offline silencioso sin Steam, sin Overlay) y Steam Cloud en electron/saveStorage.ts
src/input/             Puntero, hit-testing y click-through
src/main.ts            Bootstrap del renderer (conecta todo)
public/assets/sprites/ PNG opcionales que reemplazan a los procedurales (ver ASSETS.md)
```

## Comandos
- `npm install` — dependencias
- `npm run dev` — Vite + Electron con recarga
- `npm run typecheck` — verificación de tipos (renderer y proceso principal)
- `npm run build` — build de producción en `dist/` y `dist-electron/`
- `npm run dist:win` — instalador NSIS + `.exe` portable en `release/` (ejecutar en Windows)
