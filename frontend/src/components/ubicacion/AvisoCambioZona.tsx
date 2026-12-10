import { useEffect, useState } from 'react'
import { revisarZona } from '../../lib/cambioZona'
import type { Posicion } from '../../lib/posicion'
import { posponerAviso, useZona } from '../../lib/zona'
import { usarPosicion } from '../../lib/zonaGps'

/** «Estás lejos de tu zona»: se ofrece cambiar, nunca se cambia solo. */
export function AvisoCambioZona() {
  const { propia } = useZona()
  const [posicion, setPosicion] = useState<Posicion | null>(null)

  useEffect(() => {
    let vigente = true
    void revisarZona().then((p) => vigente && setPosicion(p))
    return () => {
      vigente = false
    }
  }, [])

  if (!posicion || !propia) return null
  const cerrar = () => setPosicion(null)
  return (
    <div className="aviso-explorando" role="status">
      <span>Estás lejos de {propia.nombre}</span>
      <button
        type="button"
        onClick={() => {
          void usarPosicion(posicion)
          cerrar()
        }}
      >
        Ver aquí
      </button>
      <button
        type="button"
        onClick={() => {
          posponerAviso()
          cerrar()
        }}
      >
        Seguir allí
      </button>
    </div>
  )
}
