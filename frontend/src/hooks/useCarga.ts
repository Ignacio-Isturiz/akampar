import { useEffect, useRef, useState } from 'react'

type Estado<T> = { clave: string; datos?: T; fallo?: boolean; error?: unknown }

/**
 * Pide datos al montar y cada vez que cambia `clave`. Ignora respuestas viejas (si la persona
 * cambió de filtro antes de que llegaran) y nunca lanza: el fallo se informa para mostrarlo.
 */
export function useCarga<T>(cargar: () => Promise<T>, clave: string) {
  const [intento, setIntento] = useState(0)
  const [estado, setEstado] = useState<Estado<T>>({ clave: '' })
  const pedir = useRef(cargar)
  useEffect(() => {
    pedir.current = cargar
  })
  const actual = `${clave}#${intento}`

  useEffect(() => {
    let vigente = true
    pedir.current().then(
      (datos) => vigente && setEstado({ clave: actual, datos }),
      (error: unknown) => vigente && setEstado({ clave: actual, fallo: true, error }),
    )
    return () => {
      vigente = false
    }
  }, [actual])

  const listo = estado.clave === actual
  return {
    datos: listo ? (estado.datos ?? null) : null,
    cargando: !listo,
    fallo: listo && Boolean(estado.fallo),
    /** Qué falló, para distinguir «no existe» (404) de «sin conexión». */
    error: listo ? estado.error : undefined,
    reintentar: () => setIntento((n) => n + 1),
  }
}
