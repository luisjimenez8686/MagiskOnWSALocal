# Taskbar Hero — Reglas del proyecto

RPG idle de escritorio para Windows que vive pegado justo encima de la barra de tareas.
Stack: Electron + Vite + TypeScript + Canvas 2D (pixel-art, `imageSmoothingEnabled = false`).

## Reglas estrictas

### 1. Separación de responsabilidades
- `src/game/` contiene **solo lógica del juego**: estado, entidades, reglas, física, hit-testing.
  - Prohibido importar `electron`, tocar el DOM, `window`, `document` o `CanvasRenderingContext2D` desde aquí.
  - Debe poder ejecutarse (y testearse) en Node puro.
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

### 3. Click-through dinámico obligatorio
- Las áreas transparentes de la ventana **NUNCA** deben bloquear los clics hacia Windows.
- Estado por defecto: `setIgnoreMouseEvents(true, { forward: true })`.
- Solo cuando el cursor está sobre algo interactivo (entidad del Canvas con hit-test o elemento HTML con
  `data-interactive`) el renderer pide desactivar el ignore vía IPC; al salir lo vuelve a activar.
- Todo elemento nuevo clicable debe registrarse en el sistema de hit-testing (`src/input/`). Si no, no recibe clics.
- Solo se envía IPC cuando el estado cambia (nunca en cada mousemove).

### 4. TypeScript estricto, modular y escalable
- `strict: true` + `noUncheckedIndexedAccess` + `noImplicitOverride`. Prohibido `any` (usar `unknown` y estrechar).
- Un módulo = una responsabilidad. Archivos pequeños; preferir composición a herencia.
- Constantes de gameplay en `src/game/config.ts`, nunca números mágicos repartidos.
- `npm run typecheck` y `npm run build` deben pasar antes de cada commit.

## Estructura
```
electron/        Proceso principal (main.ts, window.ts, tray.ts, preload.ts)
shared/          Contratos IPC compartidos
src/game/        Lógica pura del juego (sin DOM / sin Electron)
src/engine/      Game loop limitado a 30 FPS
src/render/      Dibujo en Canvas 2D
src/input/       Puntero, hit-testing y click-through
src/main.ts      Bootstrap del renderer (conecta game + render + input + loop)
```

## Comandos
- `npm install` — dependencias
- `npm run dev` — Vite + Electron con recarga
- `npm run typecheck` — verificación de tipos (renderer y proceso principal)
- `npm run build` — build de producción en `dist/` y `dist-electron/`
