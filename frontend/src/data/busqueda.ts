// Opciones de la pantalla Buscar. Los resultados y los conteos salen del API (`listarPublicaciones`);
// aquí viven las opciones fijas y cómo se leen y escriben los filtros en la dirección (`/buscar?...`),
// para que se puedan compartir, sobrevivan al botón «atrás» y funcionen como enlace en la app.
import type { Consulta, Orden } from '../lib/publicaciones'

export const ESTADOS = ['Como nuevo', 'Buen estado', 'Usado', 'Para reparar'] as const

/** Paleta fija del filtro de color. Mismos nombres que `Color` en `backend/app/publicaciones/esquemas.py`. */
export const COLORES: { nombre: string; muestra: string }[] = [
  { nombre: 'Negro', muestra: '#1f2421' },
  { nombre: 'Blanco', muestra: '#ffffff' },
  { nombre: 'Gris', muestra: '#9aa09c' },
  { nombre: 'Azul', muestra: '#2f6fd6' },
  { nombre: 'Rojo', muestra: '#d63c3c' },
  { nombre: 'Verde', muestra: '#2f8a4f' },
  { nombre: 'Amarillo', muestra: '#f2c94c' },
  { nombre: 'Naranja', muestra: '#f08a24' },
  { nombre: 'Rosado', muestra: '#f2a2c0' },
  { nombre: 'Morado', muestra: '#7d55c7' },
  { nombre: 'Café', muestra: '#7a5134' },
  { nombre: 'Beige', muestra: '#e3d3b4' },
  { nombre: 'Multicolor', muestra: 'conic-gradient(#d63c3c, #f2c94c, #2f8a4f, #2f6fd6, #7d55c7, #d63c3c)' },
]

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
  { valor: 'relevantes', texto: 'Más relevantes' },
  { valor: 'recientes', texto: 'Más recientes' },
  { valor: 'menor', texto: 'Menor precio' },
  { valor: 'mayor', texto: 'Mayor precio' },
]

/** «Más relevantes» solo tiene sentido con texto buscado. */
export const ordenesPara = (q: string) => (q.trim() ? ORDENES : ORDENES.filter((o) => o.valor !== 'relevantes'))

export type Opciones = {
  min: number | null
  max: number | null
  estados: string[]
  /** Slug de la categoría; vacío = todas */
  categoria: string
  /** Slug de la subcategoría (solo con categoría) */
  subcategoria: string
  /** Nombre de la ciudad tal como está en las publicaciones; vacío = toda Colombia */
  ciudad: string
  colores: string[]
  /** Datos de la ficha por clave (marca, talla…), con los valores que da la faceta */
  atributos: Record<string, string[]>
  ofertas: boolean
  envio: boolean
}

export const FILTROS_VACIOS: Opciones = {
  min: null,
  max: null,
  estados: [],
  categoria: '',
  subcategoria: '',
  ciudad: '',
  colores: [],
  atributos: {},
  ofertas: false,
  envio: false,
}

/** Cuántos grupos de filtros están activos (para el botón «Filtros» del móvil). */
export function contarActivos(f: Opciones): number {
  return (
    (f.min !== null || f.max !== null ? 1 : 0) +
    (f.estados.length ? 1 : 0) +
    (f.categoria ? 1 : 0) +
    (f.subcategoria ? 1 : 0) +
    (f.ciudad ? 1 : 0) +
    (f.colores.length ? 1 : 0) +
    Object.values(f.atributos).filter((v) => v.length).length +
    (f.ofertas ? 1 : 0) +
    (f.envio ? 1 : 0)
  )
}

// ------------------------- Filtros en la dirección -------------------------

const lista = (texto: string | null) => (texto ?? '').split(',').map((v) => v.trim()).filter(Boolean)

const numero = (texto: string | null) => {
  const n = Number(texto)
  return texto && Number.isInteger(n) && n >= 0 ? n : null
}

/** `atr=marca:trek|gw` (se repite por cada dato). Lo mal formado se ignora. */
function atributosDe(params: URLSearchParams): Record<string, string[]> {
  const atributos: Record<string, string[]> = {}
  for (const pedido of params.getAll('atr')) {
    const corte = pedido.indexOf(':')
    const clave = pedido.slice(0, corte).trim()
    const valores = pedido.slice(corte + 1).split('|').map((v) => v.trim()).filter(Boolean)
    if (corte > 0 && valores.length) atributos[clave] = [...(atributos[clave] ?? []), ...valores]
  }
  return atributos
}

export type Busqueda = { q: string; orden: Orden; filtros: Opciones }

/**
 * Lee la búsqueda de la dirección. `ciudadPropia` atiende los enlaces viejos `?cerca=1` («Cerca de ti»).
 * Sin orden elegido: «relevantes» si hay texto, «recientes» si no.
 */
