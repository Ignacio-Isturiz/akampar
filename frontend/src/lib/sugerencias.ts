/** Qué ofrece el buscador mientras se escribe y a dónde lleva cada opción. */
import type { Sugerencias } from './publicaciones'

export type OpcionSugerida =
  | { tipo: 'correccion'; id: string; texto: string; destino: string }
  | { tipo: 'busqueda'; id: string; texto: string; destino: string }
  | { tipo: 'categoria'; id: string; texto: string; destino: string }
  | { tipo: 'publicacion'; id: string; texto: string; destino: string; precio: number; foto: string | null }

/** Mínimo de letras para empezar a sugerir. */
export const MIN_LETRAS = 2
/** Pausa tras la última tecla antes de preguntar al servidor. */
export const PAUSA_MS = 220

export const destinoDeBusqueda = (q: string) => (q.trim() ? `/buscar?q=${encodeURIComponent(q.trim())}` : '/buscar')

function destinoDeCategoria(categoria: string, subcategoria: string | null) {
  const p = new URLSearchParams({ categoria })
  if (subcategoria) p.set('subcategoria', subcategoria)
  return `/buscar?${p}`
}

/** Todas las opciones en el orden en que se recorren con las flechas: corrección, búsquedas, categorías y artículos. */
export function opcionesDe(s: Sugerencias | null): OpcionSugerida[] {
  if (!s) return []
  return [
    ...(s.correccion ? [{ tipo: 'correccion' as const, id: 'sug-correccion', texto: s.correccion, destino: destinoDeBusqueda(s.correccion) }] : []),
    ...s.busquedas.map((b, i) => ({ tipo: 'busqueda' as const, id: `sug-b-${i}`, texto: b, destino: destinoDeBusqueda(b) })),
    ...s.categorias.map((c, i) => ({
      tipo: 'categoria' as const,
      id: `sug-c-${i}`,
      texto: c.ruta,
      destino: destinoDeCategoria(c.categoria, c.subcategoria),
    })),
    ...s.publicaciones.map((p) => ({
      tipo: 'publicacion' as const,
      id: `sug-p-${p.id}`,
      texto: p.titulo,
      destino: `/publicacion/${encodeURIComponent(p.id)}`,
      precio: p.precio,
      foto: p.foto,
    })),
  ]
}

/** Divide una sugerencia en lo ya escrito y lo que completa, para resaltar lo nuevo. */
export function partesResaltadas(sugerencia: string, escrito: string): [string, string] {
  const base = escrito.trim().toLocaleLowerCase('es')
  const comun = sugerencia.toLocaleLowerCase('es').startsWith(base) ? base.length : 0
  return [sugerencia.slice(0, comun), sugerencia.slice(comun)]
}

/** Siguiente opción activa con las flechas: da la vuelta y -1 vuelve al campo de texto. */
export function mover(actual: number, total: number, paso: 1 | -1): number {
  if (!total) return -1
  const siguiente = actual + paso
  if (siguiente >= total) return -1
  if (siguiente < -1) return total - 1
  return siguiente
}
