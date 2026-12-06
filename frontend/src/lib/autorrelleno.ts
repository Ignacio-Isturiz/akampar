import type { Categoria } from './catalogo'
import type { Sugerencia } from './publicaciones'

export type Campos = { titulo: string; descripcion: string; categoria: string; subcategoria: string }

export type Aplicacion = {
  /** Solo los campos que estaban vacíos: lo que la persona ya escribió o eligió no se pisa. */
  cambios: Partial<Campos>
  mensaje: string
}

/**
 * Convierte la sugerencia de la IA en cambios para el borrador. Nunca sobrescribe lo que la persona ya
 * puso, y descarta categorías que ya no estén en el catálogo cargado.
 */
export function aplicarSugerencia(actual: Campos, sugerencia: Sugerencia, categorias: Categoria[]): Aplicacion {
  const cambios: Partial<Campos> = {}
  const titulo = sugerencia.titulo.trim()
  const descripcion = sugerencia.descripcion.trim()
  if (titulo && !actual.titulo.trim()) cambios.titulo = titulo
  if (descripcion && !actual.descripcion.trim()) cambios.descripcion = descripcion
  const principal = categorias.find((c) => c.slug === sugerencia.categoria)
  if (principal && !actual.categoria) {
    cambios.categoria = principal.slug
    cambios.subcategoria = principal.subcategorias.some((s) => s.slug === sugerencia.subcategoria) ? (sugerencia.subcategoria ?? '') : ''
  }
  if (!titulo && !descripcion && !principal) {
    return { cambios, mensaje: 'No reconocimos un artículo en las fotos. Completa los datos a mano.' }
  }
  if (Object.keys(cambios).length === 0) {
    return { cambios, mensaje: 'Ya tenías esos datos completos, así que no los cambiamos.' }
  }
  return { cambios, mensaje: 'Listo. Revisa lo que propusimos y corrígelo si hace falta.' }
}
