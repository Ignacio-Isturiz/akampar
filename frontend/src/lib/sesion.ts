import { createContext, useContext } from 'react'
import type { Usuario } from './auth'

export type Sesion = {
  usuario: Usuario | null
  /** El servidor dio la sesión por terminada: se explica al pedir que vuelva a entrar. */
  terminada?: boolean
  /** Guarda la sesión tras iniciar sesión, verificar el correo o entrar con Google/Apple. */
  abrir: (usuario: Usuario) => void
  cerrar: () => void
}

export const SesionContexto = createContext<Sesion | null>(null)

export function useSesion(): Sesion {
  const sesion = useContext(SesionContexto)
  if (!sesion) throw new Error('useSesion debe usarse dentro de <SesionProvider>')
  return sesion
}
