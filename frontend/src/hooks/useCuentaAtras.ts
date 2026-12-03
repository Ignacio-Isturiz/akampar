import { useCallback, useEffect, useState } from 'react'

/**
 * Segundos que faltan para poder repetir una acción (p. ej. reenviar el código).
 * Se calcula contra una hora límite: en móvil los temporizadores se congelan mientras el
 * usuario está en otra app (la de correo, justamente).
 */
export function useCuentaAtras(segundosIniciales: number) {
  const nuevoLimite = useCallback(() => Date.now() + segundosIniciales * 1000, [segundosIniciales])
  const [limite, setLimite] = useState(nuevoLimite)
  const [ahora, setAhora] = useState(Date.now)
  const restante = Math.max(0, Math.ceil((limite - ahora) / 1000))

  useEffect(() => {
    if (restante <= 0) return
    const t = setTimeout(() => setAhora(Date.now()), 1000)
    return () => clearTimeout(t)
  }, [restante, ahora])

  const reiniciar = useCallback(() => {
    setAhora(Date.now())
    setLimite(nuevoLimite())
  }, [nuevoLimite])
  return [restante, reiniciar] as const
}
