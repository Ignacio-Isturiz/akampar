import { conSesion } from './api'

export type Estado = 'todos' | 'activos' | 'suspendidos'
export type Rol = 'usuario' | 'admin'
export type FiltroRol = Rol | 'todos'

export const ROLES: Record<Rol, string> = { usuario: 'Usuario', admin: 'Administrador' }

export type Usuario = {
  id: string
  nombre: string
  correo: string
  telefono: string | null
  proveedor: 'correo' | 'google' | 'apple'
  rol: Rol
  creadoEn: string
  aceptoTerminosEn: string
  suspendidoEn: string | null
  motivoSuspension: string | null
  /** URL pública de su foto de perfil, si tiene. */
  foto?: string | null
}

export type Pagina = { items: Usuario[]; total: number; pagina: number; porPagina: number }

export function listarUsuarios(q: string, estado: Estado, pagina: number, rol: FiltroRol = 'todos'): Promise<Pagina> {
  const consulta = new URLSearchParams({ q, estado, pagina: String(pagina) })
  if (rol !== 'todos') consulta.set('rol', rol)
  return conSesion<Pagina>(`/usuarios?${consulta}`)
}

const rutaSuspension = (id: string) => `/usuarios/${encodeURIComponent(id)}/suspension`

export const suspender = (id: string, motivo: string) =>
  conSesion<Usuario>(rutaSuspension(id), { method: 'POST', body: JSON.stringify({ motivo }) })

export const reactivar = (id: string) => conSesion<Usuario>(rutaSuspension(id), { method: 'DELETE' })

/** Nombra o quita administradores. Nadie puede cambiar su propio rol. */
export const cambiarRol = (id: string, rol: Rol) =>
  conSesion<Usuario>(`/usuarios/${encodeURIComponent(id)}/rol`, { method: 'PUT', body: JSON.stringify({ rol }) })

/** Cuenta nueva de soporte (hoy con rol administrador); su dueño crea la contraseña. */
export const crearSoporte = (nombre: string, correo: string) =>
  conSesion<Usuario>('/usuarios/equipo', { method: 'POST', body: JSON.stringify({ nombre, correo }) })

/** Retira una foto de perfil inapropiada (queda en la auditoría). La persona puede subir otra. */
export const quitarFoto = (id: string) => conSesion<Usuario>(`/usuarios/${encodeURIComponent(id)}/foto`, { method: 'DELETE' })

/** Borra la cuenta y sus datos. No se puede deshacer. */
export const eliminarUsuario = (id: string) => conSesion<void>(`/usuarios/${encodeURIComponent(id)}`, { method: 'DELETE' })

export type Origen = { canal: 'instagram' | 'tiktok' | 'amigo' | 'google' | 'otro'; total: number }

export const CANALES: Record<Origen['canal'], string> = {
  instagram: 'Instagram',
  tiktok: 'TikTok',
  amigo: 'Un amigo',
  google: 'Google',
  otro: 'Otro',
}

/** Respuestas anónimas a «¿Dónde escuchaste de Akampar?», de la más a la menos frecuente. */
export const contarOrigenes = () => conSesion<Origen[]>('/origenes')

/** Una línea legible: «Un amigo 12 (60 %) · TikTok 8 (40 %)». */
export function resumenOrigenes(conteo: Origen[]): string {
  const todos = conteo.reduce((suma, o) => suma + o.total, 0)
  return conteo.map((o) => `${CANALES[o.canal]} ${o.total} (${Math.round((o.total * 100) / todos)} %)`).join(' · ')
}

export const totalPaginas = ({ total, porPagina }: Pagina) => Math.max(1, Math.ceil(total / porPagina))

const FECHA = new Intl.DateTimeFormat('es-CO', { day: 'numeric', month: 'short', year: 'numeric' })

export const formatoFecha = (iso: string) => FECHA.format(new Date(iso))
