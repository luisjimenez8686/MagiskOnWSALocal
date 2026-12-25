/**
 * (L4·99) Herramientas de prueba (`?debug`, hitboxes, Pomodoro de 10 s): en desarrollo o con `AF_DEBUG=1`.
 * En una compilación normal vale `false` y Vite elimina lo que depende de ella, así que ninguna llega a quien juega.
 */
declare const __AF_DEBUG__: boolean | undefined
export const DEBUG_BUILD: boolean = import.meta.env.DEV || (typeof __AF_DEBUG__ !== 'undefined' && __AF_DEBUG__ === true)
