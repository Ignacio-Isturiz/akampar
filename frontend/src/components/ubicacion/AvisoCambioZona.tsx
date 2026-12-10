import { useEffect, useState } from 'react'
import { revisarZona } from '../../lib/cambioZona'
import type { Posicion } from '../../lib/posicion'
import { elegirZona, posponerAviso, useZona } from '../../lib/zona'

/** «Estás lejos de tu zona»: se ofrece cambiar, nunca se cambia solo. */
export function AvisoCambioZona() {
  const { propia, explorando } = useZona()
  const [posicion, setPosicion] = useState<Posicion | null>(null)

  useEffect(() => {
    let vigente = true
    void revisarZona().then((p) => vigente && setPosicion(p))
    return () => {
      vigente = false
    }
  }, [])

  if (!posicion || !propia || explorando) return null
  const cerrar = () => setPosicion(null)
  return (
    <div className="aviso-explorando" role="status">
      <span>Estás lejos de {propia.nombre === 'Mi ubicación' ? 'tu zona anterior' : propia.nombre}</span>
      <button
        type="button"
        onClick={() => {
          elegirZona({ lat: posicion.lat, lon: posicion.lon, nombre: 'Mi ubicación', origen: 'gps' })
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
