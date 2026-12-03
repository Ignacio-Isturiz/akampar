import { conSesion } from './api'

export type Estado = 'todos' | 'activos' | 'suspendidos'

export type Usuario = {
  id: string
  nombre: string
  correo: string
  telefono: string | null
  proveedor: 'correo' | 'google' | 'apple'
  esAdmin: boolean
  creadoEn: string
  aceptoTerminosEn: string
  suspendidoEn: string | null
  motivoSuspension: string | null
}

export type Pagina = { items: Usuario[]; total: number; pagina: number; porPagina: number }

export function listarUsuarios(q: string, estado: Estado, pagina: number): Promise<Pagina> {
  const consulta = new URLSearchParams({ q, estado, pagina: String(pagina) })
  return conSesion<Pagina>(`/usuarios?${consulta}`)
}

const rutaSuspension = (id: string) => `/usuarios/${encodeURIComponent(id)}/suspension`

export const suspender = (id: string, motivo: string) =>
  conSesion<Usuario>(rutaSuspension(id), { method: 'POST', body: JSON.stringify({ motivo }) })

export const reactivar = (id: string) => conSesion<Usuario>(rutaSuspension(id), { method: 'DELETE' })

/** Borra la cuenta y sus datos. No se puede deshacer. */
export const eliminarUsuario = (id: string) => conSesion<void>(`/usuarios/${encodeURIComponent(id)}`, { method: 'DELETE' })

export const totalPaginas = ({ total, porPagina }: Pagina) => Math.max(1, Math.ceil(total / porPagina))

const FECHA = new Intl.DateTimeFormat('es-CO', { day: 'numeric', month: 'short', year: 'numeric' })

export const formatoFecha = (iso: string) => FECHA.format(new Date(iso))
