// Conversaciones de ejemplo mientras no exista el backend. Cuando haya API, estas listas
// se reemplazan por llamadas con `api()` (src/lib/api.ts) sin cambiar los componentes.
import { formatoPrecio } from './mock'

export type Mensaje =
  | { id: string; tipo: 'texto'; de: 'yo' | 'otro'; texto: string; hora: string }
  /** Oferta enviada por mí al vendedor */
  | { id: string; tipo: 'oferta'; monto: number; original: number; estado: 'esperando' | 'aceptada'; hora: string }
  /** Contraoferta del vendedor: puedo aceptarla o contraofertar */
  | { id: string; tipo: 'contraoferta'; monto: number; estado: 'pendiente' | 'aceptada'; hora: string }
  | { id: string; tipo: 'sistema'; texto: string }
  | { id: string; tipo: 'dia'; texto: string }

export type Conversacion = {
  id: string
  nombre: string
  /** Foto del usuario; sin foto se muestra la silueta */
  avatar?: string
  /** Publicación de la que se habla */
  publicacion: string
  enLinea: boolean
  /** Etiqueta de hora/fecha en la lista */
  cuando: string
  sinLeer: boolean
}

/** Producto de cada conversación de ejemplo (el chat real llegará con su propio servicio). */
export type ProductoChat = { id: string; titulo: string; precio: number }

const PRODUCTOS_CHAT: ProductoChat[] = [
  { id: 'z1', titulo: 'Bicicleta MTB GW Zeta', precio: 1_200_000 },
  { id: 'z2', titulo: 'Carpa domo 4 personas', precio: 450_000 },
  { id: 'z4', titulo: 'Botas de montaña T. 42', precio: 320_000 },
  { id: 'z5', titulo: 'Casco MTB talla M', precio: 150_000 },
]

export const buscarProductoChat = (id: string) => PRODUCTOS_CHAT.find((p) => p.id === id)

export const CONVERSACIONES: Conversacion[] = [
  { id: 'juan', nombre: 'Juan Pérez', publicacion: 'z1', enLinea: true, cuando: '10:24', sinLeer: true },
  { id: 'laura', nombre: 'Laura M.', publicacion: 'z5', enLinea: false, cuando: 'Ayer', sinLeer: false },
  { id: 'andres', nombre: 'Andrés R.', publicacion: 'z2', enLinea: false, cuando: '1 mar', sinLeer: true },
  { id: 'sofia', nombre: 'Sofía G.', publicacion: 'z4', enLinea: false, cuando: '28 feb', sinLeer: false },
]

export const MENSAJES_INICIALES: Record<string, Mensaje[]> = {
  juan: [
    { id: 'j1', tipo: 'dia', texto: 'Hoy' },
    { id: 'j2', tipo: 'texto', de: 'otro', texto: 'Hola, ¿sigue disponible la bicicleta?', hora: '10:20' },
    { id: 'j3', tipo: 'texto', de: 'yo', texto: '¡Hola! Sí, está disponible.', hora: '10:22' },
    { id: 'j4', tipo: 'texto', de: 'otro', texto: '¿Podrías aceptar $1.000.000?', hora: '10:23' },
    { id: 'j5', tipo: 'texto', de: 'yo', texto: 'Puedo en $1.100.000, ¿te parece?', hora: '10:24' },
    { id: 'j6', tipo: 'sistema', texto: 'Oferta de $1.100.000 enviada' },
  ],
  laura: [
    { id: 'l1', tipo: 'dia', texto: 'Ayer' },
    { id: 'l2', tipo: 'texto', de: 'otro', texto: 'Hola, me interesa el casco. ¿Lo tienes todavía?', hora: '16:02' },
    { id: 'l3', tipo: 'texto', de: 'yo', texto: 'Sí, claro. Está como nuevo.', hora: '16:10' },
    { id: 'l4', tipo: 'texto', de: 'otro', texto: 'Te lo puedo entregar el sábado', hora: '16:12' },
  ],
  andres: [
    { id: 'a1', tipo: 'dia', texto: '1 mar' },
    { id: 'a2', tipo: 'texto', de: 'otro', texto: 'Hola, ¿sigue disponible la carpa?', hora: '09:41' },
    { id: 'a3', tipo: 'texto', de: 'yo', texto: 'Hola Andrés, sí. Tiene mantenimiento reciente.', hora: '09:47' },
    { id: 'a4', tipo: 'oferta', monto: 400_000, original: 450_000, estado: 'esperando', hora: '09:52' },
    { id: 'a5', tipo: 'contraoferta', monto: 430_000, estado: 'pendiente', hora: '10:05' },
  ],
  sofia: [
    { id: 's1', tipo: 'dia', texto: '28 feb' },
    { id: 's2', tipo: 'texto', de: 'otro', texto: 'Las botas me llegaron perfectas.', hora: '18:30' },
    { id: 's3', tipo: 'texto', de: 'otro', texto: 'Gracias, quedó perfecto', hora: '18:31' },
  ],
}

/** Texto corto de la última actividad para la lista de conversaciones. */
export function resumen(m: Mensaje | undefined): string {
  if (!m) return ''
  switch (m.tipo) {
    case 'texto':
      return m.texto
    case 'oferta':
      return `Tu oferta: ${formatoPrecio(m.monto)}`
    case 'contraoferta':
      return `Contraoferta: ${formatoPrecio(m.monto)}`
    case 'sistema':
      return m.texto
    default:
      return ''
  }
}

export function horaActual(): string {
  return new Date().toLocaleTimeString('es-CO', { hour: '2-digit', minute: '2-digit', hour12: false })
}

/** Conversación asociada a una publicación (la de Juan es la de ejemplo para el resto). */
export const conversacionDe = (publicacion: string): Conversacion =>
  CONVERSACIONES.find((c) => c.publicacion === publicacion) ?? CONVERSACIONES[0]
