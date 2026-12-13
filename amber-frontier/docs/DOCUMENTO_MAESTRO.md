# Amber Frontier — Documento Maestro

> Nombre provisional. Nunca usar la marca registrada «Jurassic» en código, textos, arte ni tiendas.
> Última actualización: 2026-12-12 · Fase 3 (Tableta de Campo y verificación final).

Juego idle de escritorio para Windows que vive pegado encima de la barra de tareas: un equipo de
**4 especialistas humanos** sale de **expedición** a rescatar dinosaurios sin violencia y los lleva
a un **santuario/parque** vivo que genera fondos. El laboratorio incuba huevos de ámbar con los
**minutos reales de enfoque** del jugador (Pomodoro o actividad en el PC).

Es un proyecto hermano de `taskbar-hero/`: hereda su arquitectura probada (ventana transparente,
click-through, loop a 30 FPS, guardado atómico, Steam, i18n tipado, arte procedural con contorno)
pero **no** su lógica medieval. `taskbar-hero/` no se modifica nunca desde este proyecto.

---

## 1. Visión y bucle principal

1. **Expedición (campo):** el equipo camina por un bioma. En cada tramo aparecen huellas, nidos,
   fósiles y encuentros con dinosaurios. Nadie lucha: los encuentros tienen una barra de
   **Calma/Vínculo** (en vez de vida) y una de **Estrés**.
2. **Rescate:** al llenarse la calma, la especie queda rescatada y se traslada al Parque. Si ya la
   tenías, aporta ADN (mejora su genoma) y fondos.
3. **Parque (santuario):** cada especie vive en su recinto con **Bienestar**, **Nivel de Cerca** y
   **Atractivo**. Los visitantes generan **Fondos/min** (también ausente, hasta 12 h).
4. **Laboratorio:** el ADN reunido prepara huevos; los huevos se incuban con minutos reales de
   enfoque. Completar un Pomodoro de 25 min da un impulso fuerte y probabilidad de variante rara.
5. **Mejora:** los fondos pagan equipo de campo (3 ranuras por especialista), cercas y ampliaciones
   del parque, que a su vez permiten expediciones más profundas y especies más exigentes.

Todo funciona 100 % idle mientras el jugador trabaja; los clics solo dan impulsos opcionales.

## 2. Reglas técnicas heredadas (obligatorias)

| Regla | Detalle |
|---|---|
| TypeScript | `strict`, `noUncheckedIndexedAccess`, `noImplicitOverride`, `exactOptionalPropertyTypes`, cero `any` (usar `unknown` y estrechar). |
| Capas | `src/game/` lógica pura (cero DOM, cero Electron; `tsconfig.game.json` compila sin la librería DOM). `src/render/` solo lee el estado, nunca lo muta, y **no asigna memoria por frame**. `src/input/` hit-testing y click-through. `electron/` proceso principal sin lógica de juego. `shared/` solo contratos IPC tipados. |
| Rendimiento | Máximo **30 FPS** (`TARGET_FPS`), `MAX_DT = 0.1`. Pausado = loop detenido. Oculto con **Ctrl+Shift+H**: tick de 1 Hz sin dibujar. |
| Efectos | Pool de partículas: máx. **60 + 15 ambientales**. Textos flotantes: máx. **24**. Sacudida de cámara SOLO con `ctx.translate()`; nunca se mueve la ventana. |
| Ventana | **420 px** fijos: 140 px de franja jugable + 280 px transparentes para el panel. Nunca se redimensiona. El escenario se desvanece a alfa 0 en sus 24 px superiores. |
| Panel | Máx. **360x270** con scroll interno. Todo elemento HTML interactivo lleva `data-interactive`. |
| Click-through | Por defecto `setIgnoreMouseEvents(true, { forward: true })`; solo se captura el ratón sobre algo interactivo (entidad con hit-test o `data-interactive`). IPC solo cuando cambia el estado. |
| Seguridad | `contextIsolation: true`, `sandbox: true`, `nodeIntegration: false`. La página solo habla con el proceso principal por `window.amberFrontier` (`electron/preload.ts`), con payloads validados. |
| Privacidad | `uiohook-napi` (`electron/activityTracker.ts`) solo emite **pulsos genéricos** de actividad (máx. 1 cada 200 ms). Nunca se lee, guarda ni imprime qué tecla o botón se pulsó. |
| Arte | Procedural, horneado al arrancar (nunca por frame) con `hdDraw.ts` + `refine.ts` + `toonPass.ts`: contornos oscuros, `imageSmoothingEnabled = false`. **Cero emojis en la UI** (iconos 16x16 de `IconArt.ts`). |
| Textos | Todo texto visible pasa por `t('clave')`. Idiomas iniciales: **es** (base, define las claves) y **en** (obligatorio, mismas claves). |
| Constantes | Todo número de gameplay en `src/game/config.ts`. |
| Commits | `npm run typecheck` y `npm run build` deben pasar antes de cada commit. |

