// «Mis operaciones» (compras y ventas) aún no tiene backend: las listas salen vacías hasta que exista.
// El perfil, las publicaciones y la actividad ya son reales (src/lib/publicaciones.ts).
export type TonoEstado = 'ok' | 'info' | 'alerta'

export type Operacion = {
  id: string
  /** id de la publicación */
  publicacion: string
  titulo: string
  precio: number
  estado: string
  tono: TonoEstado
  /** Línea de apoyo bajo el estado (ej. «Entregar el sábado») */
  detalle?: string
  /** Texto del botón de acción, si aplica */
  accion?: string
  fecha?: string
}

export const VENTAS: Operacion[] = []

export const COMPRAS: Operacion[] = []
