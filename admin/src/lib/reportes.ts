import { conSesion } from './api'
import type { Pagina, Situacion } from './publicaciones'

export type EstadoReporte = 'pendientes' | 'resueltos' | 'todos'
export type Accion = 'descartar' | 'ocultar' | 'suspender'

export type Reporte = {
  id: string
  motivo: 'fraude' | 'prohibido' | 'falsificado' | 'enganoso' | 'ofensivo' | 'spam' | 'otro'
  detalle: string | null
  creadoEn: string
  resueltoEn: string | null
  resolucion: 'descartado' | 'oculta' | 'suspendido' | null
  publicacion: { id: string; titulo: string; situacion: Situacion }
  reportante: { id: string; nombre: string } | null
  vendedor: { id: string; nombre: string }
}

export const MOTIVOS: Record<Reporte['motivo'], string> = {
  fraude: 'Posible fraude',
  prohibido: 'Artículo prohibido',
  falsificado: 'Falsificado o réplica',
  enganoso: 'Engañosa',
  ofensivo: 'Contenido ofensivo',
  spam: 'Spam o repetida',
  otro: 'Otro motivo',
}

export const RESOLUCIONES: Record<NonNullable<Reporte['resolucion']>, string> = {
  descartado: 'Descartado',
  oculta: 'Publicación oculta',
  suspendido: 'Vendedor suspendido',
}

export function listarReportes(estado: EstadoReporte, pagina: number) {
  const consulta = new URLSearchParams({ estado, pagina: String(pagina) })
  return conSesion<Pagina<Reporte>>(`/reportes?${consulta}`)
}

/** Ocultar y suspender resuelven también los demás reportes pendientes de la misma publicación. */
export const resolverReporte = (id: string, accion: Accion, motivo?: string) =>
  conSesion<void>(`/reportes/${encodeURIComponent(id)}/resolucion`, {
    method: 'POST',
    body: JSON.stringify(motivo ? { accion, motivo } : { accion }),
  })