## 3. Arquitectura

```
amber-frontier/
  electron/        main, window (420 px, transparente, siempre encima), tray, preload (API tipada),
                   bossKey (Ctrl+Shift+H), displayPrefs (monitor), activityTracker (pulsos genéricos),
                   saveStorage (escritura atómica + save.bak.1/2 + Steam Cloud + Exportar/Importar),
                   steamService (steamworks.js, offline silencioso), cardExport (PNG), musicFiles
  shared/ipc.ts    Canales y tipos IPC (AmberFrontierApi)
  src/engine/      GameLoop (30 FPS, rAF con salto de frames)
  src/input/       ClickThroughController, PointerInput
  src/platform/    SaveStore (archivo vía IPC o localStorage), SteamBridge (logros + Rich Presence)
  src/i18n/        t(), es.ts (base), en.ts (Dictionary completo)
  src/audio/       SoundSystem (efectos), MusicPlayer (lo-fi generativo + pistas locales),
                   AmbientSoundscape (lluvia tropical, viento del cañón, ceniza, brisa)
  src/game/        Lógica pura (ver §4)
  src/render/      Renderer, escenarios, paper-doll de especialistas, dinosaurios HD, IconArt
                   (iconos procedurales de la UI), StatsCard (tarjeta PNG 520x280) (ver §4b)
  src/ui/          HUD + panel «Tableta de Campo» con 6 pestañas (ver §4c)
```

### Módulos reutilizados de Taskbar Hero

Se copiaron (y solo se renombró la identidad) los módulos de infraestructura: `electron/` completo
excepto el chat de Twitch, `shared/`, `src/engine/`, `src/input/`, `src/platform/`, la
infraestructura de `src/i18n/`, el audio, `hdDraw`, `refine`, `pixelArt`, `toonPass`,
`ParticleSystem`, `CameraShake`, `DayNightSystem`, `MusicSystem` y su compositor. `SteamBridge` se
generalizó: recibe una fuente de datos (`SteamSource`) en vez de conocer `GameWorld`.

No se trajo nada del combate ni de la progresión medieval: Camino del Héroe, estilos de arma, sets,
runas, ejército, crónica, ascensión, bestiario, forja, alquimia, fisura semanal, reino, monstruos
HD, horizonte de ciudades, Bastión ni textos medievales.

### Identidad

- `appId`: `com.revelio.amberfrontier` · `productName`: `Amber Frontier`.
- API del preload: `window.amberFrontier`.
- Guardado: `userData/saves/save.json` (+ `save.bak.1.json`, `save.bak.2.json`), clave de
  localStorage `amber-frontier.save`. Exportación: `amber-frontier-AAAA-MM-DD.json`.

## 4. Lógica del juego (`src/game/`)

