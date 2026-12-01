import { useCallback, useMemo, useState, type ReactNode } from 'react'
import type { Usuario } from '../lib/auth'
import { SesionContexto } from '../lib/sesion'

// Simulación: el usuario se guarda en localStorage para sobrevivir recargas.
// Con backend real: web → cookie httpOnly (nada sensible en JS); app nativa → token en
// almacenamiento seguro del sistema (Keychain / Keystore), no en localStorage.
const CLAVE = 'akampar:sesion-simulada'

function leer(): Usuario | null {
  try {
    const guardado = localStorage.getItem(CLAVE)
    return guardado ? (JSON.parse(guardado) as Usuario) : null
  } catch {
    return null
  }
}

function guardar(usuario: Usuario | null) {
  try {
    if (usuario) localStorage.setItem(CLAVE, JSON.stringify(usuario))
    else localStorage.removeItem(CLAVE)
  } catch {
    // Sin almacenamiento (modo privado): la sesión dura lo que dure la pestaña.
  }
}

export function SesionProvider({ children }: { children: ReactNode }) {
  const [usuario, setUsuario] = useState<Usuario | null>(leer)

  const abrir = useCallback((u: Usuario) => {
    guardar(u)
    setUsuario(u)
  }, [])

  const cerrar = useCallback(() => {
    guardar(null)
    setUsuario(null)
  }, [])

  const valor = useMemo(() => ({ usuario, abrir, cerrar }), [usuario, abrir, cerrar])
  return <SesionContexto.Provider value={valor}>{children}</SesionContexto.Provider>
}
