# Taskbar Hero — Documento Maestro

> **Fuente de verdad del proyecto** para personas e IAs (Gemini, Claude…). Se actualiza con **cada cambio**
> del juego: la copia del repositorio está en `taskbar-hero/docs/DOCUMENTO_MAESTRO.md` y la de Google Drive
> se titula «Taskbar Hero — Documento Maestro». Si algo de aquí contradice al código, manda el código
> (`taskbar-hero/src/game/`), y el documento debe corregirse.
>
> Última actualización: 2026-12-12 · Último commit documentado: ver §15 (expansión AM: 15 sistemas en 5 fases, Trono del Vacío jugable y Libro Segundo).
> Repositorio: `luisjimenez8686/MagiskOnWSALocal`, carpeta `taskbar-hero/`, rama de desarrollo `ccr-468d706a-rx12x1`.

---

## 1. Qué es el juego

**Taskbar Hero** es un **RPG idle de escritorio para Windows** que vive pegado justo **encima de la barra de tareas**.
Un grupo de 3 héroes medievales combate solo, oleada tras oleada, mientras el jugador trabaja. La productividad
real (actividad de teclado/ratón como pulsos genéricos, sesiones Pomodoro, rachas diarias) alimenta al héroe.

- **Género:** idle / incremental RPG, fantasía medieval, pixel art.
- **Plataforma:** Windows (Electron). Ventana transparente, siempre encima, con click-through.
- **Idiomas del juego:** español (base), inglés, portugués, francés y alemán, elegibles en Ajustes.
- **Tono:** medieval cálido y con humor ligero (el cronista Fray Ondo, «manchas de té en esta página»).
- **Bucle principal:** el héroe camina y pelea → gana oro, XP, botín, recursos, Emblemas → el jugador mejora
  stats, equipo, talentos, Bastión, Reino y ejército → avanza en expediciones por 6 regiones → consigue Sellos
  → Asciende (prestigio) con Fragmentos de Alma.
- **Pilares de diseño:**
  1. No estorbar: transparente, click-through, máximo 30 FPS, tecla del jefe.
  2. Recompensar la constancia y el foco (Pomodoro, rachas, contratos diarios, Guardia Dominical).
  3. **Ventaja limitada:** comprar ayuda pero **nunca salta niveles**; todo se puede superar sin pagar.
  4. **Privacidad:** el tracker de actividad **NUNCA** lee ni guarda qué tecla se pulsó; solo cuenta pulsos genéricos.

---

## 2. Tecnología y arquitectura

- **Stack:** Electron 45 + Vite 8 + TypeScript 7 (estricto) + Canvas 2D. Dependencias de runtime: `uiohook-napi`
  (hook global de actividad), `tmi.js` (chat de Twitch) y `steamworks.js` (Steamworks). Sin motores de juego externos.
- **Pixel art:** `imageSmoothingEnabled = false`, escalado entero.
- **TypeScript:** `strict`, `noUncheckedIndexedAccess`, `noImplicitOverride`, prohibido `any`.
- **Comandos:** `npm run dev` (Vite + Electron), `npm run typecheck`, `npm run build` (typecheck + build a `dist/`
  y `dist-electron/`), `npm run dist:win` (instalador NSIS + portable en `release/`), `npm run icon`.
- **Instalador de Windows:** se genera automáticamente con **GitHub Actions** (artefacto `taskbar-hero-windows`,
  descargable desde la pestaña *Actions* del repositorio). `appId` `com.taskbarhero.app`, producto «Taskbar Hero».
- **Guardado (escritorio):** archivo JSON en `userData/saves/` (con copia en Steam Cloud si está activo),
  versión de guardado **v15** (v13 añade `wardrobe`; v14 añade `huntRanks`, `itemSets` y `roadEvents`; v15 añade `pets.stages`. Cada migración es segura: un guardado antiguo recibe Guardarropa vacío, rangos de caza calculados desde las bajas del bestiario, temporizador de encuentros nuevo y mascotas en etapa 0). Autoguardado cada **10 s** y en cada enemigo derrotado o compra; guardado
  **bloqueante** al cerrar la app y al hacer Ascensión.
  - Archivos: `save.json` (actual), `save.bak.1.json` y `save.bak.2.json` (copias), `save.tmp.json` (escritura en curso).
  - **Escritura atómica** (`electron/saveStorage.ts`): se escribe `save.tmp.json` con `fsync`, se verifica leyéndolo,
    se rotan las copias (`bak.1 → bak.2`, `save → bak.1`) y se renombra `tmp → save.json`. Las copias rotan como
    mucho **1 vez por minuto** para que no queden a segundos de distancia.
  - **Recuperación automática:** si `save.json` falta o está corrupto se usa el temporal validado y luego
    `bak.1` y `bak.2`; el jugador ve el aviso «Partida recuperada».
  - **Migración desde `localStorage`:** si no hay archivo pero existe la clave `taskbar-hero.save`, se carga, pasa
    por `migrateSave`, se escribe en `save.json` y la clave antigua se copia a `taskbar-hero.save.migrated_backup`
    antes de retirarla (nunca se borra sin respaldo). Si el disco falla, esa escritura cae a `localStorage`.
  - IPC tipado en `shared/ipc.ts`: `save:load`, `save:write`, `save:write-sync`, `save:export`, `save:import`.
  - Renderer: `src/platform/SaveStore.ts` (escrituras agrupadas: como mucho 1 en vuelo).
  - **Steam Cloud:** cada escritura local se sube como `save.json` (como mucho 1 subida cada 30 s; el guardado de
    cierre y la última pendiente suben al momento). Al cargar se compara `lastSavedTimestamp` (o `savedAt`) local
    y de la nube: gana la más reciente; si es la de la nube se escribe en local **forzando la rotación**, así la
    local queda en `save.bak.1.json`. Solo en la nube (PC nuevo) → se descarga y se guarda en local. Nube
    corrupta o Steam caído → solo local. Nunca bloquea el arranque.
- **Steamworks (`steamworks.js`, proceso principal):** `electron/steamService.ts` hace `init(appId)` en `try/catch`
  con `require` dinámico; sin Steam abierto, sin binario nativo o con error → **modo offline silencioso**
  (ninguna llamada lanza). Estado: `isAvailable`, `steamId`, `personaName`. Envoltorios seguros:
  `unlockAchievement` (+ `stats.store()`), `isAchievementUnlocked`, `setRichPresence`, `clearRichPresence`
  (al salir), `cloudWrite`, `cloudRead`, `cloudIsEnabled`. **El Steam Overlay NO se activa**
  (`electronEnableSteamOverlay` rompería la transparencia y el límite de 30 FPS).
  - **AppID:** variable de entorno `STEAM_APP_ID` → constante `STEAM_RELEASE_APP_ID` (en `steamService.ts`, hoy
    `null`) → en desarrollo `steam_appid.txt` o **480** (Spacewar, AppID de pruebas de Valve). Una build
    empaquetada sin AppID real no inicia Steam.
  - **Empaquetado:** `asarUnpack` incluye `node_modules/steamworks.js/**/*` (el `.node` y `steam_api64.dll` deben
    quedar fuera del asar); `steamworks.js` es `external` en Vite. Compatible con `npm run dist:win` en GitHub Actions.
  - IPC tipado: `steam:status` → `{available, personaName, cloudEnabled}`, `steam:unlockAchievement` (API Name,
    validado `^[A-Z0-9_]{1,64}$`), `steam:syncAchievements` (lista, máx. 200), `steam:setRichPresence`
    (`{statusText, details?}`; claves `^[a-z_][a-z0-9_]{0,63}$`, valores ≤ 256, máx. 12 claves).
  - Renderer: `src/platform/SteamBridge.ts` escucha el evento de dominio `achievement_unlocked` del `GameEventBus`
    (la lógica no conoce Steam), sincroniza al arrancar los logros ya ganados y actualiza la Rich Presence.
  - **Rich Presence:** se recalcula a ritmo de UI (0,2 s) pero solo se envía si el texto cambió y pasaron
    **15 s**. Formatos (i18n `steam.presence.*`): Pomodoro «En {Región} · Pomodoro activo (Nv. {Nivel})»,
    Bastión «Descansando en el Bastión (Nv. {Nivel})», expedición «{Región} Nv.{ExpNivel} · Héroe Nv.{Nivel}».
    Se envía `status` (texto ya traducido) y `steam_display` (`#StatusPomodoro` / `#StatusBastion` /
    `#StatusExpedition`) con las variables `region`, `tier` y `level`; los tokens están en
    `docs/steam_rich_presence_loc.vdf` (inglés, español y latam) para subirlos a Steamworks.
- **Guardado (navegador, modo dev web):** `localStorage`, clave `taskbar-hero.save`, sin cambios.
- Cada cambio de formato debe incluir **migración segura** (los guardados antiguos se convierten, nunca se pierden).
- **Idiomas (i18n):** español, inglés, portugués (Brasil), francés y alemán (`src/i18n/`), sin dependencias y 100 % tipado.
  - **Todo** texto visible pasa por `t('clave')`: HUD, las 6 pestañas, modales, avisos de la lógica (`fx.notify`, toasts),
    Crónica del Reino, nombres y descripciones de objetos, enemigos, logros, talentos, Camino, Guardarropa, bandeja,
    diálogos de guardado, Rich Presence de Steam y la tarjeta exportable. Solo quedan sin traducir errores internos y logs.
  - `TranslationKey` se infiere del diccionario base `locales/es.ts`; `en.ts` es obligatorio y completo (no compila si falta una clave).
    `pt.ts`, `fr.ts` y `de.ts` son `PartialDictionary` (hoy completos: 1364 claves cada uno).
  - Respaldo en cadena: `t()` busca en el idioma actual → inglés → español; nunca muestra una clave cruda.
  - Diccionarios por dominio: `locales/<idioma>.<dominio>.ts` (items, world, regions, story, achievements, path, enemies,
    classes, systems, panel) que se reúnen en `es.ts` / `en.ts`.
  - Datos de la lógica con *getters* (`get name() { return t('...') }`): cambian al instante sin tocar el guardado.
    Los objetos guardan su nombre canónico en español; se muestran con `itemName()` (sufijos `item.suffix.*` con `{name}`).
  - `t(clave, { variable })` con interpolación `{variable}`, `tIn(idioma, ...)`, `getLocale`, `setLocale` y `onLocaleChange`.
  - Al cambiar de idioma, `MenuPanel.relocalize()` reconstruye todas las pestañas (conservando la activa y la vista del Bastión),
    `i18nDom.ts` reescribe los textos estáticos y `<html lang>` se actualiza (`LOCALE_INFO.htmlLang`).
  - El idioma se guarda en `settings.locale` (`null` = nunca elegido → idioma del sistema por prefijo: `pt-BR` → portugués,
    `fr_CA` → francés…; si no hay ninguno, inglés). No cambia la versión de guardado.
  - **Añadir un idioma:** una entrada en `LOCALE_INFO` (`src/i18n/types.ts`, con su nombre nativo y `htmlLang`), un archivo
    `locales/<código>.ts` con un `PartialDictionary` y registrarlo en `DICTIONARIES`. Lo que falte se muestra en inglés.

### 2.1 Estructura de carpetas

| Carpeta | Contenido |
|---|---|
| `electron/` | Proceso principal: `main`, `window`, `tray`, `trayIcon`, `preload`, `activityTracker`, `bossKey`, `displayPrefs`, `cardExport`, `twitchChat`, `musicFiles`, `saveStorage`. Nunca lógica de juego. |
| `shared/` | Solo contratos IPC (nombres de canales y tipos). |
| `src/game/` | **Lógica pura** (sin DOM, sin Electron; compila sin la librería DOM). |
| `src/engine/` | Game loop con `requestAnimationFrame` limitado a 30 FPS. |
| `src/render/` | Dibujo en Canvas: lee el estado, nunca lo muta. |
| `src/audio/` | Efectos (`SoundSystem`) y música (`MusicPlayer`, Web Audio). |
| `src/ui/` | Panel desplegable y modales (HTML/CSS). `i18nDom.ts` enlaza textos estáticos con el idioma. |
| `src/i18n/` | Traducciones (`es`, `en`, `pt`, `fr`, `de`), `t()` e idioma actual. Sin DOM. |
| `src/input/` | Puntero, hit-testing y click-through. |
| `src/platform/` | `SteamBridge` (stub) y `SaveStore` (guardado en archivo vía IPC o `localStorage`). |
| `public/assets/sprites/` | PNG opcionales que sustituyen a los sprites procedurales (ver `ASSETS.md`). |

