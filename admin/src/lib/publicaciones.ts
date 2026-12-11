import { conSesion } from './api'
import { formatoFecha } from './usuarios'

export type Situacion = 'revision' | 'activa' | 'pausada' | 'vendida' | 'oculta' | 'rechazada'
export type Filtro = Situacion | 'todas'

export const SITUACIONES: Record<Situacion, string> = {
  revision: 'en revisión',
  activa: 'activa',
  pausada: 'pausada',
  vendida: 'vendida',
  oculta: 'oculta',
  rechazada: 'rechazada',
}

export type Publicacion = {
  id: string
  titulo: string
  precio: number
  ciudad: string
  foto: string | null
  situacion: Situacion
  reportes: number
  creadaEn: string
  vendedor: { id: string; nombre: string; ciudad: string | null }
}
export type Pagina<T> = { items: T[]; total: number; pagina: number; porPagina: number }
export type Movimiento = { id: number; accion: string; objetoId: string; titulo: string; creadaEn: string; usuario?: string | null }

export function listarPublicaciones(q: string, situacion: Filtro, pagina: number) {
  const consulta = new URLSearchParams({ q, situacion, pagina: String(pagina) })
  return conSesion<Pagina<Publicacion>>(`/publicaciones?${consulta}`)
}

const rutaOcultar = (id: string) => `/publicaciones/${encodeURIComponent(id)}/ocultar`

/** El motivo lo ve el vendedor en la app y le llega por correo. */
export const ocultar = (id: string, motivo: string) =>
  conSesion<void>(rutaOcultar(id), { method: 'POST', body: JSON.stringify({ motivo: motivo.trim() }) })
export const mostrar = (id: string) => conSesion<void>(rutaOcultar(id), { method: 'DELETE' })

export type Estado = 'Como nuevo' | 'Buen estado' | 'Usado' | 'Para reparar'
export const ESTADOS: Estado[] = ['Como nuevo', 'Buen estado', 'Usado', 'Para reparar']

export type Referencia = { slug: string; nombre: string }
export type Detalle = {
  id: string
  titulo: string
  descripcion: string
  estado: Estado
  precio: number
  situacion: Situacion
  categoria: Referencia
  subcategoria: Referencia | null
  fotos: { id: string; url: string }[]
  vendedor: { id: string; nombre: string; ciudad: string | null }
}
export type Edicion = Partial<Pick<Detalle, 'titulo' | 'descripcion' | 'estado' | 'precio'>> & {
  categoria?: string
  subcategoria?: string | null
  quitarFotos?: string[]
}

const rutaPublicacion = (id: string) => `/publicaciones/${encodeURIComponent(id)}`

export const detallePublicacion = (id: string) => conSesion<Detalle>(rutaPublicacion(id))

export const editarPublicacion = (id: string, cambios: Edicion) =>
  conSesion<Detalle>(rutaPublicacion(id), { method: 'PATCH', body: JSON.stringify(cambios) })

/** Borra la publicación con sus fotos y reportes. No se puede deshacer. */
export const eliminarPublicacion = (id: string) => conSesion<void>(rutaPublicacion(id), { method: 'DELETE' })

/** Solo lo que cambió respecto al original: así el servidor no toca lo demás. */
export function diferencias(original: Detalle, nuevo: Edicion): Edicion {
  const cambios: Edicion = {}
  for (const campo of ['titulo', 'descripcion', 'estado', 'precio'] as const) {
    const valor = nuevo[campo]
    if (valor !== undefined && valor !== original[campo]) Object.assign(cambios, { [campo]: valor })
  }
  const { categoria } = nuevo
  const sub = nuevo.subcategoria ?? null
  if (categoria !== undefined && (categoria !== original.categoria.slug || sub !== (original.subcategoria?.slug ?? null))) {
    cambios.categoria = categoria
    if (sub) cambios.subcategoria = sub
  }
  if (nuevo.quitarFotos?.length) cambios.quitarFotos = nuevo.quitarFotos
  return cambios
}

export type Registro = 'actividad' | 'auditoria'
export type Tema = 'todo' | 'cuentas' | 'publicaciones' | 'reportes' | 'categorias' | 'accesos'

export function listarMovimientos(registro: Registro, pagina: number, tema: Tema = 'todo') {
  const consulta = new URLSearchParams()
  if (tema !== 'todo') consulta.set('tema', tema)
  if (pagina > 1) consulta.set('pagina', String(pagina))
  const filtro = consulta.size ? `?${consulta}` : ''
  return conSesion<Pagina<Movimiento>>(`/${registro}${filtro}`)
}

export const totalPaginas = ({ total, porPagina }: Pagina<unknown>) => Math.max(1, Math.ceil(total / porPagina))

export const formatoPrecio = (n: number) => `$${n.toLocaleString('es-CO')}`

export const cuando = (iso: string) => formatoFecha(iso)
