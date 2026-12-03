// Catálogo de ejemplo para la búsqueda: amplía las publicaciones de mock.ts con los atributos
// que se filtran (categoría, marca, talla, color, calificación, envío, ofertas). Cuando exista el
// backend, `buscar()` se reemplaza por una llamada con `api()` y los filtros viajan como parámetros.
import { EXPLORA_MAS, POR_TU_ZONA, type Publicacion } from './mock'

export type Estado = 'Como nuevo' | 'Buen estado' | 'Usado'

export type Articulo = Publicacion & {
  categoria: string
  categoriaSlug: string
  marca: string
  talla: string | null
  color: string
  /** Calificación del vendedor (1-5) */
  calificacion: number
  envio: boolean
  negociable: boolean
}

/** Las categorías de las publicaciones de ejemplo: sirven mientras no llegue el catálogo del panel. */
export const CATEGORIAS_EJEMPLO = [
  { slug: 'ciclismo', nombre: 'Ciclismo' },
  { slug: 'camping', nombre: 'Camping' },
  { slug: 'senderismo', nombre: 'Senderismo' },
  { slug: 'pesca', nombre: 'Pesca' },
  { slug: 'escalada', nombre: 'Escalada' },
  { slug: 'acuaticos', nombre: 'Acuáticos' },
]

const ALIAS: Record<string, string> = {
  'ciclismo-de-montana': 'ciclismo',
  'camping-de-montana': 'camping',
  kayak: 'acuaticos',
}

/** Slug de categoría para el de una categoría o colección del Inicio. */
export const categoriaDeSlug = (slug = '') => (Object.hasOwn(ALIAS, slug) ? ALIAS[slug] : slug)

const slugDe = (nombre: string) => CATEGORIAS_EJEMPLO.find((c) => c.nombre === nombre)?.slug ?? ''

export const ESTADOS: Estado[] = ['Como nuevo', 'Buen estado', 'Usado']
export const DISTANCIAS = [5, 10, 25] as const
export const TALLAS = ['S', 'M', 'L', '38', '40', '42'] as const

export const COLORES: { nombre: string; hex: string }[] = [
  { nombre: 'Negro', hex: '#1b1f1d' },
  { nombre: 'Verde', hex: '#2f6b45' },
  { nombre: 'Naranja', hex: '#e8741f' },
  { nombre: 'Azul', hex: '#2d6cb0' },
  { nombre: 'Gris', hex: '#8a938d' },
  { nombre: 'Rojo', hex: '#c0392b' },
]

const MARCAS: Record<string, string[]> = {
  Ciclismo: ['GW', 'Trek', 'Specialized', 'Giant'],
  Camping: ['Quechua', 'Coleman', 'Naturehike'],
  Senderismo: ['Osprey', 'Salomon', 'Columbia'],
  Pesca: ['Shimano', 'Daiwa'],
}

export const MARCAS_BUSQUEDA = Array.from(new Set(Object.values(MARCAS).flat())).sort()

function categoriaDe(titulo: string): string {
  const t = titulo.toLowerCase()
  if (/bicicleta|casco/.test(t)) return 'Ciclismo'
  if (/carpa/.test(t)) return 'Camping'
  if (/ca[ñn]a/.test(t)) return 'Pesca'
  return 'Senderismo'
}

function tallaDe(titulo: string, i: number): string | null {
  const t = titulo.toLowerCase()
  const m = t.match(/t\. (\d+)/)
  if (m) return m[1]
  if (/talla m/.test(t)) return 'M'
  if (/casco/.test(t)) return ['S', 'M', 'L'][i % 3]
  if (/bicicleta/.test(t)) return ['M', 'L'][i % 2]
  return null
}

const todos = [...POR_TU_ZONA, ...EXPLORA_MAS]

/** Todo el catálogo con sus atributos (determinista, para que los resultados no cambien entre cargas). */
export const CATALOGO: Articulo[] = todos.map((p, i) => {
  const categoria = categoriaDe(p.titulo)
  const marcas = MARCAS[categoria]
  return {
    ...p,
    categoria,
    categoriaSlug: slugDe(categoria),
    marca: marcas[i % marcas.length],
    talla: tallaDe(p.titulo, i),
    color: COLORES[(i * 5 + 1) % COLORES.length].nombre,
    calificacion: 3 + ((i * 7) % 3) + (i % 2 ? 0.5 : 0),
    envio: i % 3 !== 0,
    negociable: i % 2 === 0,
  }
})

export type Orden = 'cercanos' | 'menor' | 'mayor' | 'calificacion'

export const ORDENES: { valor: Orden; texto: string }[] = [
  { valor: 'cercanos', texto: 'Más cercanos' },
  { valor: 'menor', texto: 'Menor precio' },
  { valor: 'mayor', texto: 'Mayor precio' },
  { valor: 'calificacion', texto: 'Mejor calificados' },
]

export type Filtros = {
  q: string
  min: number | null
  max: number | null
  estados: Estado[]
  /** null = cualquier distancia */
  distancia: number | null
  /** Slugs de categoría */
  categorias: string[]
  marcas: string[]
  tallas: string[]
  colores: string[]
  /** 0 = sin filtro */
  calificacion: number
  ofertas: boolean
  envio: boolean
}

export const FILTROS_VACIOS: Omit<Filtros, 'q'> = {
  min: null,
  max: null,
  estados: [],
  distancia: null,
  categorias: [],
  marcas: [],
  tallas: [],
  colores: [],
  calificacion: 0,
  ofertas: false,
  envio: false,
}

const sinTildes = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()

const coincide = (lista: string[], valor: string | null) => !lista.length || (valor !== null && lista.includes(valor))

export function buscar(f: Filtros, orden: Orden): Articulo[] {
  const palabras = sinTildes(f.q).split(/\s+/).filter(Boolean)
  const res = CATALOGO.filter((a) => {
    const texto = sinTildes(`${a.titulo} ${a.categoria} ${a.marca} ${a.color}`)
    return (
      palabras.every((w) => texto.includes(w)) &&
      (f.min === null || a.precio >= f.min) &&
      (f.max === null || a.precio <= f.max) &&
      coincide(f.estados, a.estado) &&
      (f.distancia === null || a.km <= f.distancia) &&
      coincide(f.categorias, a.categoriaSlug) &&
      coincide(f.marcas, a.marca) &&
      coincide(f.tallas, a.talla) &&
      coincide(f.colores, a.color) &&
      a.calificacion >= f.calificacion &&
      (!f.ofertas || a.negociable) &&
      (!f.envio || a.envio)
    )
  })
  const cmp: Record<Orden, (a: Articulo, b: Articulo) => number> = {
    cercanos: (a, b) => a.km - b.km,
    menor: (a, b) => a.precio - b.precio,
    mayor: (a, b) => b.precio - a.precio,
    calificacion: (a, b) => b.calificacion - a.calificacion || a.km - b.km,
  }
  return res.sort(cmp[orden])
}

/** Cuántos grupos de filtros están activos (para el botón «Filtros» del móvil). */
export function contarActivos(f: Filtros): number {
  return (
    (f.min !== null || f.max !== null ? 1 : 0) +
    (f.estados.length ? 1 : 0) +
    (f.distancia !== null ? 1 : 0) +
    (f.categorias.length ? 1 : 0) +
    (f.marcas.length ? 1 : 0) +
    (f.tallas.length ? 1 : 0) +
    (f.colores.length ? 1 : 0) +
    (f.calificacion ? 1 : 0) +
    (f.ofertas ? 1 : 0) +
    (f.envio ? 1 : 0)
  )
}