### 2.2 Reglas técnicas estrictas
- La lógica se comunica hacia fuera con **eventos**: `FxEvents` (presentación, se vacían cada frame) y
  `GameEventBus` (dominio: logros, bestiario, estadísticas, Steam).
- **Rendimiento:** máximo **30 FPS** (`TARGET_FPS`), `MAX_DT` 0,1 s, sin asignaciones por frame, pausado = sin
  `requestAnimationFrame`. Partículas: máximo 60 + 15 ambientales con pool. Textos flotantes: máximo 24.
  Screen shake solo con `ctx.translate()`; **nunca** se mueve la ventana.
- **Ventana:** 420 px de alto (**140 px de juego + 280 px para el panel**), nunca se redimensiona. Los 280 px
  superiores son 100 % transparentes y **no capturan clics** salvo el panel abierto.
- **Click-through:** por defecto `setIgnoreMouseEvents(true, { forward: true })`. Solo sobre algo interactivo
  (entidad del canvas con hit-test o elemento HTML con `data-interactive`) se desactiva vía IPC, y solo cuando cambia.
- Panel desplegable: máximo **360x270** con scroll interno.
- Tecla del jefe **Ctrl+Shift+H**: oculta/muestra; la simulación sigue con un tick de 1 Hz sin dibujar.
- El tracker de actividad envía como máximo **1 IPC cada 200 ms**.
- Seguridad Electron: `contextIsolation: true`, `sandbox: true`, `nodeIntegration: false`; todo pasa por `preload.ts`.

---

## 3. Pantalla y controles

- **Franja de juego (140 px)** sobre la barra de tareas: escenario con parallax (cielo, horizonte y plano medio),
  desvanecido a alfa 0 en sus 24 px superiores. Suelo de **12 px**; los pies se hunden 3 px para verse apoyados.
- **Barra de información** arriba de la franja (no tapa a los personajes): nivel, oro, materias primas y botones.
- **Escala de personajes:** entera x4 para pequeños (y jefes), x3 para grandes; los nuevos sprites HD dibujan a
  x2/x3 con el doble de detalle y el mismo tamaño en pantalla. Hitboxes escaladas en `SpriteManifest`.
- **Interacción:** clic sobre enemigos = ataque manual (50 % del daño); clic en el héroe = Impulso
  (+50 % velocidad de ataque 3 s, recarga 10 s) o **Parada** si un jefe está avisando un golpe (§5.2); botón
  **[⚡ ULT]** = Definitiva; clic en Goblin del Tesoro, Mercader, mascota y **botín en el suelo** (§7.3 b).
- **Bandeja del sistema (tray):** Mostrar/Ocultar (Ctrl+Shift+H), Silenciar audio, Pausar/Reanudar música,
  Reiniciar posición, Cambiar Monitor, Abrir DevTools, Salir.
- **Panel (6 pestañas):** Mapa · Mejoras · Equipo · Reino · Progreso · Ajustes.

---

## 4. El héroe y las clases

### 4.1 Estadísticas base (`HERO_BASE`)
Vida 100 · Ataque 10 · Vel. ataque 1,0/s · Crítico 15 % · Multiplicador crítico x2 · Velocidad al caminar 50 px/s ·
Por nivel: +13,8 vida y +2,3 ataque · Revive tras 3 s caído. Hitbox 37x56.
Topes de crítico: **75 %** (sin buffs) y **95 %** absoluto.

### 4.2 Curva de experiencia
`xp(nivel) = floor(120 · nivel^2,35 + 80 · nivel)` → Nv.1→2: 200 · Nv.5→6: ~5.660 · Nv.10→11: ~27.700 · Nv.20→21: ~138.000.
XP de enemigos: base × (1 + (oleada − 1) × 0,12). **Cofre de Hito** cada 5 niveles (mínimo Raro; Épico en múltiplos de 10).

### 4.3 Clases (grupo de 3 héroes)
Siempre viajan los **tres**: el elegido **lidera y recibe los golpes**; los otros dos le siguen en fila a 58 px
y apoyan (Paladín cura, Montaraz lanza flechas, Archimago bolas de fuego). Su apoyo crece **+5 % por nivel de
SU Maestría**. Ejército y mascota van detrás del grupo.

| Clase (id) | Alcance | Ataque | Vida | Atq | Vel. | Crítico | Pasiva |
|---|---|---|---|---|---|---|---|
| **Paladín** (`warrior`) | 36 px, cuerpo a cuerpo | melee | x1,3 | x1,25 | x1 | +0 | Fe del Reino: recupera 5 % del daño como vida. |
| **Montaraz** (`archer`) | 160 px | flecha | x1,15 | x1 | x1,25 | +10 % | Arco largo: 30 % de flecha extra al criticar y 3 % de robo de vida. |
| **Archimago** (`mage`) | 220 px | bola de fuego | x1,05 | x1,6 | x0,85 | +0 | Quemadura: 3 ticks en 3 s (20 % del ataque por tick) y 3 % de robo de vida. |

Tipo de arma por clase: Paladín cuerpo a cuerpo, Montaraz a distancia, Archimago mágica. Las armas caídas son
del tipo de la clase actual con un **80 %** de probabilidad.

**Equipo por héroe** (`Inventory.equippedByClass`, guardado v11): cada héroe lleva **su propia** arma, armadura y
herramienta. Un arma solo la puede equipar su tipo de clase; armaduras y herramientas, cualquiera.
- **Líder:** sus stats completas salen de su equipo (`computeStats`). Su **herramienta** es la única activa
  (oro, XP, Pomodoro, energía…): las de los compañeros esperan a que lideren.
- **Compañeros:** su arma y armadura (no la herramienta), sus talentos y su Maestría fijan el ataque y la vida con
  que apoyan (`computeCompanion`). Daño de apoyo = ataque del compañero × ratio de grupo. La curación del Paladín
  compañero se multiplica por `healFactor` = √(ratio ataque × ratio vida con/sin equipo), entre ×1 y ×2.
  El encantamiento del arma del compañero viaja en sus flechas/bolas de fuego.
- **Migración v10 → v11:** el equipo antiguo pasa entero al héroe que era líder; los otros dos empiezan vacíos.
  No se pierde ningún objeto (se deduplica por `instanceId`).

**Familias de arma** (`weaponStyles.ts`): cada arma pertenece a una familia de su clase (por `defId`) que cambia
cadencia y daño por golpe y añade una mecánica. Sin arma, la clase pelea con la suya por defecto (espada ligera,
arco corto, báculo). Los compañeros usan la familia de **su** arma (cadencia, daño y mecánica en sus proyectiles).

| Familia | Clase | Vel. | Daño | Mecánica |
|---|---|---|---|---|
| Espada ligera | Paladín | x1,15 | x0,9 | **Parada Ágil:** 12 % de desviar un golpe y contraatacar al 60 % |
| Mandoble | Paladín | x0,8 | x1,3 | **Tajo Pesado:** cada 3 golpes, x1,6 y alcanza al siguiente (40 %) |
| Hacha | Paladín | x0,95 | x1,1 | **Desgarro:** sangrado de 6 % del ataque/s por carga, hasta 3 (4 s) |
| Martillo | Paladín | x0,75 | x1,4 | **Impacto Sísmico:** cada 4 golpes aturde 1 s y rompe 25 % del escudo |
| Arco corto | Montaraz | x1,25 | x0,85 | **Ráfaga Doble:** 20 % de segunda flecha del 50 % |
| Arco largo | Montaraz | x0,9 | x1,2 | **Tiro Perforante:** atraviesa al siguiente de la fila (50 %) |
| Ballesta | Montaraz | x0,7 | x1,45 | **Virote Rompe-Escudos:** x2 al escudo y enemigo expuesto (+15 %) 3 s |
| Varita | Archimago | x1,2 | x0,88 | **Descarga Fluida:** +5 % por hechizo seguido al mismo enemigo (hasta +25 %) |
| Báculo | Archimago | x0,9 | x1,15 | **Arco Voltaico:** 25 % de arco del 40 % al siguiente de la fila |
| Grimorio | Archimago | x0,8 | x1,25 | **Runa Detonante:** cada 4 hechizos, runa que estalla a 1,5 s (120 %) |

- Estados de enemigo nuevos: sangrado, expuesto, golpes seguidos y runa. Evento de presentación `weaponProc`.
- **Índice de Poder:** velocidad × daño ya en las stats efectivas y **x1,05** por la mecánica (también en el apoyo del grupo).
- **Balance tras las familias** (simulación, minutos): Paladín Nv.3 35, Nv.4 71; Montaraz Nv.3 28, Nv.4 47;
  Archimago Nv.3 35, Nv.4 59. Dentro de «Bosque Nv.3–4 ≈ 1 h».
- **Balance del equipo por héroe** (simulación, minutos para el tier más alto del Bosque, antes → ahora): Montaraz Nv.3 22 → 35, Nv.4 36 → 58;
  Paladín Nv.3 43 → 43, Nv.4 60 → 69; Archimago Nv.3 52 → 42, Nv.4 116 → 86. Todo dentro de «Bosque Nv.3–4 ≈ 1 h».

### 4.4 Mejoras de oro (pestaña Mejoras)
Coste = base × 1,35^nivel.
- **Espada:** +3 ataque/nivel (base 15).
- **Armadura:** +20 vida/nivel (base 15).
- **Agilidad:** +0,15 ataques/s por nivel (base 25).
- **Precisión:** +3 % crítico/nivel (base 30), hasta el tope del 75 %.

### 4.5 Camino del Héroe (`HeroPath`)
Se gana **solo jugando**, al subir de nivel.

**Habilidades de combate** (niveles 3, 6, 10, 15 y 22):

| Nv | Paladín | Montaraz | Archimago |
|---|---|---|---|
| 3 | Carga del Juramento: primer golpe a cada enemigo x1,8 | Primer Disparo: primera flecha x2 | Descarga Arcana: cada 4 hechizos, descarga extra del 120 % |
| 6 | Golpe de Escudo: cada 4 ataques aturde 0,8 s | Flecha Perforante: atraviesa al siguiente (40 %) | Escarcha: cada 3 hechizos congela 0,6 s |
| 10 | Segundo Aliento: bajo el 30 % de vida se cura 25 % (cada 40 s) | Tiro Certero: cada 5 disparos, tiro extra del 150 % | Explosión Ígnea: salpica al siguiente (50 %) |
| 15 | Tajo Amplio: alcanza al siguiente (35 %) | Rodar y Esquivar: bajo el 30 % se cura 20 % (cada 45 s) | Escudo de Maná: bajo el 25 % se cura 30 % (cada 50 s) |
| 22 | Juicio Final: x1,6 a enemigos bajo el 25 % | Tiro de Gracia: x1,7 bajo el 30 % | Ignición: x1,8 bajo el 30 % |

**Rama B (Grimorio)**: en cada nivel se elige la habilidad A (tabla de arriba) o una alternativa B. Cambiar es
**gratis** en Mejoras → Grimorio, salvo en plena pelea contra el **Jefe de la Región**. Se guarda en
`path.heroPathChoices` (v12; 'A' por defecto).

| Nv | Paladín B | Montaraz B | Archimago B |
|---|---|---|---|
| 3 | Voto de Espinas: refleja 20 % del daño recibido | Marca del Rastreador: el enemigo recibe +12 % de todo el grupo | Sobrecarga de Maná: +2 de energía por hechizo |
| 6 | Rompeguardias: cada 3 ataques, enemigo +20 % de daño 4 s | Flecha Venenosa: cada 2 flechas, veneno 30 % x3 en 3 s | Fuego Vivo: quemadura de clase x1,6 |
| 10 | Manto de Fe: cada 20 s, escudo del 15 % de la vida al golpear | Trampa de Escarcha: cada 4 flechas ralentiza y retrasa 1 s | Sifón Elemental: +4 % de robo de vida |
| 15 | Fervor del Cruzado: +4 % por golpe seguido (hasta +24 %) | Brisa del Bosque: cada 3 flechas cura 2 % | Espejismo Arcano: 15 % de esquivar |
| 22 | Mártir Invicto: golpe mortal → 1 PV y cura 30 % (cada 90 s) | Ojo del Francotirador: críticos x1,35 | Cataclismo: cada 6 hechizos, 250 % |

**Armas garantizadas del Camino:** Nv.4 Poco Común, Nv.8 Raro, Nv.12 Épico, Nv.18 Épico y Nv.25 Legendario
(del tipo de arma de la clase, en orden de escalón del catálogo).

