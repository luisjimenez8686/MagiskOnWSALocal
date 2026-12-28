import { globalShortcut } from 'electron'
import { DUCK_ACCELERATORS, MEETING_ACCELERATORS, POMO_ACCELERATORS, SHOT_ACCELERATORS, type DuckKeyId, type MeetingKeyId, type PomoKeyId, type ShotKeyId } from '../shared/ipc'

/**
 * (L3·37, L5·9, L5·77) Atajos globales que se eligen de una lista cerrada (Ajustes): nunca se captura ninguna tecla. Al cambiar uno se
 * libera el anterior.
 *
 * La función que devuelve registra el atajo elegido: `false` si otra aplicación ya lo usa y `null` si no hubo cambios.
 */
function keySlot<Id extends string>(table: Readonly<Record<Id, string | null>>): (id: Id, onPress: () => void) => boolean | null {
  let current: Id | null = null
  let registered: string | null = null
  return (id, onPress) => {
    if (id === current) return null
    // Sin atajo desde el principio no hay nada que contar.
    const quiet = current === null && table[id] === null
    current = id
    if (quiet) return null
    if (registered !== null) globalShortcut.unregister(registered)
    registered = null
    const accelerator = table[id]
    if (accelerator === null) return true
    try {
      if (!globalShortcut.register(accelerator, onPress)) return false
      registered = accelerator
      return true
    } catch {
      return false
    }
  }
}

/** Modo Reunión. */
export const setMeetingKey = keySlot<MeetingKeyId>(MEETING_ACCELERATORS)
/** (L5·9) «Atenuar al 20 %». */
export const setDuckKey = keySlot<DuckKeyId>(DUCK_ACCELERATORS)
/** (L5·77) Iniciar, pausar y seguir el Pomodoro. */
export const setPomoKey = keySlot<PomoKeyId>(POMO_ACCELERATORS)
/** (L5·77) Guardar una postal del Santuario. */
export const setShotKey = keySlot<ShotKeyId>(SHOT_ACCELERATORS)