| Módulo | Responsabilidad |
|---|---|
| `config.ts` | Todas las constantes (FPS, límites, balance de expedición, parque, incubadora, Pomodoro, offline). |
| `SpecialistSystem.ts` | Los 4 especialistas: nivel, XP, 3 ranuras de equipo, energía y habilidad activa. Líder rotable en 1 clic. |
| `ExpeditionSystem.ts` | Tramos, eventos del camino (huella, nido, fósil, encuentro) y barra de Calma/Estrés. |
| `ParkSystem.ts` | Recintos (bienestar, cerca, atractivo), fondos/min, nivel del parque, incidentes de contención. **Exhibición**: caben 2–10 recintos a la vista (120 px mín. cada uno); se muestran los de más atractivo y el resto queda «en reserva» (cuenta igual para fondos e incidentes). |
| `IncubatorSystem.ts` | ADN por especie, cola de huevos, incubación con minutos de enfoque, variantes raras. |
| `speciesCatalog.ts` | 43 especies, 10 de ellas reptiles marinos y peces de la Laguna con dieta `swimmer` (tabla compacta `ROWS`: rareza, dieta, bioma, tamaño, atractivo, velocidad); ADN, incubación, cerca mínima y resistencia salen de la rareza. `perSpecies()` crea los registros por especie. |
| `world/biomes.ts` | 6 biomas declarados; 3 jugables: Valle de Helechos, Cañón de Ámbar y Laguna de Coral (se abre con 4 expediciones completadas; eventos huella 1, nido 2, fósil 3, encuentro 5; clima despejado o niebla). |
| `PomodoroSystem.ts` | Foco 25 min (reloj real) → descanso 5 min. |
| `GameWorld.ts` | Une todos los sistemas. Simula SIEMPRE expedición y parque a la vez; `mode` solo decide qué se dibuja y recibe clics (`toggleMode()` en 1 clic). Habilidades (manuales y automáticas), compras, clics con hit-testing por posición base, guardado/carga y producción ausente. Nadadores a 40 px sobre el suelo en la expedición y a 24 px en los tanques del parque (`SWIM_ALTITUDE`, `TANK_SWIM_ALTITUDE`); aviso al abrirse la Laguna. |
| `AlbumSystem.ts` | Álbum de Campo: especies vistas, fotos, mejor foto y momentos (idle, comiendo, rugiendo, lluvia). |
| `progression/` | `StreakSystem` (racha diaria: 5 min activos o 3 rescates/eclosiones; +5 %/día, tope +35 %), `OfflineSystem` (fondos ausentes hasta 12 h), `AchievementSystem` (10 logros con id estable para Steam). |
| `events/FxEvents.ts` | Cola de eventos de presentación (sonidos/UI), pool de 24 textos flotantes y avisos (máx. 3). |
| `graphics/` | `ParticleSystem` (pool de 60: monedas, aura, polvo, destellos de ADN, vínculo), `AmbientParticles` (15: esporas, polvo de ámbar, mariposas) y `CameraShake` (desplazamiento para `ctx.translate()`). En la Laguna, `AmbientParticles` usa burbujas que suben y renacen abajo. |
| `world/` | `biomes.ts`, `WeatherSystem` (clima por bioma cada 4–6 min), `DayNightSystem` (hora real). |
| `SaveSystem.ts` | Guardado v1 (`game: 'amber-frontier'`, `version: 1`), parseo saneado por secciones que nunca lanza. |
| `Settings.ts` | Preferencias (idioma, audio, paisajes sonoros, opacidad, atenuar, clima). |

### Números clave (todos en `config.ts`)

- **Especialistas**: contribución = 1 + 4 %/nivel + 8 %/tier de equipo; líder ×1,25 y recibe ×1,5 de XP.
  XP para subir: 40 · n^1,45. Tier de equipo 0–5, coste 60 · 2,6^tier. Energía: +0,35/s, +1,2 por pulso.
- **Expedición**: 5 tramos × 3 eventos (el último de cada tramo es un encuentro). Huella 3,5 s,
  nido 4,5 s, fósil 5 s (divididos por la contribución del especialista). Encuentro: calma +6/s ×
  Explorador, estrés +4,5/s − 5/s × Veterinario × 0,6; con estrés > 60 la calma va a la mitad; una foto
  cada 3 s. Calma necesaria = 100 × resistencia de la especie × (1 + 12 % por nivel de expedición).
  Completar una expedición sube su nivel y da 120 × nivel fondos. El Cañón se abre tras 1 expedición.
- **Rescate**: especie nueva → recinto propio en el Parque. Especie repetida → 50 % del ADN de un
  huevo + 40 × nivel fondos (el parque no se llena de duplicados; los individuos extra llegan por
  incubación).
- **Parque**: bienestar objetivo = 55 + 6/cerca + 10 × Veterinario + 2/nivel − 4 por individuo extra
  − 22 por nivel de cerca que falte. Fondos/min = Σ atractivo × 1,6 × (1 + 10 % por especie extra) ×
  (1 + 15 % por nivel de parque) × racha × Pomodoro (×1,25) × Ráfaga (×2). Incidentes solo con
  carnívoros por debajo de 40 % de bienestar (1/240 por s); el Veterinario los calma solo a los 9 s,
  un clic los calma antes y da el doble de premio.
- **Simulación de 4 h** (prueba sin interfaz, la mitad del tiempo activo): 103 rescates, 6 especies en el
  parque, parque Nv.5, 7 eclosiones, especialistas Nv.10–12, ~930 fondos/min.

## 4b. Render (`src/render/`)

Solo lee el estado del juego y no asigna memoria por frame: todo se hornea al arrancar o al cambiar
(equipo, nivel del parque, fase del día, ancho) y por frame solo hay `drawImage` y `fillRect`.

