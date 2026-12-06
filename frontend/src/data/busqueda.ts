// Opciones de la pantalla Buscar. Los resultados salen del API (`listarPublicaciones`); aquí viven
// solo las opciones que la persona puede elegir y cómo se cuentan los filtros activos.
import type { Orden } from '../lib/publicaciones'

export const ESTADOS = ['Como nuevo', 'Buen estado', 'Usado', 'Para reparar'] as const

/** Las categorías de arranque: sirven mientras no llegue el catálogo del panel. */
export const CATEGORIAS_EJEMPLO = [
  { slug: 'futbol', nombre: 'Fútbol y deportes de equipo' },
  { slug: 'tiro-deportivo', nombre: 'Tiro deportivo' },
  { slug: 'ciclismo', nombre: 'Ciclismo' },
  { slug: 'running', nombre: 'Running y atletismo' },
  { slug: 'gimnasio', nombre: 'Gimnasio y fitness' },
  { slug: 'acuaticos', nombre: 'Deportes acuáticos' },
  { slug: 'montana-y-camping', nombre: 'Montaña y camping' },
  { slug: 'raqueta', nombre: 'Deportes de raqueta' },
  { slug: 'patinaje', nombre: 'Patinaje y ruedas' },
  { slug: 'combate', nombre: 'Combate y artes marciales' },
  { slug: 'invierno', nombre: 'Deportes de invierno' },
]

const ALIAS: Record<string, string> = {
  'ciclismo-de-montana': 'ciclismo',
  'camping-de-montana': 'montana-y-camping',
  camping: 'montana-y-camping',
  senderismo: 'montana-y-camping',
  escalada: 'montana-y-camping',
  pesca: 'acuaticos',
  kayak: 'acuaticos',
}

/** Slug de categoría para el de una categoría o colección del Inicio. */
export const categoriaDeSlug = (slug = '') => (Object.hasOwn(ALIAS, slug) ? ALIAS[slug] : slug)

export const ORDENES: { valor: Orden; texto: string }[] = [
  { valor: 'recientes', texto: 'Más recientes' },
  { valor: 'menor', texto: 'Menor precio' },
  { valor: 'mayor', texto: 'Mayor precio' },
]

export type Opciones = {
  min: number | null
  max: number | null
  estados: string[]
  /** Slug de la categoría; vacío = todas */
  categoria: string
  /** Solo la ciudad de la persona */
  cerca: boolean
  ofertas: boolean
  envio: boolean
}

export const FILTROS_VACIOS: Opciones = {
  min: null,
  max: null,
  estados: [],
  categoria: '',
  cerca: false,
  ofertas: false,
  envio: false,
}

/** Cuántos grupos de filtros están activos (para el botón «Filtros» del móvil). */
export function contarActivos(f: Opciones): number {
  return (
    (f.min !== null || f.max !== null ? 1 : 0) +
    (f.estados.length ? 1 : 0) +
    (f.categoria ? 1 : 0) +
    (f.cerca ? 1 : 0) +
    (f.ofertas ? 1 : 0) +
    (f.envio ? 1 : 0)
  )
}
