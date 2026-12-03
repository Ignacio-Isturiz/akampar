import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react'
import type { Usuario } from '../lib/auth'
import { mantenerAlDia } from '../lib/actualizacion'
import { SesionContexto } from '../lib/sesion'
import { cerrarSesion, comprobarSesion, escucharExpiracion, renovarSesion } from '../lib/sesionApi'

// Solo se guarda el perfil, para pintar la app al abrirla (también sin conexión). Los tokens
// no pasan por localStorage: ver `lib/sesionApi.ts`.
const CLAVE = 'akampar:sesion'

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
    // Sin almacenamiento (modo privado): el perfil dura lo que dure la pestaña.
  }
}

export function SesionProvider({ children }: { children: ReactNode }) {
  const [usuario, setUsuario] = useState<Usuario | null>(leer)
  const [terminada, setTerminada] = useState(false)

  const abrir = useCallback((u: Usuario) => {
    guardar(u)
    setUsuario(u)
    setTerminada(false)
  }, [])

  const olvidar = useCallback(() => {
    guardar(null)
    setUsuario(null)
  }, [])

  const cerrar = useCallback(() => {
    olvidar()
    // Sin conexión no se puede avisar al servidor; la sesión local ya quedó cerrada.
    cerrarSesion().catch(() => {})
  }, [olvidar])

  // Al abrir la app se confirma con el servidor que la sesión guardada sigue viva.
  useEffect(() => {
    const dejar = escucharExpiracion(() => {
      olvidar()
      setTerminada(true)
    })
    if (leer()) {
      renovarSesion()
        .then((u) => {
          if (u) abrir(u) // si terminó, ya avisó `escucharExpiracion`
        })
        .catch(() => {})
    }
    return dejar
  }, [abrir, olvidar])

  // Con sesión abierta se confirma cada tanto: el panel puede suspender o eliminar la cuenta.
  const conSesion = usuario !== null
  useEffect(() => (conSesion ? mantenerAlDia(() => void comprobarSesion()) : undefined), [conSesion])

  const valor = useMemo(() => ({ usuario, terminada, abrir, cerrar }), [usuario, terminada, abrir, cerrar])
  return <SesionContexto.Provider value={valor}>{children}</SesionContexto.Provider>
}