| Módulo | Qué dibuja |
|---|---|
| `Renderer.ts` | Orquesta: escenario → clima → expedición o parque → partículas ambientales → partículas → textos flotantes → avisos. Sacudida con `ctx.translate()` (los avisos no tiemblan). Elige la animación de cada especialista (camina, trabaja según el evento, celebra tras rescatar o eclosionar, reposo), su barra de energía y la marca del líder. En la Laguna de Coral: casco de buceo de cristal con collar de latón y burbujas sobre cada especialista, nadadores flotando a media agua, rastro de burbujas en vez de huellas y amonita en vez de fósil. |
| `sprites/SpecialistPaperDoll.ts` | Chibi de 32x32 por capas (piernas, torso, cabeza, sombrero, herramienta, gadget) refinado x2 (64x64 en pantalla). Cada tier de equipo cambia el aspecto: pañuelo → gorra → gafas (Explorador); bata con linterna frontal (Veterinario); gorra al revés, cámara con objetivo largo y dron (Fotógrafo); sombrero de ala ancha, piqueta y maletín de ADN (Paleontólogo). Expresiones: normal, parpadeo, contenta, concentrada y sorprendida. Animaciones idle/walk/work/cheer. |
| `sprites/SpecialistPaperDollCache.ts` | LRU de 16 hojas por especialista + tiers; en el frame normal solo compara 3 números. |
| `sprites/HdDinosaurs.ts` | Generador paramétrico de las 43 especies en estilo M (pixel art de contorno de color): cabeza grande y redonda, ojos grandes con blanco, pupila y brillo (parpadean en idle), cejas, vientre crema con rayas de escamas ventrales, sonrisa (boca abierta con lengua y dientes en carnívoros, sonrisa cerrada en herbívoros) y contorno oscuro del mismo tono de cada pieza en vez de negro. 6 planos corporales (bípedo, saurópodo, ceratopsio, tireóforo, pterosaurio, marino) con opciones (crestas, cuernos, golas, placas, plumas, velas, garras, aletas). Paletas derivadas en HSL de 3 colores por especie (cuerpo, vientre, acento) y variante rara propia; sombreado de 3 tonos por pieza (sombra en el tercio inferior). El tamaño escala el cuerpo pero no ojos ni detalles. Dibujo nativo, recorte común por especie y ampliación x2 sin suavizar (píxel grueso, sin `refine`). Se hornea perezosamente al aparecer cada especie. Animaciones idle, walk, roar y eat. |
| `backgrounds/ProceduralBackgrounds.ts` | Tiles de 480 px por (Valle, Cañón, Parque) × (día, atardecer, noche): cielo con degradado, nubes o estrellas; plano lejano (volcán humeante, mesetas con estratos, colinas), plano medio (helechos arborescentes, cícadas, agujas de roca con ámbar, arboleda) y suelo. Pasada `toonPass` y tinte de la fase al hornear. Laguna de Coral: agua con degradado por fase, superficie ondulada, rayos de luz, arrecife lejano, algas y corales (rama, cerebro, abanico), rocas y arena con conchas y estrellas de mar. |
| `backgrounds/BackgroundRenderer.ts` | Parallax 0,15x / 0,45x / 1x, modo «Solo Suelo» (12 px) y opacidad del escenario. |
| `WeatherRenderer.ts` | Lluvia con salpicaduras, ceniza y bancos de niebla dentro de la franja (posiciones calculadas con el tiempo). |
| `ParkRenderer.ts` | Horizonte por nivel (cercas de madera → eléctricas con señales → centro de visitantes → torre de observación → helipuerto con helicóptero), laboratorio con cúpula, balda de huevos y huevo que late más deprisa con enfoque, barra de incubación, visitantes que pasean y se paran tras la baranda, separadores de recinto según la cerca (madera, eléctrica, muro) y la alerta de incidente con la barra del Veterinario. Los recintos de nadadores en exhibición son tanques de agua (cristal, degradado, arena, algas y burbujas). |

Depuración: con `?debug` en la URL, `window.amberDebug` expone el mundo en la consola (fase del día,
clima, modo) para revisar el arte.

## 4c. Interfaz (`src/ui/`)

