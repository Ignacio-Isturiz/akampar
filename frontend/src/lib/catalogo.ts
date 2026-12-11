/**
 * Categorías que se administran desde el panel. Se guarda la última copia recibida para que
 * «Vender» y «Buscar» sigan funcionando sin conexión.
 */
import { api } from './api'
import { PROHIBIDO } from './prohibido'

export type Atributo = {
  id: string
  nombre: string
  tipo: 'texto' | 'numero' | 'lista' | 'si_no'
  opciones: string[]
  obligatorio: boolean
  /** El panel lo ofrece como filtro en Buscar; si es de texto, al publicar se autocompleta con lo ya usado. */
  filtrable?: boolean
}
export type Subcategoria = { id: string; nombre: string; slug: string; atributos: Atributo[] }
export type Categoria = Subcategoria & { subcategorias: Subcategoria[] }

export type EstadoCatalogo = {
  /** null: todavía no se ha recibido nunca. */
  categorias: Categoria[] | null
  fallo: boolean
}

const CLAVE = 'akampar:catalogo'
/** Una petición colgada (red móvil) no debe bloquear los refrescos siguientes. */
const ESPERA_MS = 15_000

function leer(): Categoria[] | null {
  try {
    const guardado: unknown = JSON.parse(localStorage.getItem(CLAVE) ?? 'null')
    return Array.isArray(guardado) ? (guardado as Categoria[]) : null
  } catch {
    return null
  }
}

function guardar(categorias: Categoria[]) {
  try {
    localStorage.setItem(CLAVE, JSON.stringify(categorias))
  } catch {
    // Sin almacenamiento (modo privado): se vuelve a pedir la próxima vez.
  }
}

let estado: EstadoCatalogo = { categorias: leer(), fallo: false }
let pidiendo: Promise<void> | null = null
const oyentes = new Set<() => void>()

export const estadoCatalogo = () => estado

export function suscribirCatalogo(aviso: () => void): () => void {
  oyentes.add(aviso)
  return () => {
    oyentes.delete(aviso)
  }
}

function publicar(nuevo: EstadoCatalogo) {
  // Sin cambios no se avisa: así un refresco no repinta la pantalla mientras la usan.
  if (JSON.stringify(nuevo) === JSON.stringify(estado)) return
  estado = nuevo
  oyentes.forEach((aviso) => aviso())
}

async function pedir() {
  try {
    const categorias = await api<Categoria[]>('/api/v1/catalogo/categorias', { signal: AbortSignal.timeout(ESPERA_MS) })
    if (!Array.isArray(categorias)) throw new Error('Respuesta inesperada')
    guardar(categorias)
    publicar({ categorias, fallo: false })
  } catch {
    publicar({ categorias: estado.categorias, fallo: true })
  }
}

/** Pide el catálogo; las llamadas simultáneas comparten respuesta y nunca rechaza. */
export function refrescarCatalogo(): Promise<void> {
  pidiendo ??= pedir().finally(() => {
    pidiendo = null
  })
  return pidiendo
}

// ---------- Lo que la persona elige al vender ----------

export type Seleccion = { categoria: string; subcategoria: string; atributos: Record<string, string> }

export function elegida(categorias: Categoria[], { categoria, subcategoria }: Seleccion) {
  const principal = categorias.find((c) => c.slug === categoria)
  const sub = principal?.subcategorias.find((s) => s.slug === subcategoria)
  // Los atributos de la categoría se heredan: primero los generales.
  const atributos = [...(principal?.atributos ?? []), ...(sub?.atributos ?? [])]
  return { principal, sub, atributos }
}

/** El valor escrito, si sigue siendo válido: el panel puede haber cambiado las opciones. */
export function valorDe(atributo: Atributo, atributos: Record<string, string>): string {
  const valor = (atributos[atributo.id] ?? '').trim()
  if (atributo.tipo === 'lista') return atributo.opciones.includes(valor) ? valor : ''
  if (atributo.tipo === 'numero') return /^\d+([.,]\d+)?$/.test(valor) ? valor : ''
  return valor
}

function errorDe(atributo: Atributo, atributos: Record<string, string>): string {
  const valor = valorDe(atributo, atributos)
  if (valor) return PROHIBIDO.test(valor) ? 'Este contenido no está permitido en Akampar' : ''
  if (atributo.tipo === 'numero' && atributos[atributo.id]?.trim()) return 'Escribe solo un número'
  return atributo.obligatorio ? `Completa «${atributo.nombre}»` : ''
}

/** Errores de la selección; las claves de atributos son sus identificadores. */
export function erroresSeleccion(categorias: Categoria[], seleccion: Seleccion) {
  const { principal, sub, atributos } = elegida(categorias, seleccion)
  const errores: { categoria?: string; subcategoria?: string; atributos: Record<string, string> } = { atributos: {} }
  if (!principal) errores.categoria = 'Elige una categoría'
  else if (principal.subcategorias.length && !sub) errores.subcategoria = 'Elige una subcategoría'
  for (const atributo of atributos) {
    const error = errorDe(atributo, seleccion.atributos)
    if (error) errores.atributos[atributo.id] = error
  }
  return errores
}

export const seleccionValida = (categorias: Categoria[], seleccion: Seleccion) => {
  const e = erroresSeleccion(categorias, seleccion)
  return !e.categoria && !e.subcategoria && !Object.keys(e.atributos).length
}

/** Pares nombre y valor ya llenos, para la vista previa. */
export function ficha(categorias: Categoria[], seleccion: Seleccion): [string, string][] {
  return elegida(categorias, seleccion).atributos.flatMap((a) => {
    const valor = valorDe(a, seleccion.atributos)
    return valor ? [[a.nombre, valor] as [string, string]] : []
  })
}
