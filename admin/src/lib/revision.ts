import { conSesion } from './api'
import type { Pagina } from './publicaciones'

/** Una publicación que espera aprobación: nadie la ve todavía. */
export type Pendiente = {
  id: string
  titulo: string
  descripcion: string
  estado: string
  precio: number
  ciudad: string
  categoria: string
  ficha: [string, string][]
  fotos: string[]
  /** La imagen de las tarjetas; sin ella se usa la primera foto. */
  recorte: string | null
  vendedor: { id: string; nombre: string; ciudad: string | null }
  enviadaEn: string
  /** Ya se había aprobado antes y el vendedor cambió el contenido. */
  esEdicion: boolean
  /** Se devuelve al decidir: si el vendedor la cambió entretanto, el servidor pide mirarla otra vez. */
  version: string
}

export const listarPendientes = (pagina: number) => conSesion<Pagina<Pendiente>>(`/revision?pagina=${pagina}`)

/** La publicación completa para mirarla, esté en revisión o no. */
export const verPublicacion = (id: string) => conSesion<Pendiente>(`/publicaciones/${encodeURIComponent(id)}/vista`)

const decidir = (id: string, accion: 'aprobacion' | 'rechazo', cuerpo: object) =>
  conSesion<void>(`/publicaciones/${encodeURIComponent(id)}/${accion}`, { method: 'POST', body: JSON.stringify(cuerpo) })

export const aprobar = ({ id, version }: Pick<Pendiente, 'id' | 'version'>) => decidir(id, 'aprobacion', { version })

/** Definitivo. El motivo le llega al vendedor por correo y notificación. */
export const rechazar = ({ id, version }: Pick<Pendiente, 'id' | 'version'>, motivo: string) =>
  decidir(id, 'rechazo', { version, motivo: motivo.trim() })