### 4.6 Maestría de clase (`ClassMastery`)
- Niveles **0–20** por héroe, ganados derrotando enemigos **con ese héroe**: XP de Maestría 1 normal / 4 Élite / 15 Jefe.
  Necesaria para subir: `round(60 × 1,2^nivel)`.
- **+1,5 % vida y ataque por nivel.** **Legado:** +0,5 % a todos los héroes por cada nivel de Maestría de cualquiera.
- Persiste al Ascender.

| M | Paladín | Montaraz | Archimago |
|---|---|---|---|
| 5 | Muro de Escudos: 12 % de bloquear un golpe | Ojo de Halcón: +40 % daño crítico | Barrera Arcana: +15 % defensa |
| 10 | ⛨ Coraza Bendita: +10 % defensa | Cazador de Élites: +25 % daño a Élites y Jefes | Onda Arcana: alcanza al siguiente (70 %) |
| 15 | ✨ Aura de Fe: regenera 1 % de vida/s en combate | ➶ Flecha Perforante Mayor: alcanza al siguiente (50 %) | Llama Eterna: +60 % daño de quemadura |
| 20 | Juramento Inquebrantable: +30 % vida máx. | Lluvia Incesante: +30 % vel. de ataque | ☄️ Sobrecarga: +30 % ataque |

### 4.7 Talentos y Emblemas de Valor (`TalentSystem`)
- **4 talentos por clase, 20 rangos cada uno.** Se pagan con **Emblemas de Valor**.
  Coste del rango r→r+1: `2·(r+1) + max(0, r−9)·4`.
- Emblemas: **Élite** = 1 + 1 cada 4 niveles de expedición; **Jefe de Región** = 3 + nivel/2 (el doble la primera vez).
- Persisten al Ascender.

| Clase | Talentos (por rango) |
|---|---|
| Paladín | Fe Inquebrantable +6 % vida · Brazo Justiciero +6 % ataque · Égida Bendita −2 % daño recibido · ⚖️ Juicio Divino +8 % daño a Élites/Jefes |
| Montaraz | Ojo de Halcón +10 % daño crítico · Tiro Veloz +4 % vel. ataque · Puntería Letal +6 % ataque · Cazador de Élites +8 % a Élites/Jefes |
| Archimago | Poder Arcano +6 % ataque · Combustión +15 % quemadura · Barrera Arcana +7 % vida · Sifón de Maná +0,6 % robo de vida |

**Rango del héroe** (por rangos de talento totales de la clase; insignias doradas sobre el héroe):
Recluta (0) → Escudero (6) → Caballero (15) → Campeón (30) → Héroe del Reino (48) → Leyenda (70).

### 4.8 Habilidades Definitivas (`UltimateSystem`)
Energía máxima 100: **+2 por pulso de actividad, +4 por ataque, +8 por muerte** (más la Torre Arcana y el clima).
Lanzamiento automático (opción «auto») solo con un enemigo en rango. Se dibujan en `#ult-layer` (toda la ventana,
`pointer-events: none`), cayendo desde el cielo.
- **Golpe Sagrado** (Paladín): 1 impacto de 450 % del ataque; cura 30 % y +30 % de velocidad 5 s.
- **Lluvia de Flechas** (Montaraz): 6 impactos de 85 %; enemigos vulnerables (+25 % daño) 5 s.
- **Meteorito** (Archimago): 1 impacto de 550 %; quemadura de 5 ticks en 5 s (35 %) y cráter 1,5 s.

**Definitivas B** (Grimorio, `path.selectedUltimate`, v12, 'A' por defecto). Se cambian gratis salvo contra el Jefe
de la Región o durante un lanzamiento; al cambiar la del líder, la energía se recorta al **50 %**.
- **Estandarte del Rey** (Paladín): 220 %; escudo del 35 % de la vida durante 8 s y +35 % de daño y velocidad 8 s.
- **Disparo del Cazador** (Montaraz): 420 % con crítico seguro que **ignora escudos**; +35 de energía si remata.
- **Grieta Temporal** (Archimago): 6 s en los que el enemigo ataca un 60 % más lento, 4 pulsos de 80 % (320 %),
  el grupo ataca al doble de ritmo y los enfriamientos del héroe corren x2.

---

## 5. Combate

- Combate automático. Animación de ataque máx. 0,45 s (≤ 85 % del cooldown), impacto al 55 %. Variación de daño ±10 %.
  Knockback visual de 4 px (las hitboxes usan la posición base).
- Reaparición de enemigo 1 s tras una muerte; los lejanos se acercan rápido (150 px/s a más de 220 px).
- **Ataque manual:** 50 % del daño por clic. **Impulso:** +50 % velocidad 3 s, recarga 10 s.
- **Curva de dificultad** (`Enemy.DIFFICULTY_CURVE`): vida enemiga `(1 + 0,35·w)^3,2`, daño `1,12^w`
  (w = oleada equivalente − 1). Calibrada por simulación: Bosque Nv.3–4 en ~1 h, Nv.6–7 en ~3 h, Nv.10 en ~6–9 h.
- **Índice de Poder** (`PowerRating`): Poder = √(dps × vida efectiva); el Poder recomendado sale de la amenaza de la
  oleada más dura (la 4.ª con su Élite) o del Jefe. dps = ataque × vel. × (1 + crítico × (mult − 1)) + dps del ejército;
  vida efectiva = vida / (1 − defensa).

### 5.1 Élites (`EliteAffixes`)
El último enemigo de cada oleada es una **Élite**: vida x2,6, daño x1,3, oro x3, XP x2,5, botín x2, más un afijo del bioma:
Bosque **Salvaje** (+35 % vel. ataque) · Catacumbas **Imperecedero** (regenera 3 %) · Volcán **Ígneo** (20 % críticos) ·
Tundra **Gélido** (escudo 30 %) · Costa **Abisal** (+25 % daño) · Astral **Estelar** (escudo 15 % y regeneración 1,5 %).

### 5.2 Game Feel: impacto, tajos y parada de jefes
- **Hitstop + sacudida** (`Fx.impact`, `GAME_FEEL` en `config.ts`): crítico 1 frame / 1,5 px; Élite derrotada o golpe
  final de una Definitiva 2 frames / 2,5 px; Jefe derrotado o parada 3 frames / 3,5 px. Enfriamiento de 0,35 s entre
  impactos. Solo se congela el combate (y el apoyo del grupo/ejército): Pomodoro, actividad, escena, clima y guardado
  siguen; con la tecla del jefe (tick oculto de 1 Hz) el hitstop se anula. Ajuste **«Golpes con impacto»**
  (`impactFxEnabled`) lo apaga junto con la sacudida ligera de cada golpe.
- **Tajos** (`graphics/SlashFx` lógico + `render/SlashPool` dibujo): pool fijo de 12, 0,16–0,24 s. Forma por clase:
  arco de espada (Paladín, golpe manual y contraataque), estela recta (Montaraz), estallido rúnico (Archimago); aro
  de parada. Color: blanco `#e2e8f0`, crítico `#fbbf24`, fuego `#fb923c`/`#ef4444` con brasas, hielo
  `#38bdf8`/`#e0f2fe`, rayo `#fde047`.
- **Telegrafiado de jefe:** cada 3.er ataque de un jefe se avisa durante **0,85 s** (pulso carmesí que pasa a dorado
  en la ventana de parada y «¡!» pixel art 16x16 sobre el jefe, con sonido de aviso). **Parada:** clic en el líder
  (Impulso) en los **últimos 0,50 s**: el golpe hace −70 % de daño, contraataque del 150 % del ataque (crítico
  garantizado en los últimos **0,22 s**: «¡PARADA PERFECTA!») y **+15 de energía** de Definitiva. Pulsar antes de la
  ventana la pierde («¡Muy pronto!»). Eventos `parry` (presentación) y `parry_success` (dominio); estadística
  **Paradas a tiempo** (`perfectParries`) en Productividad y en la tarjeta.

---

## 6. Mundo: regiones, biomas y expediciones

### 6.1 Expediciones (`ExpeditionSystem`)
- Cada región guarda su propia profundidad. Una expedición = **5 tramos**: 4 oleadas + **Jefe de Región**.
- Oleada: **3 enemigos en Nv.1** (el último Élite), +1 cada 2 niveles, máximo **6**. Se ven en fila (2 esperando).
- Entre oleadas: pausa de 2,5 s y el héroe recupera **35 %** de vida.
- Caer en una oleada la reinicia; caer ante el Jefe vuelve al tramo 1 del mismo nivel (sin perder oro ni botín).
- **Auto-Avanzar:** al vencer al Jefe sube de nivel. **Retirada táctica:** 3 oleadas perdidas seguidas → vuelve al último nivel superado a entrenar.
- Nivel de expedición: cada nivel equivale a **5 oleadas** de poder (más el `powerOffset` de la región).
- **Sello** de la región al superar el **Nv.3**. **Estandarte de Entrada** de 3,5 s al llegar.
- **Crisis del Día:** una región desbloqueada elegida por fecha (determinista, con protección anti-retroceso del reloj): +20 % XP y +15 % botín.
- **Ascensión** disponible con los 4 Sellos clásicos o un Nv.5 superado en cualquier región.

### 6.2 Mecánicas de mundo
- **Emboscada** (Bosque): enemigos +15 % vel. ataque, −10 % vida.
- **No-Muertos** (Catacumbas): enemigos regeneran 1,5 % cada 3 s.
- **Furia Volcánica** (Fragua): +15 % daño y +10 % crítico para ambos bandos.
- **Barrera de Escarcha** (Ciudadela de Escarcha): escudo inicial del 15 %.
- **Marea Abisal** (Costa): +20 % vida, regeneran 1 % cada 3 s, atacan 10 % más lento.
- **Grieta Astral** (Ciudadela Astral): +25 % daño para ambos (+5 % crítico) y escudo del 10 %.
- **Eco del Vacío** (Trono del Vacío): enemigos +30 % daño y escudo inicial del 15 %; +20 % de daño crítico para ambos bandos (los enemigos critican un 5 %).

### 6.3 Regiones

| Región | Bioma | Desbloqueo | Mecánica | Sello | Botín | Poder |
|---|---|---|---|---|---|---|
| Frontera del Bosque | Bosque del Reino | Desde el inicio | Emboscada | Sello del Roble | 65 % armas | +0 |
| Catacumbas del Juramento | Catacumbas | Héroe Nv.3 o 1 expedición en el Bosque | No-Muertos | Sello del Juramento | 65 % herramientas, XP x1,15 | +2 |
| La Fragua del Dragón | Montaña del Dragón | Héroe Nv.6 o 1 Sello | Furia Volcánica | Sello de la Brasa | 65 % armaduras | +4 |
| ❄️ Ciudadela de Escarcha | Páramo Helado | Héroe Nv.10 o 2 Sellos | Barrera de Escarcha | Sello del Invierno | equilibrado, +25 % rareza en jefes | +6 |
| Costa Abisal | Costa Abisal | Héroe Nv.14 o 3 Sellos | Marea Abisal | Sello de la Marea | 40/20/40, +15 % rareza, XP x1,1, Celestial 0,6 % en jefe | +8 |
| ✨ Ciudadela Astral | Ciudadela Astral | Héroe Nv.18 o 5 Sellos | Grieta Astral | Sello de las Estrellas | equilibrado, +35 % rareza, XP x1,2, Celestial 1,2 % en jefe | +10 |
| Trono del Vacío | Trono del Vacío (bioma `void`) | Sello de las Estrellas + 1 Ascensión, o Héroe Nv.24 | Eco del Vacío | Sello del Vacío | equilibrado, +45 % rareza, XP x1,3, Celestial 2,0 % en jefe | +12 |

**Crisis por región** (título del día): orcos queman las granjas · los muertos rompen el juramento · el Dragón Carmesí
funde las minas · una ventisca eterna sepulta la ciudadela · la marea negra arrastra barcos fantasma · las estrellas se apagan.

**Frases de jefe:**
- Caudillo Orco: «¡Esta frontera ahora es MÍA, humano!» / «Los clanes… volverán…»
- Troll Ancestral: «Mil años guardo estas criptas. Mil años más guardaré.» / «El juramento… se cumple…»
- Dragón Carmesí: «Tu acero se fundirá como el de todos los demás.» / «El frío… del norte… te espera…»
- Dragón de Escarcha: «Duerme, mortal. El invierno es eterno.» / «La primavera… al fin…»
- Leviatán Abisal: «El Rey Eclipsado me prometió todas las costas. Empezaré por ti.» / «Las estrellas… ya se están apagando…»
- Rey Eclipsado: «Fui el primer rey de este Reino. Ahora seré el último.» / «El Trono del Vacío… sigue… esperando…»

