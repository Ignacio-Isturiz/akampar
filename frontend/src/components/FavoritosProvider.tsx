import { useCallback, useMemo, useState, type ReactNode } from 'react'
import { FavoritosContexto } from '../lib/favoritos'
import { useSesion } from '../lib/sesion'

// Simulación: favoritos por usuario en localStorage. Con backend real: GET/PUT/DELETE
// /favoritos con `api()` y la sesión del usuario; la interfaz de useFavoritos no cambia.
const clave = (usuarioId: string) => `akampar:favoritos:${usuarioId}`

function leer(usuarioId: string | undefined): string[] {
  if (!usuarioId) return []
  try {
    const v: unknown = JSON.parse(localStorage.getItem(clave(usuarioId)) ?? '[]')
    return Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : []
  } catch {
    return []
  }
}

function guardar(usuarioId: string, ids: string[]) {
  try {
    localStorage.setItem(clave(usuarioId), JSON.stringify(ids))
  } catch {
    // Sin almacenamiento: los favoritos duran lo que dure la pestaña.
  }
}

export function FavoritosProvider({ children }: Readonly<{ children: ReactNode }>) {
  const { usuario } = useSesion()
  const usuarioId = usuario?.id
  const [estado, setEstado] = useState(() => ({ de: usuarioId, ids: leer(usuarioId) }))

  // Al cambiar de usuario (iniciar o cerrar sesión) se cargan sus favoritos.
  let ids = estado.ids
  if (estado.de !== usuarioId) {
    ids = leer(usuarioId)
    setEstado({ de: usuarioId, ids })
  }

  const alternar = useCallback(
    (id: string) => {
      if (!usuarioId) return false
      setEstado((prev) => {
        const base = prev.de === usuarioId ? prev.ids : leer(usuarioId)
        const sig = base.includes(id) ? base.filter((x) => x !== id) : [id, ...base]
        guardar(usuarioId, sig)
        return { de: usuarioId, ids: sig }
      })
      return true
    },
    [usuarioId],
  )

  const valor = useMemo(() => ({ ids, esFavorito: (id: string) => ids.includes(id), alternar }), [ids, alternar])
  return <FavoritosContexto.Provider value={valor}>{children}</FavoritosContexto.Provider>
}
