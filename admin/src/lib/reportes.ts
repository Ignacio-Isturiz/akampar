import { conSesion } from './api'
import type { Pagina, Situacion } from './publicaciones'

export type EstadoReporte = 'pendientes' | 'resueltos' | 'todos'
export type Accion = 'descartar' | 'ocultar' | 'suspender'

export type Reporte = {
  id: string
  /** Se reportó una publicación (`publicacion` viene llena), una persona o el comentario de una reseña. */
  tipo: 'publicacion' | 'usuario' | 'resena'
  motivo:
    | 'fraude'
    | 'prohibido'
    | 'falsificado'
    | 'enganoso'
    | 'ubicacion'
    | 'ofensivo'
    | 'spam'
    | 'otro'
    | 'acoso'
    | 'estafa'
    | 'suplantacion'
    | 'lugar_inseguro'
  /** Lo que escribió quien reportó (opcional). */
  detalle: string | null
  creadoEn: string
  resueltoEn: string | null
  resolucion: 'descartado' | 'oculta' | 'suspendido' | null
  publicacion: { id: string; titulo: string; situacion: Situacion } | null
  reportante: { id: string; nombre: string } | null
  /** El dueño de la publicación, la persona reportada o quien escribió la reseña. */
  vendedor: { id: string; nombre: string }
  resena?: { estrellas: number; texto: string | null; calificado: string; oculta: boolean } | null
  /** El reporte salió de un chat y el equipo puede leerlo para decidir. */
  conConversacion?: boolean
}

/** Un mensaje del chat reportado; sin `autor` es un aviso del sistema. */
export type MensajeReportado = { autor: string | null; texto: string; creadoEn: string }

export const MOTIVOS: Record<Reporte['motivo'], string> = {
  fraude: 'Posible fraude',
  prohibido: 'Artículo prohibido',
  falsificado: 'Falsificado o réplica',
  enganoso: 'Engañosa',
  ubicacion: 'Ubicación que no corresponde',
  ofensivo: 'Contenido ofensivo',
  spam: 'Spam o repetida',
  otro: 'Otro motivo',
  acoso: 'Acoso o amenazas',
  estafa: 'Intento de estafa',
  suplantacion: 'Suplanta a otra persona',
  lugar_inseguro: 'Pidió ir a un lugar inseguro',
}

/** Qué se reportó, en una línea: el título de la publicación, el nombre de la persona o la reseña. */
export const objetoDe = (r: Reporte) =>
  r.publicacion?.titulo ?? (r.tipo === 'resena' ? `Reseña de ${r.vendedor.nombre}` : `Usuario: ${r.vendedor.nombre}`)

/** Lo que se puede hacer con un reporte: a una persona no se le oculta nada, se le suspende. */
export const ACCIONES: Record<Reporte['tipo'], [Accion, string, string][]> = {
  publicacion: [
    ['descartar', 'Descartar', 'El reporte no procede. La publicación sigue igual.'],
    ['ocultar', 'Ocultar publicación', 'Nadie la ve; se resuelven todos sus reportes pendientes.'],
    ['suspender', 'Ocultar y suspender al vendedor', 'Además, se cierra su cuenta y sus sesiones.'],
  ],
  usuario: [
    ['descartar', 'Descartar', 'El reporte no procede. La cuenta sigue igual.'],
    ['suspender', 'Suspender la cuenta', 'Se cierran sus sesiones y sus publicaciones dejan de verse.'],
  ],
  resena: [
    ['descartar', 'Descartar', 'El reporte no procede. El comentario sigue visible.'],
    ['ocultar', 'Ocultar comentario', 'Nadie lo lee; las estrellas siguen contando.'],
    ['suspender', 'Ocultar y suspender a quien la escribió', 'Además, se cierra su cuenta y sus sesiones.'],
  ],
}

export const RESOLUCIONES: Record<NonNullable<Reporte['resolucion']>, string> = {
  descartado: 'Descartado',
  oculta: 'Ocultado',
  suspendido: 'Vendedor suspendido',
}

export function listarReportes(estado: EstadoReporte, pagina: number) {
  const consulta = new URLSearchParams({ estado, pagina: String(pagina) })
  return conSesion<Pagina<Reporte>>(`/reportes?${consulta}`)
}

/** Es contenido privado: el servidor anota en la auditoría cada vez que se lee. */
export const verConversacion = (id: string) =>
  conSesion<MensajeReportado[]>(`/reportes/${encodeURIComponent(id)}/conversacion`)

/**
 * Ocultar y suspender piden un motivo (lo ve la persona afectada en la app y le llega por correo) y
 * resuelven también los demás reportes pendientes de la misma publicación o persona.
 */
export const resolverReporte = (id: string, accion: Accion, motivo?: string) =>
  conSesion<void>(`/reportes/${encodeURIComponent(id)}/resolucion`, {
    method: 'POST',
    body: JSON.stringify(accion !== 'descartar' && motivo?.trim() ? { accion, motivo: motivo.trim() } : { accion }),
  })