**Capítulos de región** (cap. 1 al completar una expedición, cap. 2 con el Sello, «ascendido» tras Ascender):
- **Bosque:** las aldeas respiran y la horda huye a los pinos negros · mapas sellados con la marca de un culto bajo tierra · los orcos solo huían de algo más antiguo.
- **Catacumbas:** cultistas grababan runas de fuego (alguien despierta al dragón) · el Troll guardaba la cripta de los Reyes y sus huesos señalan la Fragua · los muertos te reconocen de otra vida.
- **Fragua:** las forjas enanas arden y hay escamas azules (otro dragón) · el Carmesí custodiaba un huevo helado robado · el fuego ya no te quema.
- **Ciudadela de Escarcha:** caballeros no-muertos fieles a un rey que ya no existe · con 4 Sellos la Corona brilla, pero el mar ruge al oeste · bajo el hielo late la Ciudadela Astral.
- **Costa:** los ahogados cantan sobre «el Rey que devora la luz» · en el Leviatán hay una llave de cristal astral · ya sellaste esta costa en otra vida.
- **Astral:** la llave abre la Ciudadela donde un rey traicionó · el Rey Eclipsado cae y su corona señala un trono vacío · tú eras el escudero que lo vio caer.

### 6.4 Bestiario (`EnemyRegistry`)
Plantillas: RÁPIDO (vida 30, atq 4, 1,3/s, 85 px/s, oro 3, XP 5) · SOLDADO (45, 7, 1,0, 55, 5, 8) ·
TANQUE (80, 8, 0,7, 32, 7, 11) · LANZADOR (36, 8, 0,9, 45, 5, 8) · JEFE (180, 10, 0,9, 30, 25 oro, 40 XP).
Escalado por oleada (oro/recompensas): vida 1,18 · ataque 1,12 · recompensa 1,15.

**Maestría de Caza** (`progression/BestiarySystem.ts`, guardado v14 `huntRanks`): cada tipo de enemigo sube de rango con
sus bajas (persisten al Ascender). Normales: **25 / 100 / 500** bajas; Jefes: **3 / 10 / 25**.
- Rango I: **+5 % daño** contra ese tipo.
- Rango II: **+12 % oro** y **+15 % probabilidad de materias primas** de ese tipo.
- Rango III: **+10 % daño** adicional (total +15 %) y desbloquea su **Nota de Campo** (tooltip en Progreso → Bestiario).
- En Progreso, cada fila muestra insignia del rango (— / I / II / III), barra hacia el siguiente y la nota al pasar el ratón.

| Bioma | Enemigos normales | Jefe |
|---|---|---|
| Bosque | Goblin Saqueador (rápido), Orco Guerrero (soldado), Lobo Salvaje (rápido, vida 26, 105 px/s) | **Caudillo Orco** |
| Catacumbas | Esqueleto Escudero, Troll de Caverna (tanque, vida 100), Cultista Oscuro (lanzador) | **Troll Ancestral** (vida x5, regenera 2 % cada 3 s) |
| Volcán | Orco Berserker (atq 9, 1,2/s), Gólem de Obsidiana (tanque), Cría de Wyvern (rápido, vuela) | **Dragón Carmesí** (aliento de fuego) |
| Tundra | Troll de Escarcha (tanque), Caballero No-Muerto (vida 55), Espectro Glacial (fantasmal) | **Dragón de Escarcha** (aliento de hielo) |
| Costa | Marinero Ahogado (vida 50), Naga de las Mareas (atq 9), Cangrejo Acorazado (vida 95) | **Leviatán Abisal** (vida x5, ola cada 3 golpes x1,6) |
| Astral | Centinela Estelar (vida 55, atq 8), Hechicero del Vacío (atq 10), Fuego Fatuo Astral (vuela, fantasmal) | **Rey Eclipsado** (vida x6, atq 11, escudo de eclipse 8 % cada 8 s) |

- **Nocturnos** (40 % de probabilidad de noche): Vampiro Alado (vuela) y Espectro de la Torre (fantasmal).
- **Jefe Pomodoro:** Dragón Dorado Antiguo (vida x8, atq 9, 50 oro, 80 XP, aura dorada).
- **Jefe del Chat** (Twitch): vida x6, 40 oro, 60 XP.
- Ids antiguos migrados: slime→goblin_raider, goblin→orc_warrior, boss→orc_warlord, pomodoro_boss→dragon_golden, ghost→tower_wraith, bat→vampire_bat.
- El **Bestiario** registra cada enemigo derrotado.

### 6.5 Biomas, día/noche y clima
- **6 biomas** (Bosque, Catacumbas, Volcán, Páramo, Costa Abisal, Ciudadela Astral) con partículas ambientales
  (luciérnagas, chispas de antorcha, brasas, nieve, burbujas, polvo de estrellas). Parallax 0,15x / 0,45x / 1x.
- **Día/noche con la hora real:** día 06:00–17:29, atardecer 17:30–19:29, noche 19:30–05:59. De noche: oro x1,3,
  botín x1,3 y enemigos nocturnos. El tinte de atardecer/noche usa `source-atop` solo sobre el suelo.
- **Clima** cada 4–6 min (transición 2,5 s, pool de 45 partículas):

| Clima | Efecto |
|---|---|
| ☀️ Despejado | Todas las clases +10 % oro |
| ⛈️ Tormenta | Archimago +20 % daño y +25 % energía; rayos cada 8–14 s (40 % de golpear, 50 % del ataque) |
| Niebla | Montaraz +15 % crítico y +15 % vel. ataque |
| Ceniza | Paladín +20 % daño y +5 % robo de vida |
| ❄️ Ventisca | Enemigos −20 % vel. ataque; Paladín y Montaraz +15 % daño |

Pesos por bioma: Bosque (despejado 45, tormenta 30, niebla 25) · Catacumbas (30/niebla 45/tormenta 25) ·
Volcán (despejado 35, ceniza 65) · Tundra (30, ventisca 55, niebla 15) · Costa (30, tormenta 45, niebla 25) ·
Astral (55, niebla 20, tormenta 25).

---

## 7. Objetos y botín

### 7.1 Rarezas

| Rareza | Color | Mult. stat principal | Secundarias |
|---|---|---|---|
| Común | gris `#a1a1aa` | x1 | 0 |
| Poco Común | verde `#4ade80` | x1,15 | 1 (x0,8) |
| Raro | azul `#3b82f6` | x1,35 | 1 (x1) |
| Épico | morado `#a855f7` | x1,8 | 2 (x1,2) |
| Legendario | naranja `#f59e0b` | x2,5 | 2 (x2) |
| **Mítico** | rosa `#f43f5e` | x3,2 | 2 (x2,5) + pasiva única |
| **Celestial** | cian `#22d3ee` | x4,2 | 3 (x3) + **dos** pasivas |

