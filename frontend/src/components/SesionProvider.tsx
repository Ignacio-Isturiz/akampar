import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react'
import type { Usuario } from '../lib/auth'
import { mantenerAlDia } from '../lib/actualizacion'
import { sincronizarPush, soltarPush } from '../lib/push'
import { SesionContexto } from '../lib/sesion'
import { cerrarSesion, comprobarSesion, escucharExpiracion, renovarSesion } from '../lib/sesionApi'
import { borrarZona } from '../lib/zona'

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

export function SesionProvider({ children }: Readonly<{ children: ReactNode }>) {
  const [usuario, setUsuario] = useState<Usuario | null>(leer)
  const [terminada, setTerminada] = useState(false)

  const abrir = useCallback((u: Usuario) => {
    guardar(u)
    setUsuario(u)
    setTerminada(false)
  }, [])

  /** Perfil traído del servidor: solo si la sesión sigue abierta y algo cambió. */
  const actualizar = useCallback((u: Usuario) => {
    setUsuario((actual) => {
      if (!actual || JSON.stringify(actual) === JSON.stringify(u)) return actual
      guardar(u)
      return u
    })
  }, [])

  const olvidar = useCallback(() => {
    guardar(null)
    setUsuario(null)
    soltarPush().catch(() => {})
  }, [])

  const cerrar = useCallback(() => {
    olvidar()
    // La zona dice por dónde se mueve la persona: no se le deja a quien use el teléfono después.
    borrarZona()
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

  // Con sesión abierta se confirma cada tanto: el panel puede suspender o eliminar la cuenta, y el
  // perfil (foto, nombre, ciudad) pudo cambiar en otro dispositivo o pestaña.
  const conSesion = usuario !== null
  useEffect(() => {
    if (!conSesion) return undefined
    const refrescar = () =>
      void comprobarSesion().then((u) => {
        if (u) actualizar(u)
      })
    return mantenerAlDia(refrescar)
  }, [conSesion, actualizar])

  const usuarioId = usuario?.id
  useEffect(() => {
    // Si ya activó las notificaciones en este navegador, se asocian a la sesión actual.
    if (usuarioId) sincronizarPush(usuarioId).catch(() => {})
  }, [usuarioId])

  const valor = useMemo(() => ({ usuario, terminada, abrir, cerrar }), [usuario, terminada, abrir, cerrar])
  return <SesionContexto.Provider value={valor}>{children}</SesionContexto.Provider>
}