La UI es DOM sobre el canvas, en la zona transparente de 280 px. Solo lee el mundo y llama a sus
métodos públicos (`setBiome`, `upgradeGear`, `upgradeFence`, `upgradePark`, `prepareEgg`,
`useAbility`, `setLeader`, `rotateLeader`, `toggleMode`, `startPomodoro`…). Guardado, audio, Steam y
Electron se piden a `main.ts` a través de `UiActions` (`ui/types.ts`). Todo botón, casilla y deslizador
lleva `data-interactive`: el resto de la ventana sigue siendo click-through. Sin emojis: los iconos son
de `render/IconArt.ts` (pixel art con contorno oscuro, `image-rendering: pixelated`).

| Módulo | Qué hace |
|---|---|
| `Hud.ts` | Barra en el borde superior de la franja (zona de cielo, izquierda): botón de la Tableta, fondos con fondos/min, racha, cambio de modo (muestra el destino), rotar líder (nombre del líder) y Pomodoro (iniciar/cancelar con cuenta atrás). Se refresca a 4 Hz y solo toca el DOM si el texto cambió. |
| `Tablet.ts` | Panel de 360x270 (pizarra `#1a2421`, ámbar `#f59e0b`) encima de la franja, con cabecera, 6 pestañas de icono y cuerpo con scroll interno. Actualiza números a 4 Hz; si llega un evento estructural (`progressChanged`, rescate, eclosión, foto, logro, modo) reconstruye la pestaña conservando el scroll. Ajustes no se reconstruye con el progreso (no corta un deslizador en uso). Se cierra al ocultar con Ctrl+Shift+H. |
| `tabs/MapTab.ts` | Bioma y etapa en curso con barra, rescates, fase del día y clima; lista de los 6 biomas (ir, bloqueado con requisito, próximamente). |
| `tabs/TeamTab.ts` | Habilidades automáticas on/off; por especialista: retrato paper-doll, nivel, barra de XP, energía, botón de habilidad, poner al frente y las 3 mejoras de equipo con su coste. |
| `tabs/ParkTab.ts` | Nivel del santuario y su mejora, ingresos por minuto, incidente activo y recintos (etiqueta «En exhibición»/«En reserva», ejemplares, raros, bienestar, cerca frente a la que pide la especie y su mejora). |
| `tabs/LabTab.ts` | Huevo actual con barra y tiempo restante (más rápido con enfoque), cola 6/6 con miniaturas y ADN por especie con «Preparar» (solo especies vistas o con ADN; el resto se resume como «por descubrir»). |
| `tabs/AlbumTab.ts` | Cuadrícula de 33 retratos (silueta si no se ha visto, borde del color de rareza, cámara si tiene fotos); al tocar uno se abre su ficha (fotos, mejor momento, rescates, eclosiones y dato). Debajo, los 11 logros. |
| `tabs/SettingsTab.ts` | Idioma (ES/EN, la UI se rehace al momento), efectos, paisaje sonoro, música (generativa o pistas propias, crepitar, sincronía con el Pomodoro), escenario completo/solo suelo, opacidad, atenuar al pasar el cursor, clima, actividad con nota de privacidad, abrir con Windows, Exportar/Importar partida, tarjeta PNG (guardar/copiar), estado de Steam y depuración (hitboxes, hora del día, Pomodoro de prueba de 10 s). |
| `dom.ts`, `portraits.ts` | Ayudantes (`button`, `bar`, `toggle`, `slider`, `choice`, `setText`) y retratos horneados una vez como data URL. |

`main.ts` conecta además: sonidos por evento (`SoundSystem`), paisaje sonoro por bioma/clima y
música a 5 Hz, Rich Presence de Steam (cada 15 s como mucho) y logros, atenuado al pasar el cursor
(`#game.dimmed`, solo con nada clicable debajo y la Tableta cerrada), importación validada con
`parseSaveText` (una partida inválida se rechaza con aviso y no toca la actual).

## 5. Los 4 especialistas

Caminan juntos en expedición: **1 líder** delante (+25 % a su propia contribución) y **3 en apoyo**.
Cada uno tiene nivel, XP, 3 ranuras de equipo de campo (`gear`, `outfit`, `gadget`, tier 0–5) y una
habilidad activa con energía 0–100 (se carga con el tiempo y con los pulsos de actividad).