- **3 ranuras por héroe:** Arma, Armadura y Herramienta (ver §4.3). Bóveda de **36** objetos con candados (bloqueo). Legendarios y Míticos llevan número de serie (#0001).
- Stats posibles: Ataque, Crítico, Vel. Ataque, HP Máx, Defensa (tope 60 %), Resist. Jefes (tope 50 %), Oro, Prob. Botín, XP, Pomodoro, Energía, Suerte (tope 15 %), Daño Nocturno.
- Plantillas por escalón: disponibles desde nivel de objeto ≥ escalón × 4 + 1. Valor de venta = (4 + nivel × 2) × mult².
- `defId` **estables** compatibles con Steam: Armas 1001–1099, Armaduras 2001–2099, Herramientas 3001–3099, Míticos 9001–9099, Celestiales 9501–9599. Nunca reutilizar un id.

### 7.2 Catálogo
- Cada arma muestra en su tooltip su **familia** (§4.3), multiplicadores y mecánica.
- **Armas (19):** Daga Oxidada, Espada de Hierro, Arco de Cazador, Vara de Aprendiz, Claymore Real, Arco Élfico, Báculo Arcano,
  Hacha de Matadragones, Espada Bastarda, Hacha de Batalla, Martillo de Guerra, Espada Rúnica, Arco Corto, Ballesta Pesada,
  Arco Largo Élfico, Arco de Cazadragones, Vara de Roble, Cetro de Obsidiana, Grimorio Antiguo.
- **Armaduras (8):** Túnica de Lino, Cota de Malla, Cuero de Montaraz, Placas del Reino, Armadura de Obsidiana, Escamas de Wyvern, Manto del Archimago, Égida Real.
- **Herramientas (8):** Bolsa de Mercader (oro), Pico de Enano (oro + botín), Reloj de Arena del Sabio (XP + Pomodoro), Piedra de Afilar (energía),
  Amuleto del Trébol (suerte), Linterna Nocturna (daño nocturno), Grimorio de Bolsillo (XP), Cuerno del Heraldo (oro + XP).

**Míticos (9):**
- Excalibur del Alba: +8 % crítico y 20 % de Golpe de Luz extra (50 % de daño).
- Arco de las Mil Tormentas: 30 % de Rayo en Cadena (60 %).
- Báculo del Dragón Ancestral: Meteorito cada 5 ataques (150 %).
- Armadura del Rey Inmortal: resucita al instante una vez cada 60 s.
- Manto de Escamas Carmesí: refleja el 25 % del daño.
- Cota del Eclipse: escudo del 25 % de vida en cada tramo.
- Corona de Midas: +40 % oro y lluvia de monedas.
- Reloj del Tiempo Detenido: +50 % recompensas de Pomodoro.
- Cáliz del Destino: +15 % suerte y +25 % XP.

**Celestiales (8), no vendibles en el mercado:**
- Espada del Amanecer Eterno: Golpe de Luz + Rayo en Cadena.
- Arco de la Constelación: Rayo en Cadena + Meteorito.
- Báculo del Fin de las Estrellas: Meteorito + Golpe de Luz.
- Égida del Primer Rey: Resucitar + Escudo de eclipse.
- Coraza de Escamas del Leviatán: Reflejo + Escudo.
- Astrolabio del Destino: Destino + Tiempo Detenido.
- Corona Celestial de Midas: Midas + Destino.
- Caracola de la Marea Eterna: Tiempo Detenido + Midas.

### 7.3 Tablas de botín (`LootEngine`, % por rareza)

| Fuente | Prob. drop | Común | P.Común | Raro | Épico | Legend. | Mítico |
|---|---|---|---|---|---|---|---|
| Enemigo normal | 20 % | 62 | 24 | 9,5 | 3,5 | 0,95 | 0,05 |
| Jefe / Pomodoro / Goblin del Tesoro | 100 % | 0 | 45 | 35 | 15,5 | 4,35 | 0,15 |
| Mercader | 100 % | 0 | 0 | 0 | 70 | 30 | 0 |
| Cofre (Gremio, hito) | 100 % | 0 | 0 | 64,8 | 30 | 5 | 0,2 |

**Celestiales:** solo de jefes de la Costa (0,6 %) y de la Ciudadela Astral (1,2 %), y raramente del Jefe Pomodoro (0,3 %).
La suerte escala las rarezas desde Raro hacia arriba. La ranura del objeto sigue el sesgo de la región.

### 7.3 b Botín físico (Épico+)
Los objetos Épicos o superiores, además del haz de luz, **caen al suelo** como una gema con parábola y 3 rebotes
(`graphics/LootDropFx` lógico, `render/LootDropPool` dibujo; pool de 8). Haz fino por rareza: Épico `#a855f7`,
Legendario `#f59e0b`, Mítico `#f43f5e`, Celestial `#22d3ee`. El objeto **ya está en la bóveda** al caer (nunca se
pierde): recogerlo es solo celebración. Se recoge con un clic (hit-test registrado en `isInteractiveAt`), la mascota
trota a por él (~1,2 s) o solo a los **4,5 s**. Si cae estando en el Bastión, espera en `pendingVisualDrops` y cae al
volver a la expedición.

### 7.4 Forja (`ForgeSystem`)
- **Fusión 3→1:** tres objetos del mismo slot y rareza → uno de la rareza siguiente (hasta Legendario; **nunca** Míticos ni Celestiales).
  Coste base: Común 20, Poco Común 40, Raro 60, Épico 180 oro (+20 % por oleada). Fusionar algo comprado da un objeto comprado.
- **Encantamientos de arma** (coste base 150): Fuego (quema 20 % × 3 ticks en 3 s), ❄️ Hielo (enemigo −25 % vel. ataque 3 s),
  ⚡ Rayo (25 % de golpe extra del 60 %).

### 7.4 b Pestaña Equipo (selector de héroe)
- Fila de héroes con insignia **★** en el líder. Al elegir uno se ven **sus** 3 ranuras, una vista previa del Paper-Doll
  (misma hoja que en combate) y un resumen: líder (ATQ, PV, crítico) o compañero (ATQ, PV y cura ×N del Paladín).
- **«Poner al frente»** cambia el líder sin tocar el equipo de nadie.
- La bóveda compara cada objeto con lo que lleva el héroe elegido en esa ranura (▲ verde / ▼ rojo en la stat principal)
  y el clic dice «Equipar en [Clase]». Las armas que esa clase no puede usar salen atenuadas y desactivadas.
- Herramienta de un compañero: atenuada con la nota «Activa al liderar».
- La **Forja** encanta el arma del héroe elegido, y la Maestría mostrada es la de ese héroe.

### 7.4 c Guardarropa cosmético (`wardrobe/WardrobeSystem.ts`)
Solo apariencia: **nunca** cambia estadísticas y el combate usa siempre el arma real (los proyectiles también).
Se guarda en `PlayerProgress.wardrobe` (guardado v13) y **se conserva al Ascender**.
- **Registro automático:** cada arma o armadura que se posee (bóveda o equipada en cualquiera de los 3 héroes) registra su
  `defId` para siempre, aunque luego se venda o se fusione. Lo comprado Mítico/Celestial se registra al llegar a Nv.28/34
  (misma regla que sus pasivas). Las herramientas no tienen aspecto.
- **Transfiguración por héroe:** `CosmeticLoadout` con arma, armadura, capa, tinte, «Ocultar yelmo» y «Ocultar brillo»
  (del encantamiento). Un arma solo vale para la clase que usa ese tipo (Paladín cuerpo a cuerpo, Montaraz arcos,
  Archimago magia); una armadura vale para todos. `null` = se ve el equipo real / sin capa / colores originales.
- **8 capas** (tela, sombra, ribete): Capa de Viajero (inicial), Robledal (Sello del Bosque), Juramento (Sello de
  Catacumbas), Brasa (Sello del Volcán), Escarcha (Sello del Páramo), Marea (Sello de la Costa), Astral (Sello de la
  Ciudadela) y Veterano (1 Ascensión o racha de 30 días).
- **8 tintes** (sustituyen la paleta de tela y metal de la armadura; nunca contorno, piel, ojos, pelo ni arma): Azul Real
  (inicial), Esmeralda del Bosque (ciudad del Bosque Nv.1 o Bosque Nv.2 superado), Dragón Carmesí, Plata Glacial, Turquesa
  Abisal y Violeta Eclipse (vencer a ese jefe), Obsidiana y Oro (25 jefes o el logro Legendario) y Oro del Enfoque
  (5 Pomodoros o el logro de 10).
- `reconcileUnlocks` es idempotente: corre al cargar (en silencio) y cada segundo; cada novedad avisa con un toast discreto
  (máx. 2 a la vez). Al cambiar el aspecto se emite `hero_appearance_changed`.
- **Interfaz:** la pestaña Equipo tiene el conmutador **[Equipo] | [Guardarropa]**; ambos comparten el selector de héroe y la
  vista previa del Paper-Doll (se actualiza al instante). En el Guardarropa: casillas «Ocultar yelmo» y «Ocultar brillo»,
  botón **«Original»** (quita todo el aspecto de ese héroe) y sub-pestañas **Arma · Armadura · Capa · Tinte**. Cada una
  empieza con «Usar equipado actual» / «Sin capa» / «Colores originales», muestra «Desbloqueadas: X / Y» y una cuadrícula
  donde lo activo va resaltado; capas y tintes llevan muestras de color, y lo bloqueado sale atenuado con un **candado
  pixel art** (`lock_closed` de `IconArt`) y un tooltip que explica cómo conseguirlo.

### 7.4 d Sets de Equipo (`ItemSets.ts`, guardado v14 `itemSets`)
Las piezas con el mismo emblema equipadas en el **mismo héroe** (arma, armadura, herramienta) activan bonos a 2 y 3 piezas.
Lo comprado que aún no rinde al 100 % (o con la pasiva dormida) **no cuenta** para el set.

| Set | 2 piezas | 3 piezas |
|---|---|---|
| Roble y Frontera | +12 % oro en Bosque y Catacumbas | +15 % daño a Élites, +10 % vel. ataque |
| Forja del Dragón | +20 % quemadura | +15 % ataque, +10 % crítico |
| Mareas y Hielo | +15 % defensa (tope global de defensa 75 %), −35 % escudo de escarcha / ralentización por hielo | +12 % vida, +15 % robo de vida |
| Astral del Cronista | +15 % XP, +15 % energía | +10 % suerte, +20 % Definitiva |

El tooltip del objeto muestra «Set X: n/3 en Héroe» con ✔ en los bonos activos; completar un set lanza un aviso (una vez por set).

### 7.4 e Bóveda: filtros y Venta rápida
- Filtros **Todos · Armas · Armaduras · Herramientas** (botones `data-interactive`).
- **Vender ≤ Poco Común:** vende de golpe los Comunes y Poco Comunes de la bóveda; nunca toca objetos con candado, equipados
  ni Raros o superiores. Pide **dos clics** (el botón se arma 4 s mostrando el oro exacto «¿Confirmar? +N oro»).

### 7.5 Ventaja limitada (`PurchaseRules`)
- Los objetos son intercambiables y vendibles en el Mercado de Steam (`tradable`/`marketable`; los Celestiales no son vendibles).
- Lo comprado o recibido fuera del juego lleva `origin: 'market'` y **rinde como mucho al nivel de botín ganado jugando + 3**.
- Las pasivas de Míticos/Celestiales comprados **duermen** hasta el héroe Nv.28 / Nv.34.
- Habilidades, armas del Camino, talentos, recursos, ciudades y ejército **solo se ganan jugando**.
- Todo nivel debe poder superarse sin comprar nada; se comprueba con simulación al tocar el balance.
- Capa de integración: `InventoryBridge` (`IInventoryProvider`: LocalMock hoy, stub de Steam Inventory, `exportSteamItemDefsJson`).

---

## 8. Reino, recursos y ejército

### 8.1 Materias primas (`KingdomSystem`)
Madera · Piedra (es la **Piedra de Reino** del Bastión) · Trigo.
Caen de enemigos: normales 35 % (piedra solo 25 % de esas veces), Élites x3, Jefes x8, +20 % por nivel de expedición.
Rendimiento por bioma: Bosque 2 madera + 1 trigo · Catacumbas 1 piedra + 1 madera · Volcán 1 piedra + 1 madera ·
Tundra 1 piedra + 1 trigo · Costa 2 trigo + 1 madera · Astral 1 de cada.

### 8.2 Tierras de producción
Niveles 0–10, producen online y offline con **tope de 8 h**:
- **Granja:** 30 trigo/h por nivel. Coste: 800 oro × 1,75^n, madera 20 × 1,55^n, piedra 2 + 2n (desde Nv.2).
- **Aserradero:** 24 madera/h. Coste: 1000 × 1,75^n oro, madera 15 × 1,5^n, piedra 2 + 2n (desde Nv.1), trigo 10 × 1,5^n.
- ⛏️ **Cantera:** 2 piedra/h. Coste: 1500 × 1,8^n oro, madera 40 × 1,55^n, trigo 20 × 1,5^n.

### 8.3 Ciudades
6 ciudades, una por región conquistada, niveles Sin fundar → **Aldea → Pueblo → Villa → Ciudad → Capital** (máx. 5).
Todas dan **+2 % de oro por nivel** más su bono propio:
Robledal (Bosque) +10 % madera/nivel · Piedrahonda (Catacumbas) +10 % piedra · Forjafuego (Fragua) +3 % ataque ·
Escarchavela (Ciudadela de Escarcha) +3 % vida · Puerto Marea (Costa) +10 % trigo · Altaestrella (Astral) +4 % XP.
Coste del nivel n→n+1: oro 2500 × 2,2^n, madera 60 × 1,9^n, piedra 6 × 1,8^n, trigo 40 × 1,9^n.

**Ciudades en el horizonte** (`render/backgrounds/CityHorizon.ts`): la ciudad de la región se ve en el plano lejano del
parallax (0,15x) y crece con su nivel. Nv.1 Aldea: tres chozas con humo · Nv.2 Pueblo: casas y atalaya de madera ·
Nv.3 Villa: muralla, 2 torres y banderas · Nv.4 Ciudad: fortificada, torre del homenaje y ventanas cálidas al atardecer y de
noche · Nv.5 Capital: monumento propio (Robledal: árbol-fortaleza · Piedrahonda: obeliscos con runas · Forjafuego: forja de
dos chimeneas con brasas · Escarchavela: agujas de hielo · Puerto Marea: faro a rayas con linterna · Altaestrella:
observatorio con telescopio). Paleta por bioma; se hornea una vez por (bioma, fase, nivel) con `toonPass` y el desvanecido
de 24 px; por frame solo `drawImage` y las luces animadas (humo, ventanas, antorcha, runas, lava). Bioma → región con
`REGION_OF_BIOME`.

### 8.4 Ejército (`ArmySystem`)
- **Cuartel** niveles 1–5; plazas 6 / 12 / 20 / 30 / 40. Coste: oro 2000 × 2,3^n, madera 80 × 1,8^n, piedra 8 × 1,8^n, trigo 30 × 1,8^n.
- Descarga de apoyo cada **1,5 s** si el enemigo está a menos de 150 px. Los soldados se dibujan detrás del héroe.
- Comen **Trigo cada hora** (mantenimiento por unidad). Con hambre no combaten ni dan bonos, pero **nunca desertan**;
  vuelven con al menos 15 min de trigo guardado (mínimo 5).
- Topes: +80 % vida, +40 % ataque, curación de Clérigos 3 % por descarga.

| Unidad | Cuartel | Coste (oro/madera/piedra/trigo) | Trigo/h | Efecto |
|---|---|---|---|---|
| Milicia | 1 | 600 / 12 / 0 / 15 | 2 | +2 % vida y lanzazos (3 % del ataque/s) |
| Arqueros | 2 | 1200 / 25 / 2 / 20 | 3 | Flechas de apoyo (7 %/s) |
| Ballesteros | 3 | 2400 / 40 / 6 / 25 | 4 | +1 % ataque y virotes (9 %/s) |
| Caballeros | 4 | 4000 / 30 / 8 / 45 | 6 | +2,5 % vida, +2 % ataque y cargas (5 %/s) |
| ✝️ Clérigos | 5 | 6000 / 20 / 12 / 60 | 5 | +1,5 % vida y curan 0,2 % de la vida del héroe por descarga |

---

## 9. El Bastión (`BastionSystem`)
Base de operaciones con escena propia (fundido de 0,4 s entre expedición y Bastión; decorativa, no clicable).
**Piedra de Reino:** expedición 3 (+1 cada 3 niveles), contrato diario 2, Cofre del Gremio 5, día de racha 4, Pomodoro 3, bienvenida 5.

4 edificios, niveles 1–3:

| Edificio | Bono (Nv.1/2/3) | Coste (oro/piedra) | Requisito |
|---|---|---|---|
| Plaza y Fogata | +10/20/35 % progreso offline; Escudos de racha máx. 3 | 250/4 · 1200/12 · 5000/30 | — |
| ⚒️ Herrería | −10/20/30 % oro en la Forja y +5/10/15 % stats del equipo | 400/5 · 1800/15 · 7000/35 | 1 Sello |
| Torre Arcana | +10/20/30 % carga de energía y +10/20/30 % Pomodoro | 500/6 · 2200/16 · 8000/40 | 2 Sellos o 3 Pomodoros |
| Taberna del Viajero | +5/10/15 % oro; Bien Descansado hasta 10/15/25/40 min | 350/5 · 1500/14 · 6000/32 | Racha de 7 días o 10 contratos |

**Bien Descansado:** 3 s de buff por cada segundo en el Bastión (mínimo 10 s): XP x1,2 y oro x1,1.
Visita automática del lunes tras el Refugio de Fin de Semana (8 s).

**Bastión vivo** (`bastion/BastionLife.ts` lógica pura + `render/bastion/BastionTrophies.ts`; nada se guarda, todo se deriva):
- **Expositor de trofeos** a la izquierda de la Herrería: `bossTrophiesMask` (6 bits, se recalcula a 1 Hz) marca los Jefes de
  Región vencidos al menos una vez: hacha orca (Bosque), cráneo de trol (Catacumbas), cuerno carmesí (Volcán), cristal de
  hielo (Páramo), colmillo de leviatán (Costa) y corona rota (Astral). Sin ganar, un clavo vacío. Se hornea por máscara.
- **Brasero de la racha** entre la Herrería y la Plaza: 0 días brasas · 1–6 llama naranja (`#fb923c`/`#f97316`) · 7–13 azul
  (`#38bdf8`/`#2563eb`) · 14–29 violeta (`#c084fc`/`#9333ea`) · 30+ dorada (`#fde047`/`#f59e0b`); 3 fotogramas horneados por
  escalón y halo al atardecer y de noche.
- **Mascotas que pasean:** la activa sigue junto a la fogata; las demás desbloqueadas (hasta 4 huecos) van y vienen entre
  los edificios con pausas en los extremos (`petWalk`, sin asignaciones), con sus sprites `petHd`; las voladoras flotan.

---

## 10. Productividad, constancia y eventos

### 10.1 Actividad y privacidad
`electron/activityTracker.ts` usa `uiohook-napi`. **NUNCA lee, guarda ni imprime qué tecla se presionó**: solo registra el
evento genérico de «actividad» (pulsos), como máximo 1 IPC cada 200 ms. Cada pulso carga +2 de energía. Se puede desactivar en Ajustes.

### 10.2 Pomodoro (`PomodoroSystem`)
25 minutos por defecto (10 s en modo prueba). Al completarse: recompensas x1,25, aparece el **Jefe Pomodoro** (Dragón Dorado Antiguo),
+3 Piedra de Reino y aviso de 4 s. La música puede sincronizarse (bajar o pausar en los descansos).

### 10.3 Rachas diarias (`StreakSystem`)
- El día cuenta con **5 minutos activos** de juego **o 15 enemigos** derrotados (fecha local).
- **Bono de constancia:** +5 % XP y oro por día, tope +35 %.
- **Escudos de Racha:** 1 gratis cada 7 días; máximo 2 (3 con la Plaza a Nv.3); comprar uno cuesta 500 oro.
- **Refugio de Fin de Semana** (modo Lunes–Viernes): perdona sábados y domingos.
- Si el reloj retrocede, se ignora. Calendario de 7 días. Color de llama: 1–6 naranja, 7–13 azul, 14–29 morado, 30+ dorado.
- **Cofres de Racha:**
  - Día 3: Raro + oro (150 + 40 × oleada).
  - Día 7: Épico + 1 Escudo.
  - Día 14: Épico (25 % Legendario) + título «Guardia Constante».
  - Día 30: Legendario (2 % Mítico) + aura «Llama del Veterano».
  - Día 60: Legendario (5 % Mítico) + oro x4.

### 10.4 Tablón de Contratos (`DailyQuestSystem`)
3 misiones diarias (categorías combate, gremio y foco). Recompensa: oro (oro de un enemigo × N) y XP (fracción del nivel).
Al completar 3/3 se abre el **Cofre del Gremio** (mín. Raro; Épico 30 %, Legendario 5 %, Mítico 0,2 %; +10 % de XP del nivel).
- **Combate:** Caza en el Reino (30 enemigos) · Cazador de Jefes (2 jefes) · Golpe Certero (25 críticos) · Avance de Campaña (2 expediciones) · Respuesta a la Crisis (1 expedición en la Crisis).
- **Gremio:** Poder Arcano (3 Definitivas) · Ayuda del Comandante (15 clics de ataque) · Maestro Herrero (Forja 1 vez o 3 mejoras) · Botín de Batalla (4 objetos).
- **Foco:** Enfoque del Sabio (1 Pomodoro) · Jornada Productiva (300 pulsos, o 10 min activos sin tracker) · Guardia Activa (15 min combatiendo).

### 10.5 Guardia Dominical (`SundayBonusSystem`)
Los domingos: **x2 oro, XP y Piedra de Reino** (nunca rarezas ni progreso offline). Se suspende si el reloj retrocede más de 2 min.

### 10.6 Progreso offline y AFK (`OfflineSystem`)
Calcula lo ganado con la app cerrada según el DPS actual: mínimo 2 min, máximo 12 h, eficiencia 75 % (más la Plaza y Fogata).
Modo Campamento AFK tras los minutos configurados (5 por defecto).

### 10.7 Eventos del mundo (`WorldEventSystem`)
Cada 10–15 min:
- **Goblin del Tesoro:** cruza corriendo a 210 px/s; si lo atrapas da oro x8 y botín. El Gato Negro lo atrapa si pasa cerca.
- **Mercader Ambulante:** 60 s, ofrece un Épico/Legendario con 40 % de descuento.

**Encuentros de Camino** (guardado v14 `roadEvents`): un temporizador propio dispara uno cada **16–24 min de juego activo**
(ni en el Bastión ni descansando). Máximo **uno a la vez**, y no coinciden con goblin ni mercader. Con la ventana oculta
(Ctrl+Shift+H, tick de 1 Hz) ni el temporizador ni el encuentro en curso avanzan.
- **Altar del Reino (45 s):** al hacer clic en el Altar se abre un **mini-popover HTML** anclado encima de él (siempre dentro
  de la ventana de 420 px, `data-interactive`) con **+25 % XP** o **+25 % Oro** durante **8 min**. Los dos orbes del canvas
  también sirven. Una bendición nueva sustituye a la anterior. El HUD muestra la bendición y sus minutos.
- **Bardo Errante (90 s):** toca detrás del grupo: regenera **2 % de la vida máxima por segundo** y **+25 % de carga de
  energía**. Su melodía (`bardSong`) respeta volumen y silencio.
- **Caravana (dura la oleada actual):** nunca aparece en oleada de Jefe. Si la oleada termina sin que caiga el líder, paga
  Madera, Piedra y Trigo (6 + 3 por región + 20 % por nivel) con un aviso; si el líder cae, huye.
- Altar y orbes están registrados en `isInteractiveAt` (click-through); Bardo y Caravana son decorativos.

### 10.8 Mascotas (`PetSystem`)
- Lobo (600 oro): +10 % ataque, muerde cada 4 s.
- Hada (2500 oro): cura 3 % de vida cada 5 s.
- Gato Negro (6000 oro): +15 % oro y atrapa al Goblin del Tesoro.
- Mini Dragón (12 Fragmentos de Alma): bola de fuego cada 6 s.
- Cualquier mascota activa va a por el **botín físico** del suelo (150 px/s) y lo recoge.

**Evolución con Trigo** (guardado v15 `pets.stages`, persiste al Ascender): 3 etapas por mascota. Alimentar cuesta
**300 Trigo** (etapa 0→1) y **1200 Trigo** (1→2), y nunca deja menos de **4 h de mantenimiento del Ejército** (si no, el botón
explica por qué está bloqueado).

| Mascota | Etapa 0 | Etapa 1 | Etapa 2 |
|---|---|---|---|
| Lobo → Lobo Crecido → Lobo Alfa | +10 % ataque, mordisco 4 s | +15 %, 3,5 s | +22 %, 3 s, sangrado 15 % 3 s |
| Hada → Hada Crecida → Hada Astral | cura 3 % / 5 s | 4,5 % / 4,5 s | 6 % / 4 s y +5 % energía |
| Gato Negro → Gato Crecido → Gato de las Sombras | +15 % oro | +22 %, atrapa goblin a 80 px | +30 %, 120 px, +5 % botín |
| Mini Dragón → Dragón Crecido → Dragón Ancestral | bola de fuego 6 s | 5 s, ×1,25 daño | 4 s, ×1,5 daño, quemadura 15 % |

El daño por segundo de la mascota suma de forma conservadora al Poder del héroe. Cada etapa tiene su sprite `petHd`
(adornos sobre la base) en la expedición, el campamento y el Bastión. UI en Progreso → Mascotas: insignia de etapa,
efecto, botón **Activar** y botón **Alimentar** (`data-interactive`).

### 10.9 Ascensión (`AscensionSystem`)
- Requisito: 4 Sellos clásicos o un Nv.5 superado. **Fragmentos de Alma** = floor((suma de niveles superados)^1,35) + Sellos × 3.
- Reinicia nivel, XP, oro, oleada y mejoras básicas; las expediciones vuelven a Nv.1.
- Se conservan regiones, Sellos, capítulos, Legendarios, Míticos, Celestiales, lo bloqueado con candado, mascotas, logros, bestiario,
  estadísticas, talentos, Maestría, **rangos de Maestría de Caza**, **etapas de mascota**, el registro de **Sets completados** y el **Guardarropa** (aspectos registrados, capas, tintes y el aspecto de cada héroe).
- **Perks:** Codicia Eterna (+20 % oro/nv, máx. 10) · Filo Ancestral (+15 % daño/nv, máx. 10) ·
  Ojo del Buscador (+10 % rarezas/nv, máx. 5) · Inicio Veloz (+50 % vel. ataque en las oleadas 1–10).
  Coste = base × crecimiento^nivel (3×1,6 · 4×1,6 · 5×1,7 · 10).

### 10.10 Logros
Primera Sangre · Cazador (100) · Exterminador (1.000) · Matajefes · Pesadilla de Jefes (25) · Explorador (Nv.2) ·
Veterano (Nv.5) · Leyenda Viva (Nv.10) · Portador de la Corona (4 Sellos) · Guardián del Firmamento (6 Sellos) ·
Cronista del Reino (Libro Primero) · Aprendiz (Nv.10) · Maestro (Nv.25) · Bolsillos Llenos (1.000 oro) · Magnate (100.000 oro) ·
Golpe Certero (100 críticos) · Concentrado (1 Pomodoro) · Monje del Foco (10 Pomodoros) · ¡Legendario! · Renacido (primera Ascensión).

**API Names de Steamworks** (`src/platform/steamAchievements.ts`; el id interno se guarda en la partida y no se renombra):

| Logro | Id interno | API Name |
|---|---|---|
| Primera Sangre | `first_blood` | `ACH_FIRST_BLOOD` |
| Cazador (100) | `hunter_100` | `ACH_HUNTER_100` |
| Exterminador (1.000) | `hunter_1000` | `ACH_SLAYER_1000` |
| Matajefes | `boss_1` | `ACH_BOSS_SLAYER` |
| Pesadilla de Jefes (25) | `boss_25` | `ACH_BOSS_NIGHTMARE_25` |
| Explorador (Nv.2) | `wave_10` | `ACH_EXPLORER_LV2` |
| Veterano (Nv.5) | `wave_25` | `ACH_VETERAN_LV5` |
| Leyenda Viva (Nv.10) | `wave_50` | `ACH_LIVING_LEGEND_LV10` |
| Portador de la Corona (4 Sellos) | `seals_4` | `ACH_CROWN_BEARER_4` |
| Guardián del Firmamento (6 Sellos) | `seals_6` | `ACH_FIRMAMENT_GUARDIAN_6` |
| Cronista del Reino | `chronicle` | `ACH_CHRONICLER_BOOK1` |
| Aprendiz (Nv.10) | `level_10` | `ACH_APPRENTICE_LV10` |
| Maestro (Nv.25) | `level_25` | `ACH_MASTER_LV25` |
| Bolsillos Llenos | `gold_1k` | `ACH_FULL_POCKETS_1K` |
| Magnate | `gold_100k` | `ACH_TYCOON_100K` |
| Golpe Certero | `crit_100` | `ACH_CRITICAL_100` |
| Concentrado | `pomodoro_1` | `ACH_FOCUSED_1` |
| Monje del Foco | `pomodoro_10` | `ACH_FOCUS_MONK_10` |
| ¡Legendario! | `legendary` | `ACH_LEGENDARY_ITEM` |
| Renacido | `ascend` | `ACH_REBORN_ASCENSION` |

Los demás logros internos (goblin, Forja, mascotas, Bastión, rachas, ejército, ciudades, Maestría…) solo existen en el juego.
Al conectar Steam se activan retroactivamente los ya ganados.

### 10.11 Twitch (`TwitchSystem`)
Con un canal configurado, el chat interviene:
- `!atacar`: proyectil del 50 % del ataque.
- `!curar`: cura el 10 % de la vida.
- `!jefe`: votación de 3 espectadores distintos en 2 min para invocar al **Jefe del Chat**.

Cooldown de 30 s por espectador.

### 10.12 Otros
- **Tarjeta RPG** exportable de 520x280 (StatsCard).
- **Estadísticas de productividad** (ProductivityStats).
- Avisos/toasts en el canvas (ToastQueue).
- Selector de monitor.
- Abrir al iniciar Windows.

---

## 11. Historia: la Crónica del Reino (`StoryCampaign`)

Los actos se desbloquean con el avance real. Solo se guardan los actos leídos y los ya anunciados.

**Personajes:**
- **Tú**, Héroe del Reino.
- **Sir Aldric**, Caballero Mentor.
- **Fray Ondo**, Cronista del Reino.
- **Lyra Hojaplata**, Cartógrafa Élfica.
- **Maela Yunquefuerte**, Herrera Enana.
- **Corvin el Tuerto**, Capitán Fantasma.
- **Selene**, Oráculo de las Estrellas.
- **Rey Eclipsado**, Primer Rey del Reino (el villano).

**Actos:**
1. **Prólogo · La vela del cronista** (inicio): año 312 de la Corona. Aldric recluta al héroe «que no se rinde frente a su escritorio»; cada tarea aviva su fuerza. Lyra entrega su mapa.
2. **Acto I · Los que huían** (Bosque): los orcos no atacaban, huían; las runas de fuego apuntan a las Catacumbas.
3. **Acto II · La tumba sin nombre** (Catacumbas): una tumba real vacía con el nombre borrado; Aldric calla; los cultistas sirven a alguien en la Fragua.
4. **Acto III · El yunque recuperado** (Fragua): Maela recupera sus forjas y ofrece fundir el botín «de tres en tres» (la Forja); hay escamas azules de otro dragón.
5. **Acto IV · La joya negra** (Ciudadela de Escarcha): la Corona brilla salvo su joya central, negra; el mar ruge al oeste.
6. **Acto V · La tripulación ahogada** (Costa): Corvin, condenado por el «Rey que devora la luz», entrega la llave de cristal.
7. **Acto VI · El escudero y el rey** (Ciudadela Astral): Selene recibe al héroe; el Rey Eclipsado revela que Aldric fue su escudero y se negó a apagar el sol con él.
8. **Interludio · Otra vida** (primera Ascensión): «cada vida te hace más fuerte».
9. **Epílogo · El Trono del Vacío** (Sello de las Estrellas): el Rey huyó al Trono del Vacío. Fin del Libro Primero.

**Avisos de jefe (BOSS_BARKS):**
- Aldric: «¡Escudo arriba! Ese Caudillo pega fuerte.»
- Lyra: «Ese troll lleva siglos sin ver la luz.»
- Maela: «¡Ese dragón duerme sobre MI yunque!»
- Ondo: «el frío no detuvo al héroe».
- Corvin: «¡Cuidado con su cola, grumete!»
- Selene: «Su escudo de eclipse vuelve. ¡Rómpelo!»

**Libro Segundo (Trono del Vacío, `BOOK_TWO`):** 3 actos que se desbloquean al completar el Trono del Vacío Nv.1, Nv.2 y Nv.3:
I · Las columnas rotas (Ondo, Selene, el eco del Rey y el héroe), II · El precio del trono (Maela y Aldric quieren el trono),
III · El Sello del Vacío (cada aliado pide el trono). Con el Sello del Vacío el jugador decide en el Códice a quién lo confía
(permanente; solo puede cambiarse tras otra Ascensión): **Selene** +15 % Energía y +10 % daño de la Definitiva (título
«Portador del Faro Eterno»), **Maela** +12 % stats de equipo y −15 % coste de la Forja («Mano de la Forja Compartida»),
**Aldric** +15 % vida máxima y +15 % daño del ejército y compañeros («Guardián al Pie del Trono»). Cada decisión muestra un
epílogo de Fray Ondo. El logro de la Crónica (`BOOK_ONE`) no incluye el Libro Segundo. Aviso de jefe: Ondo, «Ese trono no está
vacío. Nunca lo ha estado.»

---

## 12. Audio
- **Efectos:** `SoundSystem` (síntesis retro). Volumen por defecto 25 %, silenciable. Game Feel: aviso de jefe
  (zumbido grave), parada («cling» metálico; la perfecta con campanazo) y recogida de botín.
- **Música:** reproductor lo-fi medieval.
  - Fuente **generativa**: compositor procedural en Re Dórico (`ProceduralLofiMedieval`), con crepitar opcional y aleatorio.
  - Fuente **local**: el jugador elige `.mp3`/`.ogg`/`.wav` de hasta 80 MB, que se reproducen como Blob URL.
  - Volumen y fundidos propios; sincronía con el Pomodoro (bajar o pausar en descansos).

---

## 13. Ajustes
- **Idioma:** Español / English / Português / Français / Deutsch, cada uno escrito en su propio idioma (se aplica al momento, sin recargar; también a la bandeja y a Steam Rich Presence).
- **Steam:** indicador «Steam: Conectado (nombre) / Offline» y «Steam Cloud: Activo / Local».
- **Partida:** «Exportar partida» (diálogo nativo, `.json`) e «Importar partida» (pide confirmación «Esto reemplazará
  tu partida actual», valida el JSON y su estructura, lo escribe y recarga el renderer limpiamente).
- Volumen y silencio.
- Tracker de actividad.
- Abrir al iniciar.
- Minutos para AFK.
- Canal de Twitch.
- Debug de hitboxes.
- Modo Lunes–Viernes.
- Definitiva automática.
- Golpes con impacto (hitstop y sacudida; `impactFxEnabled`, activado por defecto).
- Modo de fondo («Solo Suelo / Transparente») y opacidad 35–100 %.
- Hora de la escena.
- Clima (activado y modo).
- Música: volumen, silencio, fuente, sincronía, crepitar, descansos, aleatorio y pistas.

---

## 14. Dirección de arte

- **Pixel art medieval**, sin suavizado. Todo se genera **proceduralmente** al arrancar (nunca por frame) y puede
  sustituirse por PNG en `public/assets/sprites/` (formato en `ASSETS.md`: grid o strips; filas idle/walk/attack/hit/death).
- **Estilo «Dragón Carmesí»** (el favorito del dueño del proyecto): cada parte del cuerpo con **contorno negro propio**
  (óvalos, trazos y triángulos con contorno, en `hdDraw.ts`) y volumen con luz y sombra. Silueta legible ante todo:
  nada de cuerpos casi negros (el contorno es lo único oscuro).
- **Héroes chibi HD** (`HdSprites`): 32x32 dibujados a x2. Cabeza grande, ojos con brillo, mejillas; caras normal, parpadeo, dolor y concentración.
- **Humanoides HD** (`HdMonsters`):
  - Plantilla con complexiones (normal, robusto, bajo).
  - Cabezas: humano, orco, goblin, calavera, capucha, yelmo, naga y pálido.
  - Armas: espada, daga, hacha, gran hacha, bastón, tridente, lanza y palo.
  - Parte inferior: piernas, huesos, túnica, cola y humo.
- **Criaturas HD** (`HdCreatures`): lobo, espectros, murciélago (de frente), wyvern (alas membranosas), fuego fatuo y gólem.
- **Trolls:** jorobados con partes separadas (cabeza adelantada, mandíbula y colmillos). De Caverna y de Escarcha 36x36 a x2; el Ancestral 32x32 a x3.
- **Dragones:** alas membranosas que baten, cuello largo, cuernos y cola con punta.
- **Jefes HD** (32x32 a x3): Caudillo Orco (gran hacha, capa y estandarte, cuernos), Rey Eclipsado (halo de eclipse, corona rota,
  capa púrpura) y Jefe del Chat (capucha morada con burbujas de chat). **Cangrejo Acorazado** HD 36x36 a x2.
- **Mascotas HD** (`petHd`, 32x32 a x1): lobo, gato, hada y dragoncito, con contorno propio.
- Los dragones y el Leviatán ya eran el modelo del estilo y se mantienen.
- **Escenarios al estilo del dragón** (`toonPass.ts`): una pasada al hornear cada capa (nunca por frame).
  - Contorno oscuro en cada silueta que toca el cielo.
  - Línea interior donde una forma tapa a otra más clara (árbol delante de colina, torre delante de muralla).
  - Brillo de volumen bajo el borde superior.
  - Lo lejano lleva un trazo más suave para no perder profundidad. Respeta el envoltorio horizontal (sin costuras).
  - Se aplica a las 12 capas lejanas/medias, al suelo y a los edificios del Bastión. Los decorados del suelo llevan un aro de 1 px (`outlined`).
- **Iconos del menú y del HUD** (`IconArt.ts`): pixel art 16x16 con contorno en lugar de emojis. Pestañas (mapa, yunque, escudo,
  corona, libro, engranaje), botón Menú (escudo heráldico), Bastión, racha (llama), Definitiva (rayo), música y clima
  (sol, tormenta, niebla, ceniza, nieve) candado cerrado/abierto, las 7 regiones (pino, calavera, volcán, cristal de hielo, ola, estrella y remolino del Vacío),
  las 3 ranuras (espada, coraza, pico) y los 3 encantamientos (fuego, hielo, rayo). Se generan una vez como data URL
  (`iconUrl` / `getIconDataUrl`; `iconImg` crea el `<img>`; mapas `REGION_ICON`, `SLOT_ICON`, `ENCHANT_ICON`). Sustituyen a
  los emojis en los nodos y la ficha del Mapa, las ciudades del Reino, las ranuras y la bóveda de Equipo, el Guardarropa,
  la Forja (ranuras y encantamientos), el candado de la bóveda y la oferta del mercader.
- **Paper-Doll de los héroes** (`equipmentVisuals.ts`, `HeroPaperDoll.ts`, `HeroPaperDollCache.ts`): el arma y la armadura
  equipadas se ven sobre el chibi HD.
  - Por `defId`: 15 estilos de arma (daga, espada, mandoble, hacha, gran hacha, martillo, espada rúnica, arco corto, arco
    largo, arco élfico, ballesta, varita, báculo, cetro, grimorio) y 8 de armadura, cada uno con paleta
    principal/secundario/acento/brillo. Sin entrada → estilo genérico de la clase; sin objeto → aspecto base.
  - Guardarropa (`resolveHeroAppearance.ts`): resuelve qué arma/armadura se ve (transfiguración o equipo real), la capa,
    el tinte (`applyDyePalette` sobre la paleta de la armadura; sin armadura tiñe la ropa base), el yelmo oculto (pelo chibi
    con flequillo dentado y mechones) y el brillo del encantamiento.
  - Capas: capa (triángulo ancho con ribete + manto sobre los hombros) → piernas → torso (color de la armadura) → detalle de armadura → cabeza con sus 4 caras → brazo y arma.
    Encantamiento: chispas de fuego, hielo o rayo en el filo/cabezal. Se hornea antes de `refine.ts`.
  - Caché LRU de **16** hojas, clave `clase:arma:armadura:capa:tinte:yelmo:encantamiento`; sin asignaciones por frame si el equipo no cambia.
    Un PNG propio del héroe (`source: 'png'`) siempre tiene prioridad.
  - Proyectiles: virote corto con aletas metálicas si el tirador lleva ballesta, estela del color del encantamiento y
    núcleo de la bola arcana teñido con la gema del arma.
- `refine.ts`: sombreado y Scale2x/3x por celda al generar.
- **Escenarios:** 6 biomas x 3 horas del día, horneados por (bioma, fase). Bastión con capa estática cacheada.
- **Interfaz «Pack B»:**
  - Marco de madera con ribete de oro, remaches en las esquinas y pestañas en relieve.
  - Cintas de sección y botones de latón.
  - El panel va con `z-index` sobre el HUD y la barra de XP.
- **Mapa del Reino** (`MapArt`): ilustración pixel art de 172x62 escalada sin suavizado.
  - Contenido: mar, costas, paisaje por región, caminos, Bastión, rosa de los vientos y niebla en las regiones bloqueadas.
  - Nodos redondos con el color de la región, nombre corto y una bandera en la región activa.
- **Encuentros de Camino** (`RoadEncounterArt.ts`): Altar de piedra con llama azul, Bardo con laúd y Caravana con carro y
  toldo, en el estilo del Dragón Carmesí, horneados una vez; orbes de bendición dorado/azul. Fundido de entrada/salida 0,6 s.
- **Mascotas por etapa** (`HdCreatures.petStageSheet`): la base `petHd` + adornos por etapa (melena y cicatriz del Lobo Alfa,
  alas y corona del Hada Astral, ojos y cola de sombra del Gato, cuernos y alas mayores del Dragón Ancestral), en caché.

---

## 15. Historial de versiones (resumen de commits)
Fases 1–6 (ventana transparente, combate, tienda, Pomodoro, arte, audio, empaquetado) → Bloques de expansión 1–4 (Ascensión,
offline, AFK, eventos, mascotas, Forja, día/noche, tecla del jefe, monitor, tarjeta, Twitch, bestiario, logros) → Tablón de Contratos →
Mapa del Reino → Bastión, rachas y Guardia Dominical → Objetos unificados y Míticos → Curva de XP lenta → Packs A–F (estética, escenarios,
Definitivas, clima, debug de sprites, música) → Arsenal por clase → Packs I, K, J, L, M, N, O (Costa y Astral, Celestiales, Crónica,
aliados, oleadas y Élites, talentos, Camino del Héroe) → Packs P, Q, R (recursos y ciudades, ejército, ventaja limitada) → Ritmo de
progresión → Maestría → Grupo de 3 héroes → Materias primas en la barra → Personajes más grandes → Ballesteros y Clérigos →
Siluetas por héroe → Instalador automático (GitHub Actions) → Arte refinado de enemigos → Monstruos reconocibles →
Héroes chibi HD y trolls rediseñados → Todos los enemigos HD al estilo del dragón → Mapa ilustrado y panel de madera y oro →
Documento Maestro → Todo el juego al estilo del dragón (jefes, cangrejo y mascotas HD, escenarios con contorno, iconos pixel art) →
Guardado en archivo JSON con copias rotativas y Exportar/Importar → Base de i18n español/inglés →
Steamworks real: 20 logros, Steam Cloud y Rich Presence → Equipo por héroe con Paper-Doll (datos y guardado v11,
sprites con arma/armadura visibles, pestaña Equipo con selector de héroe) → **Familias de arma, Grimorio A/B y Definitivas B**
(guardado v12) → Game Feel: hitstop, tajos, parada de jefes y botín físico → **Guardarropa cosmético: transfiguración,
8 capas, 8 tintes, ocultar yelmo/brillo y vista [Equipo] | [Guardarropa]** (guardado v13) → **Ciudades en el horizonte
(Nv.0–5 con monumentos de Capital), Bastión vivo (trofeos, llama de racha, mascotas que pasean) e iconos pixel art de
regiones, ranuras, encantamientos y candados** → **Sets de Equipo, Maestría de Caza, Encuentros de Camino (Altar, Bardo,
Caravana), filtros y Venta rápida de la Bóveda** (guardado v14) → **Evolución de Mascotas con Trigo (3 etapas, sprites por
etapa) y ajustes de Encuentros: 16–24 min, sin caravana en oleada de Jefe, congelados con la ventana oculta y mini-popover del
Altar** (guardado v15, actual) → **i18n completo: todos los textos con clave y 5 idiomas (español, inglés, portugués, francés y
alemán) elegibles en Ajustes** → **Expansión AM, 5 fases (guardado v16, `progress.expansion`):** fase 1 Runas y Engarces,
Reacciones Elementales del Trío y Reliquias de Expedición (d0935fa) · fase 2 Votos del Reino, Fisura del Vacío semanal y
Guarnición con tope de producción de 12 h (afda19d) · fase 3 Auto-Herrería, Alquimia del Bastión y Perfiles de equipo
(3a25ef5) · fase 4 Tareas del día con ciclo de descanso, Inspiración del Escriba, atenuar al pasar el ratón y paisajes sonoros
(0a624ce) · fase 5 Charlas del trío, Pergamino del día, Códice de Fray Ondo, **Trono del Vacío jugable** y **Libro Segundo**
(e575193). Detalle en §18. Cierre AM: el bioma `void` faltaba en `BIOMES` y el Trono del Vacío se veía con el escenario
del Bosque; ya usa su cielo eclipsado, suelo y ambiente propios. Botón de depuración «Forzar charla» en Ajustes.

---

## 16. Ideas y pendientes conocidos
- Integración real con Steam Inventory (hoy es un stub).
- Steam: poner el AppID real en `STEAM_RELEASE_APP_ID`, crear los 20 logros con sus API Names (§10.10) y subir
  `docs/steam_rich_presence_loc.vdf`; en Steam Cloud, cuota de 1 archivo `save.json` (≤ 8 MB).
- Steam: probar con AppID 480 → abrir Steam, `npm run dev` (o `STEAM_APP_ID=480`), Ajustes debe mostrar
  «Steam: Conectado»; desbloquear «Primera Sangre» y verlo en el overlay de Steam/perfil (Spacewar).
- i18n: revisión de las traducciones pt/fr/de por hablantes nativos; Rich Presence de Steam en pt/fr/de (`docs/steam_rich_presence_loc.vdf`).

---

## 17. Cómo mantener este documento (para Gemini, Claude o cualquier colaborador)
1. Con **cada cambio** del juego, actualizar la sección afectada, la fecha y el commit de la cabecera, y el historial (§15).
2. Los números salen del código: `src/game/config.ts` y los registros de cada sistema (rutas indicadas entre paréntesis en cada sección).
3. Mantener la copia del repositorio y la de Google Drive iguales.

---

## 18. Expansión AM: los 15 sistemas (guardado v16)
Todo su estado vive en `progress.expansion` (`ExpansionState`); un guardado ≤ v15 empieza vacío sin perder nada, y cada
campo se sanea al leer (nunca lanza). La Ascensión no lo borra: runas, Códice, decisión del Libro Segundo, perfiles,
alquimia y votos persisten (cada sistema decide qué reinicia). Los modificadores se suman en `ExpansionMods` (fracciones
aditivas) dentro de `computeExpMods` y **nunca saltan los topes** (Crítico 75 %/95 %, Defensa 60 %, Resistencia de jefe 50 %,
Suerte 15 %). `PurchaseRules` (ventaja limitada) no cambia: nada de la expansión se compra.

**Fase 1**
1. **Runas y Engarces** (`RuneSystem`): 5 tipos (Sangre +daño a Élites/Jefes, Escarcha +defensa, Sabiduría +XP, Fortuna
   +oro, Chispa +Energía) en 3 grados (Menor/Mayor/Ancestral: 3/6/10 % o 5/10/16 %). Caen de Élites (8 %) y Jefes (35 %).
   Épicos nuevos traen 1 ranura al 40 %, Legendarios al 70 %, Míticos/Celestiales siempre 2. Engarzar o extraer cuesta 40 +
   6 por nivel de poder de oro y nunca destruye nada; al vender, fusionar o perder el objeto, la runa vuelve al saco.
2. **Reacciones Elementales del Trío** (`SynergySystem`, enfriamiento 3 s por enemigo): Choque Térmico (Quemadura + Hielo:
   120 % del ATK del líder y rompe el 30 % del escudo), Punto Débil (Aturdimiento + proyectil del Montaraz: crítico garantizado
   y +35 % en ese impacto) y Sobrecarga (Sangrado + Rayo: salpica el 60 % del ATK al siguiente enemigo y da +6 de Energía).
3. **Reliquias de Expedición** (`ExpeditionRelics`): desde Nv.3, tras la oleada 2 se ofrecen 3 de 5 (Estandarte de Asalto
   +25 % daño a jefes, Paso Ligero +20 % vel. ataque, Bolsillo Roto +35 % oro y materias, Muro Vivo escudo del 20 % por tramo,
   Eco Arcano +30 % Energía). Duran la expedición; si no eliges en 12 s (o con «Auto-elegir»), se elige sola.

**Fase 2**
4. **Votos del Reino** (`VowSystem`): se juran para la próxima vida y se activan al Ascender. Hierro (enemigos x1,25 vida y
   daño, +40 % Fragmentos de Alma), Purista (lo comprado no cuenta en el equipo; +30 % Fragmentos y +15 % rareza) y Prisa
   (pausa entre oleadas de 1 s, cura del 20 % por oleada, +25 % Maestría y +25 % Fragmentos). Los votos cumplidos dejan
   insignia junto al rango del héroe.
5. **Fisura del Vacío semanal** (`WeeklyRiftSystem`): cada semana ISO, un jefe de bioma mutado (vida x1,8, daño x1,2 y 2
   afijos de Élite) en una región elegida por hash. Recompensa una vez por semana: 12 Emblemas, 1 runa Mayor o mejor y 1 Piedra
   de Reino; guarda el mejor tiempo. Protección anti-retroceso del reloj.
6. **Guarnición** (`armyMode`): el ejército solo combate contra Élites y Jefes y, a cambio, rinde más en la producción del
   Reino. El tope de producción del Reino pasa de 8 h a **12 h**.

**Fase 3**
7. **Auto-Herrería** (`AutoForgeSystem`, Herrería Nv.2): vende lo sobrante (apagado / al caer / con la bóveda al 80 %) y
   fusiona Comunes y Poco comunes 3→1; resumen cada 90 s.
8. **Alquimia del Bastión** (`AlchemySystem`, Torre Arcana o Taberna ≥ 1): Elixir de Furia (40 Trigo + 40 Madera: +20 %
   ataque, +10 % vel.), del Buscador (40 Trigo + 4 Piedra: +25 % oro, +20 % botín y materias) y del Sabio (40 Madera + 4 Piedra:
   +25 % XP y Energía). 15 min cada uno, reserva de 5 y «beber automáticamente».
9. **Perfiles de equipo** (`LoadoutSystem`): 3 perfiles con nombre (≤ 12 letras) que guardan equipo de los 3 héroes,
   elecciones del Grimorio, Definitiva, mascota y modo de ejército.

**Fase 4**
10. **Tareas del día** (`DeskSystem`, sección Pomodoro de Progreso): 3 tareas de texto libre; cada una marcada da oro, XP y
    1 Piedra (máx. 3 recompensas al día) y una frase de Fray Ondo. **Ciclo con descanso** 25/5 o 50/10: al vencer al Jefe
    Pomodoro el grupo descansa en el Bastión y vuelve solo al foco.
11. **Inspiración del Escriba** (`InspirationTracker`): tras 5 min de actividad continua (huecos < 60 s) el héroe recibe
    +15 % vel. de ataque y +10 % Energía (aro dorado); se apaga tras 2 min sin actividad. Solo cuenta pulsos genéricos:
    **nunca qué tecla se pulsó**.
12. **Atenuar y paisajes sonoros**: con «Atenuar al pasar el ratón» la franja baja a opacidad 0,3 (el click-through no cambia).
    `AmbientSoundscape` genera lluvia, viento, brasas, olas y brisa por bioma y clima con fundidos y se suspende en silencio.

**Fase 5**
13. **Charlas del trío** (`BanterSystem`, ajuste «Charlas», activado): cada 4–7 min un héroe dice una frase de catálogo durante
    4 s en una burbuja de pergamino sobre su cabeza, según bioma, clima, hora real o racha ≥ 7 días; un Mítico o Celestial
    recién equipado se comenta a los 3 s. El Renderer cachea el texto y su ancho (sin asignaciones por frame). **Pergamino del
    día** (`DayLog` + `renderDayScroll`, botón en Progreso): imagen 520x280 con tiempo enfocado, Pomodoros, bajas, oro y mejor
    botín de hoy, firmada por Fray Ondo; se copia o guarda como PNG con el mismo flujo que la Tarjeta RPG.
14. **Códice de Fray Ondo** (`CodexSystem`, subvista plegable en Progreso): 6 fichas guía (Escudos, Topes de Crítico/Defensa,
    Reacciones, Runas, Ventaja Limitada, Ascensión) y 12 Páginas Perdidas, 2 por región del Libro Primero. Caen de Élites (3 %)
    y Jefes (12 %) de su región, no se repiten, persisten al Ascender y revelan lore; las 2 de una región dan +5 % de XP
    permanente allí. La decisión del Libro Segundo también se toma aquí.
15. **Trono del Vacío** (región 7, bioma `void`, poder +12): cielo eclipsado con sol negro de corona dorada, trono y columnas
    fracturadas con trozos flotantes, polvo violeta y dorado, aurora y ciudad «Vigía del Eclipse» (obelisco), todo horneado
    con `toonPass`. Mecánica **Eco del Vacío** (§6.2), Élite «Hueca» (+15 % daño, +10 % crítico). Enemigos HD: Eco de Caballero
    (soldado), Tejedor del Vacío (lanzador), Coloso Eclipsado (tanque, gólem índigo) y el jefe **Soberano del Vacío** (vida x7,
    escudo de eclipse del 10 % cada 7 s; como todos los jefes, avisa su ataque). Botín +45 % rareza, XP x1,3, Celestial 2 % en
    el jefe. Libro Segundo en §11.

**Comprobaciones del cierre AM:** typecheck y build sin errores; guardado de ida y vuelta de `codex`, `dayLog` y `book2`;
simulación con un jugador que compra mejoras y talentos (4 semillas): Bosque Nv.3 en 37–50 min y Nv.4 en 66–102 min, igual
que antes de AM (Nv.3 ≈ 44 min, Nv.4 ≈ 75 min de media).
