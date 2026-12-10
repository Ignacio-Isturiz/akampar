import { useEffect, useState } from 'react'
import { mantenerAlDia } from '../lib/actualizacion'
import { alCambiarAvisos, alLlegarAviso, contarSinLeer } from '../lib/avisos'
import { useSesion } from '../lib/sesion'

/** Cuántas notificaciones sin leer tiene quien entró; 0 sin sesión o sin conexión. */
export function useSinLeer(): number {
  const id = useSesion().usuario?.id
  const [estado, setEstado] = useState({ de: '', total: 0 })

  useEffect(() => {
    if (!id) return undefined
    let vigente = true
    const refrescar = () =>
      void contarSinLeer().then(
        (total) => vigente && setEstado({ de: id, total }),
        () => {},
      )
    refrescar()
    const dejar = [mantenerAlDia(refrescar), alCambiarAvisos(refrescar), alLlegarAviso(refrescar)]
    return () => {
      vigente = false
      dejar.forEach((soltar) => soltar())
    }
  }, [id])

  return id && estado.de === id ? estado.total : 0
}