| Especialista | Papel | Habilidad activa |
|---|---|---|
| **Explorador** (`tracker`) | Abre ruta, rastrea huellas y coloca cebos y redes suaves: es quien sube la Calma en los encuentros (captura sin violencia). | **Bengala de Rastreo**: revela al momento una especie rara o un fósil de ámbar. |
| **Veterinario** (`vet`) | Baja el Estrés en los rescates y mantiene alto el Bienestar de los recintos. Calma los incidentes en modo idle. | **Protocolo de Calma**: restaura bienestar en todo el parque y calma el encuentro o incidente en curso. |
| **Fotógrafo** (`photographer`) | Fotografía momentos de campo (comiendo, rugiendo, bajo la lluvia): Fondos de Investigación y Álbum de Campo. | **Ráfaga Documental**: duplica ingresos y valor de las fotos durante 15 s. |
| **Paleontólogo** (`paleontologist`) | Extrae ADN de fósiles y acelera la incubación. | **Escáner Geológico**: duplica hallazgos de fósiles y ADN durante 20 s. |

## 6. Modos de juego

- **Modo Expedición** (campo): la franja muestra el bioma con parallax de 3 planos, el equipo en
  fila y el evento en curso. Clic en el líder, la huella o el dinosaurio = impulso opcional.
- **Modo Parque** (santuario): horizonte del parque que crece con su nivel (cercas de madera →
  cercas electrificadas → centro de visitantes → torre de observación → helipuerto), dinosaurios
  paseando con pausas naturales, visitantes tras la baranda y el Laboratorio con el huevo latiendo.

Se alterna en 1 clic. La simulación de ambos modos corre siempre (el parque produce mientras el
equipo está de expedición).

## 7. Especies (43)

6 originales + 37 nuevas: 16 en el Valle de Helechos, 17 en el Cañón de Ámbar y 10 en la Laguna de
Coral. La cerca mínima es 1 (herbívoro) o 2 (carnívoro, volador o nadador) más un punto por cada
nivel de rareza por encima de común, hasta 4.

| Especie | Rareza | Dieta | Bioma | Cerca mín. |
|---|---|---|---|---|
| Triceratops | Común | Herbívoro | Valle de Helechos | 1 |
| Velociraptor | Poco común | Carnívoro | Valle de Helechos | 2 |
| Braquiosaurio | Raro | Herbívoro | Valle de Helechos | 2 |
| Estegosaurio | Común | Herbívoro | Cañón de Ámbar | 1 |
| Pteranodon | Poco común | Volador | Cañón de Ámbar | 3 |
| T-Rex | Legendario | Carnívoro | Cañón de Ámbar | 4 |
| Parasaurolophus | Común | Herbívoro | Valle de Helechos | 1 |
| Compsognathus | Común | Carnívoro | Valle de Helechos | 2 |
| Gallimimus | Común | Herbívoro | Valle de Helechos | 1 |
| Iguanodon | Común | Herbívoro | Valle de Helechos | 1 |
| Protoceratops | Común | Herbívoro | Valle de Helechos | 1 |
| Dilophosaurus | Poco común | Carnívoro | Valle de Helechos | 2 |
| Corythosaurus | Poco común | Herbívoro | Valle de Helechos | 1 |
| Deinonychus | Poco común | Carnívoro | Valle de Helechos | 2 |
| Troodon | Poco común | Carnívoro | Valle de Helechos | 2 |
| Dimorphodon | Poco común | Volador | Valle de Helechos | 2 |
| Diplodocus | Raro | Herbívoro | Valle de Helechos | 2 |
| Styracosaurus | Raro | Herbívoro | Valle de Helechos | 2 |
| Spinosaurus | Legendario | Carnívoro | Valle de Helechos | 4 |
| Ankylosaurus | Poco común | Herbívoro | Cañón de Ámbar | 1 |
| Pachycephalosaurus | Común | Herbívoro | Cañón de Ámbar | 1 |
| Kentrosaurus | Común | Herbívoro | Cañón de Ámbar | 1 |
| Edmontosaurus | Común | Herbívoro | Cañón de Ámbar | 1 |
| Nodosaurus | Común | Herbívoro | Cañón de Ámbar | 1 |
| Oviraptor | Poco común | Herbívoro | Cañón de Ámbar | 1 |
| Pachyrhinosaurus | Poco común | Herbívoro | Cañón de Ámbar | 1 |
| Chasmosaurus | Poco común | Herbívoro | Cañón de Ámbar | 1 |
| Allosaurus | Raro | Carnívoro | Cañón de Ámbar | 3 |
| Carnotaurus | Raro | Carnívoro | Cañón de Ámbar | 3 |
| Apatosaurus | Raro | Herbívoro | Cañón de Ámbar | 2 |
| Utahraptor | Raro | Carnívoro | Cañón de Ámbar | 3 |
| Quetzalcoatlus | Raro | Volador | Cañón de Ámbar | 3 |
| Giganotosaurus | Legendario | Carnívoro | Cañón de Ámbar | 4 |
| Ictiosaurio | Común | Nadador | Laguna de Coral | 2 |
| Notosaurio | Común | Nadador | Laguna de Coral | 2 |
| Archelon | Poco común | Nadador | Laguna de Coral | 2 |
| Plesiosaurio | Poco común | Nadador | Laguna de Coral | 2 |
| Dunkleosteus | Poco común | Nadador | Laguna de Coral | 2 |
| Elasmosaurio | Raro | Nadador | Laguna de Coral | 3 |
| Tylosaurio | Raro | Nadador | Laguna de Coral | 3 |
| Liopleurodon | Raro | Nadador | Laguna de Coral | 3 |
| Kronosaurio | Legendario | Nadador | Laguna de Coral | 4 |
| Mosasaurio | Legendario | Nadador | Laguna de Coral | 4 |

