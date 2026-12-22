import { globalShortcut } from 'electron'
import { MEETING_ACCELERATORS, type MeetingKeyId } from '../shared/ipc'

/**
 * (L3·37) Atajo global del Modo Reunión. Se elige de una lista cerrada (Ajustes): nunca se captura
 * ninguna tecla. Al cambiarlo se libera el anterior.
 */
let current: MeetingKeyId = 'none'
let registered: string | null = null

/** Registra el atajo elegido. Devuelve false si otra aplicación ya lo usa y null si no hubo cambios. */
export function setMeetingKey(id: MeetingKeyId, onPress: () => void): boolean | null {
  if (id === current) return null
  current = id
  if (registered !== null) globalShortcut.unregister(registered)
  registered = null
  const accelerator = MEETING_ACCELERATORS[id]
  if (accelerator === null) return true
  try {
    if (!globalShortcut.register(accelerator, onPress)) return false
    registered = accelerator
    return true
  } catch {
    return false
  }
}
