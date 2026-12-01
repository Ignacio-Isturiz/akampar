import { useCallback, useEffect, useState } from 'react'

/** Segundos que faltan para poder repetir una acción (p. ej. reenviar el código). */
export function useCuentaAtras(segundosIniciales: number) {
  const [restante, setRestante] = useState(segundosIniciales)

  useEffect(() => {
    if (restante <= 0) return
    const t = setTimeout(() => setRestante((s) => s - 1), 1000)
    return () => clearTimeout(t)
  }, [restante])

  const reiniciar = useCallback(() => setRestante(segundosIniciales), [segundosIniciales])
  return [restante, reiniciar] as const
}
