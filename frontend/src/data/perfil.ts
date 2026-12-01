// Datos de ejemplo del perfil y de «Mis operaciones» mientras no exista el backend.
// Con API, estas constantes se reemplazan por llamadas con `api()` (src/lib/api.ts).
import { EXPLORA_MAS, POR_TU_ZONA, type Publicacion } from './mock'

export type Resena = { id: string; autor: string; calificacion: number; texto: string; fecha: string; producto: string }

export type EstadisticasPerfil = {
  calificacion: number
  resenas: number
  ventas: number
  compras: number
}

export const ESTADISTICAS: EstadisticasPerfil = {
  calificacion: 4.8,
  resenas: 23,
  ventas: 23,
  compras: 17,
}

/** Las 6 publicaciones activas del diseño. */
export const PUBLICADAS: Publicacion[] = ['z1', 'z2', 'z3', 'z4', 'z7', 'z8']
  .map((id) => POR_TU_ZONA.find((p) => p.id === id))
  .filter((p): p is Publicacion => Boolean(p))

/** Equipo ya vendido (se muestra una muestra; el total sale de las estadísticas). */
export const VENDIDAS: Publicacion[] = EXPLORA_MAS.slice(0, 6)

export const RESENAS: Resena[] = [
  { id: 'r1', autor: 'Camila R.', calificacion: 5, texto: 'Todo tal cual la descripción. Muy puntual en la entrega.', fecha: '12 nov 2026', producto: 'Carpa domo 4 personas' },
  { id: 'r2', autor: 'Andrés M.', calificacion: 5, texto: 'Excelente trato y la bicicleta estaba impecable.', fecha: '2 mar 2026', producto: 'Bicicleta MTB GW Zeta' },
  { id: 'r3', autor: 'Laura G.', calificacion: 4, texto: 'Buen vendedor, respondió rápido todas mis dudas.', fecha: '20 ene 2026', producto: 'Mochila trekking 50 L' },
]

export type TonoEstado = 'ok' | 'info' | 'alerta'

export type Operacion = {
  id: string
  /** id de la publicación (para tomar foto y banda) */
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

export const VENTAS: Operacion[] = [
  { id: 'v1', publicacion: 'z1', titulo: 'Bicicleta MTB GW Zeta', precio: 1_200_000, estado: 'Venta completada', tono: 'ok', accion: 'Calificar comprador', fecha: '2 mar 2026' },
  { id: 'v2', publicacion: 'z2', titulo: 'Carpa domo 4 personas', precio: 450_000, estado: 'Pago confirmado', tono: 'info', detalle: 'Entregar el sábado' },
  { id: 'v3', publicacion: 'z3', titulo: 'Mochila trekking 50 L', precio: 280_000, estado: 'Oferta recibida', tono: 'alerta', detalle: 'Responder antes de mañana' },
]

export const COMPRAS: Operacion[] = [
  { id: 'c1', publicacion: 'z3', titulo: 'Mochila trekking 50 L', precio: 280_000, estado: 'Entregada', tono: 'ok', accion: 'Calificar vendedor', fecha: '12 nov 2026' },
  { id: 'c2', publicacion: 'z4', titulo: 'Botas de montaña T. 42', precio: 320_000, estado: 'En camino', tono: 'info', detalle: 'Llega el sábado' },
  { id: 'c3', publicacion: 'z2', titulo: 'Carpa domo 4 personas', precio: 450_000, estado: 'Oferta enviada', tono: 'alerta', detalle: 'Esperando respuesta' },
]

export const buscarPublicacion = (id: string): Publicacion | undefined =>
  [...POR_TU_ZONA, ...EXPLORA_MAS].find((p) => p.id === id)