Biomas del MVP: **Valle de Helechos** (selva húmeda; herbívoros y raptores pequeños; lluvia y
niebla) y **Cañón de Ámbar** (tierra rojiza volcánica; fósiles abundantes y grandes terópodos;
ceniza suave). Tercer bioma jugable: **Laguna de Coral** (arrecife submarino; reptiles marinos,
peces acorazados y tortugas gigantes; el equipo bucea con casco; se abre con 4 expediciones
completadas). Declarados para más adelante: Marisma de Brea, Meseta Helada y Picos de Ceniza.

## 8. Flujo de ADN, huevos y Pomodoro

1. Huellas, nidos, fósiles y encuentros que se alejan dejan **muestras de ADN** de su especie.
2. Con suficientes muestras (8–30 según rareza) se prepara un **huevo** en el Laboratorio. Los
   nidos y fósiles también pueden traer un **Huevo de Ámbar** entero.
3. El huevo en la incubadora avanza **solo con enfoque real**: cada segundo con actividad reciente
   en el PC o con un Pomodoro en curso. Sin actividad, la incubadora espera (nunca retrocede).
4. **Completar un Pomodoro** de 25 min: +35 % al huevo actual y 25 % de probabilidad de variante de
   color rara. El Paleontólogo acelera la incubación.
5. Al eclosionar, el dinosaurio va a su recinto del Parque.

## 9. Guardado

- `SaveData` v1: `{ game: 'amber-frontier', version: 1, savedAt, lastSavedTimestamp, settings, ... }`.
- Escritura atómica heredada: `save.tmp.json` (fsync) → rotación `save.bak.1/2` (máx. 1 por minuto)
  → `save.json`. Recuperación automática desde el temporal o las copias. Steam Cloud (máx. 1
  subida cada 30 s). Exportar/Importar con diálogo nativo (o descarga/selector en el navegador).
- Solo se acepta un archivo con `game: 'amber-frontier'`: un guardado de Taskbar Hero se rechaza.
- Secciones: `settings`, `mode`, `funds`, `totalFunds`, `pomodoros`, `team`, `expedition`, `park`,
  `incubator`, `album`, `streak`, `achievements`. Cada una se valida por separado (`parseTeam`,
  `parseExpedition`, `parsePark`, `parseIncubator`, `parseAlbum`, `parseStreak`): un campo roto vuelve a
  su valor inicial sin perder el resto. Unos 3 KB por partida.

## 10. Hoja de ruta

- **Fase 0** — esqueleto clonado y este documento.
- **Fase 1** (hecha) — núcleo jugable: especialistas, expedición, parque, incubadora, especies.
- **Fase 2** (hecha) — render procedural: paper-doll de especialistas, 6 dinosaurios HD, escenarios y parque vivo.
- **Fase 3** (hecha) — HUD y panel «Tableta de Campo» (6 pestañas), audio, Steam, ajustes y verificación final.

## 11. Historial

- **Fase 0**: proyecto hermano creado desde `taskbar-hero/` (solo infraestructura), identidad
  `com.revelio.amberfrontier`, API `window.amberFrontier`, sin Twitch, guardado v1 limpio, i18n
  es/en, `SteamBridge` desacoplado, paisajes sonoros con biomas propios.
- **Fase 1**: simulación pura completa en `src/game/` (equipo, expedición, parque, laboratorio,
  álbum, racha, logros, ausente, clima, partículas, avisos) unida en `GameWorld`; guardado v1 con todas
  las secciones; 143 claves es/en; `main.ts` conectado con dibujo provisional y botón de modo.
