import { useCallback, useEffect, useRef, useState } from 'react'
import { mantenerAlDia } from '../lib/actualizacion'
import { alLlegarAviso } from '../lib/avisos'

type Estado<T> = { clave: string; datos?: T; error?: unknown }

/**
 * Datos que cambian solos (un chat): los pide al montar, cada `cadaMs` con la pantalla a la vista,
 * al volver a la app y cuando llega un push. Un fallo al refrescar conserva lo que ya se veía.
 * Con `clave` vacía no pide nada.
 */
export function useEnVivo<T>(cargar: () => Promise<T>, clave: string, cadaMs: number) {
  const [estado, setEstado] = useState<Estado<T>>({ clave: '' })
  const pedir = useRef(cargar)
  const turno = useRef(0)
  const aplicado = useRef(0)
  useEffect(() => {
    pedir.current = cargar
  })

  const refrescar = useCallback(async () => {
    if (!clave) return
    const mio = ++turno.current
    // Cuenta toda respuesta más nueva que la ya mostrada. Exigir que sea la última dejaría el chat sin
    // cargar con una red más lenta que el intervalo.
    const llegaATiempo = () => {
      if (mio <= aplicado.current) return false
      aplicado.current = mio
      return true
    }
    try {
      const datos = await pedir.current()
      if (llegaATiempo()) setEstado({ clave, datos })
    } catch (error) {
      if (llegaATiempo()) setEstado((e) => (e.clave === clave && e.datos !== undefined ? e : { clave, error }))
    }
  }, [clave])

  /** Lo que aún venga de camino ya no cuenta. */
  const descartar = useCallback(() => {
    aplicado.current = ++turno.current
  }, [])

  useEffect(() => {
    void refrescar()
    const alDia = () => void refrescar()
    const dejar = [mantenerAlDia(alDia, cadaMs), alLlegarAviso(alDia)]
    return () => {
      descartar()
      dejar.forEach((soltar) => soltar())
    }
  }, [refrescar, descartar, cadaMs])

  const listo = estado.clave === clave
  return {
    datos: listo ? (estado.datos ?? null) : null,
    cargando: Boolean(clave) && !listo,
    error: listo ? estado.error : undefined,
    refrescar,
  }
}
