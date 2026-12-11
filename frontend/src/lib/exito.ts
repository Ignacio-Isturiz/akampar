/**
 * Modal de «cargando → listo». Vive fuera de las pantallas: se puede navegar mientras se ve, y al
 * desaparecer la persona ya está donde debe.
 */
export type Exito = { fase: 'cargando' | 'listo'; titulo: string; texto?: string }

let actual: Exito | null = null
const oyentes = new Set<() => void>()

function publicar(nuevo: Exito | null) {
  actual = nuevo
  oyentes.forEach((oyente) => oyente())
}

export const exitoActual = () => actual

export function alCambiarExito(oyente: () => void): () => void {
  oyentes.add(oyente)
  return () => {
    oyentes.delete(oyente)
  }
}

/** Algo que tarda: gira hasta que se llame a `mostrarExito` o `cerrarExito`. */
export const mostrarEspera = (titulo: string, texto?: string) => publicar({ fase: 'cargando', titulo, texto })

/** Salió bien: hace el chulo y se va solo. */
export const mostrarExito = (titulo: string, texto?: string) => publicar({ fase: 'listo', titulo, texto })

export const cerrarExito = () => publicar(null)

export const GIRO_MS = 600
/** Con solo un título basta un momento; con una explicación hay que dar tiempo a leerla. */
export const VISIBLE_MS = { corto: 1300, conTexto: 3200 }
