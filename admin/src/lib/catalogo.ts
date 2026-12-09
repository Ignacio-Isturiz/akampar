import { conSesion } from './api'
import { contar } from './textos'

export const TIPOS = { texto: 'Texto', numero: 'Número', lista: 'Lista de opciones', si_no: 'Sí o no' } as const
export type Tipo = keyof typeof TIPOS

/** Qué hará el vendedor con cada tipo, con un ejemplo. */
export const EJEMPLO_TIPO: Record<Tipo, string> = {
  texto: 'El vendedor escribe lo que quiera. Ej.: Marca → «Shimano».',
  numero: 'Solo números; pon la unidad en el nombre. Ej.: «Peso (kg)» → 2,5.',
  lista: 'El vendedor elige una opción. Ej.: Talla → S, M o L.',
  si_no: 'El vendedor responde Sí o No. Ej.: «¿Incluye estuche?».',
}

export type DatosAtributo = {
  nombre: string
  tipo: Tipo
  opciones: string[]
  obligatorio: boolean
  /** Se ofrece como filtro en «Buscar» de la app, con cuántas publicaciones tiene cada valor. */
  filtrable: boolean
  /** Posición desde 1. Sin indicarla, lo nuevo queda al final. */
  orden?: number
  activo: boolean
}
export type Atributo = DatosAtributo & { id: string; clave: string; orden: number }

export type Subcategoria = {
  id: string
  nombre: string
  slug: string
  orden: number
  activa: boolean
  creadaEn: string
  atributos: Atributo[]
}
export type Categoria = Subcategoria & { subcategorias: Subcategoria[] }

const RAIZ = '/catalogo'
const enviar = (method: string, ruta: string, datos: unknown) =>
  conSesion<Categoria[]>(`${RAIZ}${ruta}`, { method, body: JSON.stringify(datos) })
const id = encodeURIComponent

export const cargarCatalogo = () => conSesion<Categoria[]>(`${RAIZ}/categorias`)

export const crearCategoria = (nombre: string, padreId: string | null) =>
  enviar('POST', '/categorias', { nombre, padreId })

export const editarCategoria = (c: Subcategoria, cambios: Partial<Pick<Subcategoria, 'nombre' | 'orden' | 'activa'>>) => {
  const { nombre, orden, activa } = { ...c, ...cambios }
  return enviar('PUT', `/categorias/${id(c.id)}`, { nombre, orden, activa })
}

/** Borra la categoría con sus subcategorías y atributos. */
export const eliminarCategoria = (categoriaId: string) =>
  conSesion<Categoria[]>(`${RAIZ}/categorias/${id(categoriaId)}`, { method: 'DELETE' })

/** Qué se perderá junto con la categoría, para avisarlo antes de borrar. */
export function arrastre(c: Subcategoria | Categoria) {
  const hijas = 'subcategorias' in c ? c.subcategorias : []
  const atributos = [c, ...hijas].reduce((n, fila) => n + fila.atributos.length, 0)
  return { subcategorias: hijas.length, atributos }
}

export const eliminarAtributo = (atributoId: string) =>
  conSesion<Categoria[]>(`${RAIZ}/atributos/${id(atributoId)}`, { method: 'DELETE' })

export const crearAtributo = (categoriaId: string, datos: DatosAtributo) =>
  enviar('POST', `/categorias/${id(categoriaId)}/atributos`, datos)

export const editarAtributo = (atributoId: string, datos: DatosAtributo) =>
  enviar('PUT', `/atributos/${id(atributoId)}`, datos)

/** «S, M ,, L» → ['S', 'M', 'L'] */
export const separarOpciones = (texto: string) =>
  texto
    .split(/[,\n]/)
    .map((o) => o.trim())
    .filter(Boolean)

export const datosDe = ({ nombre, tipo, opciones, obligatorio, filtrable, orden, activo }: Atributo): DatosAtributo => ({
  nombre,
  tipo,
  opciones,
  obligatorio,
  // Atributos guardados antes de existir el filtro llegan sin el campo.
  filtrable: Boolean(filtrable),
  orden,
  activo,
})

/** Cifras del encabezado. «Inactivas» cuenta categorías y subcategorías. */
export function resumen(arbol: Categoria[]) {
  const subcategorias = arbol.flatMap((c) => c.subcategorias)
  const inactivas = [...arbol, ...subcategorias].filter((c) => !c.activa).length
  return { categorias: arbol.length, subcategorias: subcategorias.length, inactivas }
}

export type Grupo = 'categorias' | 'subcategorias' | 'inactivas'
export type Renglon = { id: string; nombre: string; detalle: string; activa: boolean; categoriaId: string; subcategoriaId: string }

/** Lo que hay detrás de cada cifra del encabezado, con dónde abrirlo. */
export function listado(arbol: Categoria[], grupo: Grupo): Renglon[] {
  const categorias = arbol.map((c) => ({
    ...base(c),
    detalle: `Categoría · ${contar(c.subcategorias.length, 'subcategoría')}`,
    categoriaId: c.id,
    subcategoriaId: '',
  }))
  const subcategorias = arbol.flatMap((c) =>
    c.subcategorias.map((s) => ({
      ...base(s),
      detalle: `Subcategoría de ${c.nombre} · ${contar(s.atributos.length, 'atributo')}`,
      categoriaId: c.id,
      subcategoriaId: s.id,
    })),
  )
  if (grupo === 'categorias') return categorias
  if (grupo === 'subcategorias') return subcategorias
  return [...categorias, ...subcategorias].filter((r) => !r.activa)
}

const base = ({ id, nombre, activa }: Subcategoria) => ({ id, nombre, activa })

const plano = (texto: string) => texto.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase().trim()

/** Categorías cuyo nombre, o el de alguna subcategoría, contiene lo buscado (sin tildes ni mayúsculas). */
export function filtrar(arbol: Categoria[], texto: string) {
  const buscado = plano(texto)
  return arbol.flatMap((categoria) => {
    const coincidencias = buscado ? categoria.subcategorias.filter((s) => plano(s.nombre).includes(buscado)) : []
    const propia = plano(categoria.nombre).includes(buscado)
    return propia || coincidencias.length ? [{ categoria, coincidencias: coincidencias.map((s) => s.nombre) }] : []
  })
}
