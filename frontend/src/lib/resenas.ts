/**
 * Reseñas entre quien compra y quien vende. Son anónimas: quien recibe solo ve su promedio y nadie
 * recibe del servidor el nombre de quien escribió.
 */
import { apiConSesion } from './sesionApi'

export type Reputacion = { promedio: number | null; total: number }
export type ResenaAnonima = { id: string; estrellas: number; texto: string | null; mes: string }
/** La calificación de la última venta de un chat, vista por quien pregunta. */
export type ResenaDelChat = { estado: 'pendiente' | 'enviada'; venceEn: string }

export const MAX_RESENA = 300

export const calificar = (chatId: string, estrellas: number, texto: string) =>
  apiConSesion<void>(`/api/v1/conversaciones/${encodeURIComponent(chatId)}/resenas`, {
    method: 'POST',
    body: JSON.stringify({ estrellas, texto: texto.trim() || null }),
  })

export const miReputacion = () => apiConSesion<Reputacion>('/api/v1/cuenta/reputacion')

export const resenasDe = (usuarioId: string) =>
  apiConSesion<ResenaAnonima[]>(`/api/v1/vendedores/${encodeURIComponent(usuarioId)}/resenas`)

const NUMERO = new Intl.NumberFormat('es-CO', { maximumFractionDigits: 1 })

/** «4,5», «0». */
export const formatoEstrellas = (estrellas: number) => NUMERO.format(estrellas)

export const textoEstrellas = (estrellas: number) => `${formatoEstrellas(estrellas)} de 5 estrellas`

const MES = new Intl.DateTimeFormat('es-CO', { month: 'long', year: 'numeric', timeZone: 'UTC' })

/** «2026-12» → «diciembre de 2026». */
export const mesDe = (mes: string) => MES.format(new Date(`${mes}-01T00:00:00Z`))
