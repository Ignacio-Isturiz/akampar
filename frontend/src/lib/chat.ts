/** Chat entre comprador y vendedor: mensajes, ofertas, acuerdo de entrega, bloqueo y reporte. */
import { formatoPrecio } from '../data/mock'
import type { MotivoReporteUsuario } from './publicaciones'
import type { ResenaDelChat } from './resenas'
import { apiConSesion } from './sesionApi'

export type EstadoOferta =
  | 'pendiente'
  | 'aceptada'
  | 'completada'
  | 'rechazada'
  | 'contraofertada'
  | 'retirada'
  | 'cancelada'
  | 'anulada'
  | 'vencida'

export type Oferta = {
  id: string
  monto: number
  precioPublicado: number
  mia: boolean
  estado: EstadoOferta
  venceEn: string
}

export type MensajeChat = {
  id: number
  tipo: 'texto' | 'oferta' | 'sistema'
  mio: boolean
  texto: string
  creadoEn: string
  oferta: Oferta | null
}

export type Persona = { id: string; nombre: string; foto: string | null }
export type Rol = 'comprador' | 'vendedor'

export type ResumenChat = {
  id: string
  publicacionId: string | null
  soy: Rol
  con: Persona
  titulo: string
  ultimo: string
  actualizadaEn: string
  sinLeer: boolean
}

export type SituacionProducto = 'disponible' | 'reservado' | 'vendido' | 'no_disponible'

export type ProductoChat = {
  /** Vacío si la publicación se eliminó o ya no se muestra. */
  id: string | null
  titulo: string
  precio: number | null
  foto: string | null
  situacion: SituacionProducto
  aceptaOfertas: boolean
}

export type Conversacion = {
  id: string
  soy: Rol
  con: Persona
  producto: ProductoChat
  mensajes: MensajeChat[]
  acuerdo: Oferta | null
  bloqueada: boolean
  puedeEscribir: boolean
  puedeOfertar: boolean
  /** Vacío si no hay una venta confirmada o ya pasó el plazo para calificarla. */
  resena?: ResenaDelChat | null
}

export type AccionOferta = 'aceptar' | 'rechazar' | 'retirar' | 'cancelar'

export const MAX_MENSAJE = 500

const RUTA = '/api/v1/conversaciones'
const ruta = (id: string, resto = '') => `${RUTA}/${encodeURIComponent(id)}${resto}`

const oyentes = new Set<() => void>()

/** Algo cambió en mis chats (para el punto de «Mensajes»). Devuelve cómo dejar de escuchar. */
export function alCambiarChats(oyente: () => void): () => void {
  oyentes.add(oyente)
  return () => {
    oyentes.delete(oyente)
  }
}

const avisar = () => oyentes.forEach((oyente) => oyente())

async function enviar<T = void>(path: string, cuerpo?: unknown, method = 'POST'): Promise<T> {
  const body = cuerpo === undefined ? undefined : JSON.stringify(cuerpo)
  const respuesta = await apiConSesion<T>(path, { method, body })
  avisar()
  return respuesta
}

export const listarChats = () => apiConSesion<ResumenChat[]>(RUTA)

export const chatsSinLeer = () => apiConSesion<{ total: number }>(`${RUTA}/sin-leer`).then((r) => r.total)

const vistos = new Map<string, number | undefined>()

/** Al abrirlo, el servidor lo da por leído. Se pide cada pocos segundos: solo avisa si trae algo nuevo. */
export async function verChat(id: string): Promise<Conversacion> {
  const chat = await apiConSesion<Conversacion>(ruta(id))
  const ultimo = chat.mensajes.at(-1)?.id
  if (!vistos.has(id) || vistos.get(id) !== ultimo) {
    vistos.set(id, ultimo)
    avisar()
  }
  return chat
}

/** Primer mensaje u oferta sobre una publicación; si ya había chat, sigue en el mismo. */
export const iniciarChat = (datos: { publicacionId: string; texto?: string; monto?: number }) =>
  enviar<{ id: string }>(RUTA, datos).then((r) => r.id)

export const enviarMensaje = (id: string, texto: string) => enviar(ruta(id, '/mensajes'), { texto })