- **Fase 2**: render procedural completo (paper-doll de especialistas con caché LRU, 6 dinosaurios HD
  con variante rara, escenarios de 3 planos por lugar y fase, clima, parque vivo con horizonte por
  nivel, visitantes y laboratorio). Espaciado del equipo a 42 px. Probado en navegador: sin errores.
- **Fase 3**: `src/ui/` (HUD, Tableta de Campo 360x270 y 6 pestañas), `IconArt` y `StatsCard` propios,
  `main.ts` con audio, música, paisajes sonoros, Steam, ajustes, Exportar/Importar y atenuado; se borra
  `scaffold/`; 265 claves es/en. Verificado en navegador (Vite preview + Playwright): lógica a 30
  actualizaciones/s, zona transparente sin `data-interactive` (click-through) y HUD/Tableta con él, 0
  controles sin marcar, panel de 360x270, cambio de modo, guardado automático a los 10 s (JSON
  `amber-frontier` v1), ES ⇄ EN al momento y 0 errores de consola. `taskbar-hero/` sin cambios.

- **33 especies**: el catálogo pasa de 6 a 33 dinosaurios con un generador de arte paramétrico nuevo
  (6 planos corporales, paletas normal y rara por especie); parque con recintos en exhibición y en
  reserva; Álbum en cuadrícula; Laboratorio filtrado; logro «Paleontólogo de leyenda» (11 logros); 326
  claves es/en. Las partidas antiguas cargan sin cambios. Verificado en navegador con 22 especies: 30
  actualizaciones/s, 9 recintos a la vista, 33 casillas en el Álbum, 0 controles sin marcar, 0 errores.

- **Estilo tierno**: rehecho el arte de las 43 especies con un estilo propio de pixel art tierno
  (cabeza grande, ojos brillantes, mejillas, sonrisa, contorno de color y 3 tonos), inspirado en la
  referencia que eligió el usuario sin copiarla. Misma API de `HdDinosaurs` (sin cambios en render,
  parque ni Álbum). Verificado en navegador: 30 actualizaciones/s, 43 casillas en el Álbum, 0
  controles sin marcar, 0 errores.
- **Estilo M**: a petición del usuario, el arte pasa al estilo M de las láminas de prueba: ojo blanco
  con pupila y brillo, cejas, vientre con rayas, sin mejillas ni luz de borde; las especies pequeñas
  son algo más grandes. Verificado en navegador (30 actualizaciones/s, 0 errores).
- **Cuellos largos**: braquiosaurio, diplodoco y apatosaurio con el cuello arqueado hacia delante en
  vez de vertical; alto máximo de sprite 98 px (antes 140), para que la cabeza no se corte arriba ni
  quede bajo el HUD.
- **Laguna de Coral**: tercer bioma jugable (se abre con 4 expediciones completadas) con fondo
  submarino propio, burbujas ambientales y 10 especies nuevas (ictiosaurio, notosaurio, Archelon,
  plesiosaurio, Dunkleosteus, elasmosaurio, tylosaurio, Liopleurodon, kronosaurio y mosasaurio; 43 en
  total, 347 claves es/en). En la expedición el equipo lleva casco de buceo, los nadadores flotan a
  media agua, las huellas son rastros de burbujas y los fósiles amonitas; en el parque los nadadores
  viven en tanques de agua. Icono propio en el Mapa. Verificado en navegador: laguna activa,
  tanques con mosasaurio, plesiosaurio y Archelon, 0 errores.

## 12. Probar en local

```
cd amber-frontier
npm install          # solo la primera vez
npm run dev          # Vite + Electron con recarga (ventana de 420 px sobre la barra de tareas)
npm run typecheck    # los 3 tsconfig (renderer, Electron, lógica sin DOM)
npm run build        # compila renderer + main + preload
npm run dist:win     # en Windows: instalador NSIS + portable en release/
```

Qué comprobar: el botón de la Tableta (abajo a la izquierda, sobre el cielo de la franja) abre el panel;
los clics fuera del HUD, del panel y de los elementos clicables de la franja pasan al escritorio;
el botón de modo alterna Expedición y Parque; Ajustes → Idioma cambia toda la UI; Ctrl+Shift+H oculta
la ventana (la simulación sigue a 1 Hz); la partida se guarda en `%APPDATA%/Amber Frontier/saves/save.json`
(atómica, con `save.bak.1/2`). En navegador (`npx vite` y abrir con `?debug`) el guardado va a
`localStorage` y `window.amberDebug` expone el mundo.

