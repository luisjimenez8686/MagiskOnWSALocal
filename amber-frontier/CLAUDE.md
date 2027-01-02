# Amber Frontier — Reglas del proyecto

Idle de escritorio para Windows (expediciones humanas + santuario de dinosaurios) que vive encima de
la barra de tareas. Proyecto hermano de `../taskbar-hero/`, del que hereda la arquitectura.
Nombre provisional: nunca usar la marca «Jurassic».

- **Regla inquebrantable: en todas las acciones, esforzarse al máximo** (calidad, detalle, escala y
  verificación completa; nunca entregar a medias ni conformarse con lo mínimo).
- **Todo a escala de una persona.** Primer plano: 62 px = 1,75 m (`PX_PER_METRE`); plano del público: 16 px.
  Vehículos e instrumentos de campo declaran su tamaño real en `FIELD_PROPS` (`config.ts`) y `npm run test:sim`
  comprueba la escala. Por una cabina, ventana o puerta tiene que caber quien la usa.
- **La historia solo avanza con la computadora en uso.** Sin teclado ni ratón durante unos minutos, o con la sesión
  bloqueada, el equipo se va a su campamento (`src/render/base/`, sin edificios, tampoco en el horizonte: se acampa) y todo queda en pausa.
  Con el juego cerrado no se gana nada. Solo los huevos siguen incubándose, a la mitad de ritmo.
- **El mundo sale de una semilla, en todos sus niveles.** Cada isla (`game/world/Island.ts`, nivel 0), la mina de su subsuelo
  (`game/world/Mine.ts`, −1 a −10) y los pilares de su cielo (`game/world/Sky.ts`, +1 a +5) se generan siempre igual para la misma
  semilla; en la partida solo se guarda lo que se ha hecho en ellos. `npm run test:sim` lo comprueba nivel por nivel, y que los
  mundos ya empezados no cambien. Lo añadido después (bóveda, lagos y raíces en `Depths.ts`; corrientes, observatorio y
  tirolinas en `Heights.ts`) usa su propio generador derivado de la semilla, nunca el del terreno.
- **No modificar nada dentro de `../taskbar-hero/`.**
- Antes de tocar el juego, leer el Documento Maestro en Google Drive (§2: reglas técnicas obligatorias).
- `src/game/` lógica pura (sin DOM ni Electron). `src/render/` solo lee y no asigna por frame.
- 30 FPS, `MAX_DT = 0.1`, tick de 1 Hz oculto, partículas 60 + 15, textos flotantes 24,
  sacudida solo con `ctx.translate()`.
- Ventana = franja (96, 140, 175 o 210 px; de serie, 175) + 280 × escala de la interfaz. La escena lógica mide siempre 140 px de alto; el lienzo guarda 1 o 2 píxeles enteros por cada uno (`src/render/screen.ts`: usar `viewWidth(ctx)` y `toScreen(ctx)`, nunca `ctx.canvas.width` ni `setTransform` a mano), panel máx. 360x270 con scroll, `data-interactive` en toda UI.
- Modo Esquina (`cornerLeft`/`cornerRight` en `shared/ipc.ts`, `overlayBounds`): ventana de 376 a 720 px de ancho. Todo lo que se añada al HUD, a las barras o a la escena tiene que caber también a 376 px (`html.snug`, `SMALL_SCENE` en `config.ts`); la franja completa no cambia.
- Movimiento que no marea: el suelo avanza en píxeles enteros (`ExpeditionSystem.travel`). Lo que está clavado al suelo se coloca contando `spare`; para medir velocidades se usa `flow`, nunca la diferencia de `distance`. Las velocidades del suelo son múltiplos de 15 px/s y arrancan y frenan con suavidad.
- Cámara quieta (`STILL_CAMERA`, `GameWorld.stillCamera`): entre dos cortes el paisaje no se mueve ni un píxel, siempre se ve a alguien del equipo y cada corte suma 1 a `jumps`, que `SceneFade` funde. Los rótulos del suelo pasan por `inRow`/`besideKeys` de `render/groundRow.ts` (`lookFrom` les dice cuánto está corrida la vista).
- Clics: quien decide si la ventana recibe el ratón es `ClickThroughController`. Cualquier control nuevo lleva `data-interactive`. `CursorWatch` mira solo la posición de la flecha sobre la propia ventana: ni se guarda ni sale de ella.
- `uiohook-napi`: solo pulsos genéricos; jamás qué tecla.
- «Tomar el mando» (`game/Command.ts`, `ui/commandBar.ts`) es opcional: automático de serie, mismos premios de las dos maneras, y las
  teclas solo llegan tras pulsar su botón (foco de la ventana, eventos del DOM); se suelta con Esc, al cambiar de programa o tras 20 s.
  Los rótulos a ras de suelo se apartan de su barra con `render/groundRow.ts`. En Windows real: `scripts/windows-command.mjs`.
- Hojas de dinosaurio: siempre a través de `SheetCache` (`src/render/sprites/`), que pone tope a la memoria.
- Lo que se añada con especies propias (Jefes, manadas, voladores) pasa por `src/game/demo.ts`: la demo solo enseña sus 8 especies.
- Arte procedural con `Painter` (`src/render/art/`) a resolución nativa, horneado una vez; sin emojis en la UI.
- Textos con `t('clave')` en 5 idiomas (es, en, pt, fr, de); `npm run check:i18n` sin problemas.
- Tras cada cambio: `npm run typecheck` y `npm run build`; actualizar el Documento Maestro, que vive
  **solo en Google Drive** («Amber Frontier — Documento Maestro», id
  `1FX0uZecMt_ztKPy2ZdoGXfDoD-fbca9QVHgVh8Gl35s`): editar ese mismo documento, nunca crear otro ni
  mantener una copia en el repositorio.

## Comandos
- `npm run dev` — Vite + Electron con recarga
- `npm run typecheck` / `npm run build`
- `npm run verify:release` — lo de antes de publicar, en un solo paso: tipos, textos, simulación de 24 h, versión completa y demo, que no se cuelen herramientas de prueba, reglas del proyecto y `taskbar-hero/` intacto
- `AF_DEBUG=1 npx vite build` — la única compilación en la que existe `?debug` (`src/platform/build.ts`); la que se publica no lo lleva
- `?trailer` (solo en `npm run dev`) — Modo Captura; con T se ve la lista de escenas y teclas
- `npm run dist:win` — instalador NSIS + portable (en Windows)
