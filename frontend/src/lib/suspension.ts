import { ApiError } from './api'
import { CORREO_SOPORTE } from './legal'

/** Lo que el servidor cuenta de una cuenta suspendida: por qué y a dónde escribir. */
export type Suspension = { motivo: string | null; soporte: string }

const oyentes = new Set<(s: Suspension) => void>()

/** Si el error es «cuenta suspendida» (423), sus datos; si no, null. */
export function suspensionDe(error: unknown): Suspension | null {
  if (!(error instanceof ApiError) || error.status !== 423) return null
  const cuerpo = (typeof error.body === 'object' && error.body !== null ? error.body : {}) as Record<string, unknown>
  return {
    motivo: typeof cuerpo.motivo === 'string' && cuerpo.motivo.trim() ? cuerpo.motivo : null,
    soporte: typeof cuerpo.soporte === 'string' && cuerpo.soporte ? cuerpo.soporte : CORREO_SOPORTE,
  }
}

/** Muestra el aviso (lo pinta `AvisoSuspension`) si el error es una suspensión. Dice si lo era. */
export function avisarSiSuspendida(error: unknown): boolean {
  const datos = suspensionDe(error)
  if (datos) oyentes.forEach((oyente) => oyente(datos))
  return datos !== null
}

export function escucharSuspension(oyente: (s: Suspension) => void): () => void {
  oyentes.add(oyente)
  return () => {
    oyentes.delete(oyente)
  }
}
