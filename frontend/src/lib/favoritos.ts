import { createContext, useContext } from 'react'

export type Favoritos = {
  /** Ids de publicaciones guardadas, la más reciente primero. */
  ids: string[]
  esFavorito: (id: string) => boolean
  /** Guarda o quita. Sin sesión devuelve false y no cambia nada (el llamador manda a ingresar). */
  alternar: (id: string) => boolean
}

export const FavoritosContexto = createContext<Favoritos | null>(null)

export function useFavoritos(): Favoritos {
  const f = useContext(FavoritosContexto)
  if (!f) throw new Error('useFavoritos debe usarse dentro de <FavoritosProvider>')
  return f
}

/** Borra los favoritos guardados en el dispositivo de un usuario (al eliminar su cuenta). */
export function borrarFavoritosLocales(usuarioId: string) {
  try {
    localStorage.removeItem(`akampar:favoritos:${usuarioId}`)
  } catch {
    // Sin almacenamiento: no hay nada que borrar.
  }
}
