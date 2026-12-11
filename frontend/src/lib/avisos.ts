/** Notificaciones de la persona: leerlas, marcarlas, borrarlas y enterarse de que llegó una nueva. */
import { apiConSesion } from './sesionApi'

export type TipoAviso = 'aprobada' | 'rechazada' | 'moderacion' | 'reporte' | 'cuenta' | 'oferta'

export type Aviso = {
  id: string
  tipo: TipoAviso
  titulo: string
  texto: string
  /** Ruta de la app a la que lleva; vacía si no lleva a ninguna. */
  destino: string
  creadaEn: string
  leida: boolean
}
export type PaginaAvisos = { items: Aviso[]; total: number; sinLeer: number }

const RUTA = '/api/v1/cuenta/notificaciones'

export const listarAvisos = () => apiConSesion<PaginaAvisos>(`${RUTA}?porPagina=50`)

export const contarSinLeer = () => apiConSesion<{ sinLeer: number }>(`${RUTA}/sin-leer`).then((r) => r.sinLeer)

const oyentes = new Set<() => void>()

/** Cambió cuántas hay sin leer (para el punto de la campana). Devuelve cómo dejar de escuchar. */
export function alCambiarAvisos(oyente: () => void): () => void {
  oyentes.add(oyente)
  return () => {
    oyentes.delete(oyente)
  }
}

/** Sin `ids` marca todas. */
export async function marcarLeidas(ids?: string[]): Promise<void> {
  await apiConSesion<void>(`${RUTA}/leidas`, { method: 'POST', body: JSON.stringify({ ids }) })
  oyentes.forEach((oyente) => oyente())
}

export async function eliminarAviso(id: string): Promise<void> {
  await apiConSesion<void>(`${RUTA}/${encodeURIComponent(id)}`, { method: 'DELETE' })
  oyentes.forEach((oyente) => oyente())
}

type DelServiceWorker = { tipo?: string; ruta?: string } | null

function escucharServiceWorker(oyente: (mensaje: DelServiceWorker) => void): () => void {
  const sw = navigator.serviceWorker
  if (!sw) return () => {}
  const escuchar = (e: MessageEvent) => oyente(e.data as DelServiceWorker)
  sw.addEventListener('message', escuchar)
  return () => sw.removeEventListener('message', escuchar)
}

/** El service worker avisa a las pantallas abiertas cuando llega un push. */
export const alLlegarAviso = (oyente: () => void) =>
  escucharServiceWorker((m) => {
    if (m?.tipo === 'aviso') oyente()
  })

/** Al tocar una notificación con la app abierta, ella misma navega. Solo rutas propias. */
export const alTocarAviso = (abrir: (ruta: string) => void) =>
  escucharServiceWorker((m) => {
    if (m?.tipo === 'abrir' && m.ruta?.startsWith('/') && !m.ruta.startsWith('//')) abrir(m.ruta)
  })

export type Grupo = 'Hoy' | 'Esta semana' | 'Antes'
export const GRUPOS: Grupo[] = ['Hoy', 'Esta semana', 'Antes']

const DIA = 86_400_000
const HORA = new Intl.DateTimeFormat('es-CO', { hour: 'numeric', minute: '2-digit' })
const SEMANA = new Intl.DateTimeFormat('es-CO', { weekday: 'short' })
const FECHA = new Intl.DateTimeFormat('es-CO', { day: 'numeric', month: 'short' })

export function grupoDe(iso: string, ahora = new Date()): Grupo {
  const fecha = new Date(iso)
  if (fecha.toDateString() === ahora.toDateString()) return 'Hoy'
  return ahora.getTime() - fecha.getTime() < 7 * DIA ? 'Esta semana' : 'Antes'
}

/** Hora si es de hoy, día si es de esta semana y fecha si es anterior. */
export function cuandoFue(iso: string, ahora = new Date()): string {
  const formato = { Hoy: HORA, 'Esta semana': SEMANA, Antes: FECHA }[grupoDe(iso, ahora)]
  return formato.format(new Date(iso))
}