export function leerBusqueda(params: URLSearchParams, ciudadPropia?: string): Busqueda {
  const q = (params.get('q') ?? '').slice(0, 80)
  const pedido = params.get('orden')
  const orden = ordenesPara(q).find((o) => o.valor === pedido)?.valor ?? (q.trim() ? 'relevantes' : 'recientes')
  const categoria = categoriaDeSlug(params.get('categoria') ?? '')
  const filtros: Opciones = {
    min: numero(params.get('min')),
    max: numero(params.get('max')),
    estados: lista(params.get('estados')).filter((e) => (ESTADOS as readonly string[]).includes(e)),
    categoria,
    subcategoria: categoria ? (params.get('subcategoria') ?? '') : '',
    ciudad: params.get('ciudad') ?? (params.get('cerca') === '1' && ciudadPropia ? ciudadPropia : ''),
    colores: lista(params.get('colores')).filter((c) => COLORES.some((p) => p.nombre === c)),
    atributos: atributosDe(params),
    ofertas: params.get('ofertas') === '1',
    envio: params.get('envio') === '1',
  }
  return { q, orden, filtros }
}

/** La dirección de una búsqueda: solo lo que se eligió, para que quede corta y se pueda compartir. */
export function escribirBusqueda({ q, orden, filtros: f }: Busqueda): URLSearchParams {
  const p = new URLSearchParams()
  if (q.trim()) p.set('q', q.trim())
  if (f.categoria) p.set('categoria', f.categoria)
  if (f.categoria && f.subcategoria) p.set('subcategoria', f.subcategoria)
  if (f.min !== null) p.set('min', String(f.min))
  if (f.max !== null) p.set('max', String(f.max))
  if (f.estados.length) p.set('estados', f.estados.join(','))
  if (f.ciudad) p.set('ciudad', f.ciudad)
  if (f.colores.length) p.set('colores', f.colores.join(','))
  for (const [clave, valores] of Object.entries(f.atributos)) if (valores.length) p.append('atr', `${clave}:${valores.join('|')}`)
  if (f.ofertas) p.set('ofertas', '1')
  if (f.envio) p.set('envio', '1')
  const porDefecto = q.trim() ? 'relevantes' : 'recientes'
  if (orden !== porDefecto) p.set('orden', orden)
  return p
}

/** Lo que se le pide al API para una búsqueda de la pantalla Buscar. */
export function consultaDe({ q, orden, filtros: f }: Busqueda): Consulta {
  return {
    q,
    categoria: f.categoria,
    subcategoria: f.subcategoria,
    min: f.min,
    max: f.max,
    estados: f.estados,
    envio: f.envio,
    ofertas: f.ofertas,
    ciudad: f.ciudad,
    colores: f.colores,
    atributos: f.atributos,
    orden,
    facetas: true,
  }
}

export type FichaActiva = { id: string; texto: string; quitar: (f: Opciones) => Opciones }

const formatoCorto = (n: number) => `$${n.toLocaleString('es-CO')}`

function fichasDePrecio(f: Opciones): FichaActiva[] {
  if (f.min === null && f.max === null) return []
  const texto =
    f.min !== null && f.max !== null
      ? `${formatoCorto(f.min)} – ${formatoCorto(f.max)}`
      : f.min !== null
        ? `Desde ${formatoCorto(f.min)}`
        : `Hasta ${formatoCorto(f.max ?? 0)}`
  return [{ id: 'precio', texto, quitar: (o) => ({ ...o, min: null, max: null }) }]
}

/**
 * Los filtros puestos, como fichas que se quitan con un toque (encima de los resultados).
 * `nombres` traduce valores a lo que ve la persona (slugs de categoría, valores normalizados de la ficha).
 */
export function fichasActivas(f: Opciones, nombres: (grupo: string, valor: string) => string): FichaActiva[] {
  const sin = <T,>(lista: T[], v: T) => lista.filter((x) => x !== v)
  return [
    ...(f.categoria ? [{ id: 'categoria', texto: nombres('categoria', f.categoria), quitar: (o: Opciones) => ({ ...o, categoria: '', subcategoria: '', atributos: {} }) }] : []),
    ...(f.subcategoria ? [{ id: 'subcategoria', texto: nombres('subcategoria', f.subcategoria), quitar: (o: Opciones) => ({ ...o, subcategoria: '' }) }] : []),
    ...Object.entries(f.atributos).flatMap(([clave, valores]) =>
      valores.map((v) => ({
        id: `atr:${clave}:${v}`,
        texto: nombres(clave, v),
        quitar: (o: Opciones) => ({ ...o, atributos: { ...o.atributos, [clave]: sin(o.atributos[clave] ?? [], v) } }),
      })),
    ),
    ...f.colores.map((c) => ({ id: `color:${c}`, texto: c, quitar: (o: Opciones) => ({ ...o, colores: sin(o.colores, c) }) })),
    ...(f.ciudad ? [{ id: 'ciudad', texto: f.ciudad, quitar: (o: Opciones) => ({ ...o, ciudad: '' }) }] : []),
    ...fichasDePrecio(f),
    ...f.estados.map((e) => ({ id: `estado:${e}`, texto: e, quitar: (o: Opciones) => ({ ...o, estados: sin(o.estados, e) }) })),
    ...(f.ofertas ? [{ id: 'ofertas', texto: 'Acepta ofertas', quitar: (o: Opciones) => ({ ...o, ofertas: false }) }] : []),
    ...(f.envio ? [{ id: 'envio', texto: 'Con envío', quitar: (o: Opciones) => ({ ...o, envio: false }) }] : []),
  ]
}