export const contraofertar = (id: string, monto: number) => enviar(ruta(id, '/ofertas'), { monto })

export const responderOferta = (id: string, ofertaId: string, accion: AccionOferta) =>
  enviar(ruta(id, `/ofertas/${encodeURIComponent(ofertaId)}/${accion}`))

export const codigoEntrega = (id: string) => apiConSesion<{ codigo: string; venceEn: string }>(ruta(id, '/entrega'))

export const confirmarEntrega = (id: string, codigo: string) => enviar(ruta(id, '/entrega'), { codigo })

export const reportarChat = (id: string, motivo: MotivoReporteUsuario, detalle: string) =>
  enviar(ruta(id, '/reportes'), { motivo, detalle: detalle.trim() || null })

export const bloquear = (usuarioId: string, bloqueado: boolean) =>
  enviar(`/api/v1/cuenta/bloqueos/${encodeURIComponent(usuarioId)}`, undefined, bloqueado ? 'PUT' : 'DELETE')

// --------------------------------- Código de entrega ---------------------------------

const PREFIJO_QR = 'akampar-entrega:'

export const contenidoQr = (codigo: string) => `${PREFIJO_QR}${codigo}`

/** El código dentro de lo escaneado, o null si es un QR de otra cosa. */
export function codigoDeQr(texto: string): string | null {
  const codigo = texto.startsWith(PREFIJO_QR) ? texto.slice(PREFIJO_QR.length) : ''
  return /^\d{6}$/.test(codigo) ? codigo : null
}

// --------------------------------------- Textos ---------------------------------------

const MINUTO = 60_000

/** «23 h 5 min», «48 min» o «menos de 1 min» hasta `venceEn`. */
export function tiempoRestante(venceEn: string, ahora = Date.now()): string {
  const minutos = Math.floor((new Date(venceEn).getTime() - ahora) / MINUTO)
  if (minutos < 1) return 'menos de 1 min'
  const horas = Math.floor(minutos / 60)
  return horas ? `${horas} h ${minutos % 60} min` : `${minutos} min`
}

const ESTADOS: Record<EstadoOferta, string> = {
  pendiente: 'Esperando respuesta',
  aceptada: 'Aceptada',
  completada: 'Entregada',
  rechazada: 'Rechazada',
  contraofertada: 'Respondida con otra oferta',
  retirada: 'Retirada',
  cancelada: 'Acuerdo cancelado',
  anulada: 'Ya no aplica',
  vencida: 'Venció',
}

export function textoEstado(oferta: Oferta, ahora = Date.now()): string {
  if (oferta.estado !== 'pendiente') return ESTADOS[oferta.estado]
  const quien = oferta.mia ? 'Esperando respuesta' : 'Responde'
  return `${quien} · quedan ${tiempoRestante(oferta.venceEn, ahora)}`
}

export function rotuloOferta(oferta: Oferta, nombre: string): string {
  return oferta.mia ? 'Tu oferta' : `Oferta de ${nombre.split(' ')[0]}`
}

/** Por qué un valor no sirve como oferta, o cadena vacía si sirve. */
export function errorDeMonto(monto: number, precio: number): string {
  if (monto <= 0) return 'Escribe cuánto quieres ofrecer'
  return monto > precio ? `No puede superar el precio publicado (${formatoPrecio(precio)})` : ''
}

const DIA = new Intl.DateTimeFormat('es-CO', { day: 'numeric', month: 'long' })

/** Separador del hilo: «Hoy», «Ayer» o la fecha. */
export function diaDe(iso: string, ahora = new Date()): string {
  const fecha = new Date(iso)
  if (fecha.toDateString() === ahora.toDateString()) return 'Hoy'
  const ayer = new Date(ahora)
  ayer.setDate(ayer.getDate() - 1)
  return fecha.toDateString() === ayer.toDateString() ? 'Ayer' : DIA.format(fecha)
}

const HORA = new Intl.DateTimeFormat('es-CO', { hour: 'numeric', minute: '2-digit' })

export const horaDe = (iso: string) => HORA.format(new Date(iso))
