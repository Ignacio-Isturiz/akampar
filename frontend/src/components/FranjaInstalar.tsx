import { useSyncExternalStore } from 'react'
import { useSearchParams } from 'react-router'
import {
  alCambiarInstalacion,
  esMovil,
  estaInstalada,
  franjaPospuesta,
  instalar,
  pidioInstalar,
  posponerFranja,
  seAgregaDesdeCompartir,
  sePuedeInstalar,
} from '../lib/instalacion'

/**
 * Quien entra desde el navegador del celular o tablet ve una franja para instalar la app. En Android
 * abre el diálogo nativo; en iPhone, que no deja instalar con un botón, dice cómo agregarla.
 */
export function FranjaInstalar() {
  const [params, setParams] = useSearchParams()
  const instalable = useSyncExternalStore(alCambiarInstalacion, sePuedeInstalar)
  const pospuesta = useSyncExternalStore(alCambiarInstalacion, franjaPospuesta)

  const compartir = seAgregaDesdeCompartir()
  const pedido = pidioInstalar(`?${params}`) // llega desde el botón «Instalar» de la landing
  // Con el pedido, donde se puede instalar ya sale OfertaInstalar; en iPhone se muestra aunque la hubiera cerrado.
  const toca = compartir ? pedido || !pospuesta : instalable && !pedido && !pospuesta
  if (!toca || !esMovil() || estaInstalada()) return null

  const cerrar = () => {
    posponerFranja()
    if (!pedido) return
    const siguientes = new URLSearchParams(params)
    siguientes.delete('instalar')
    setParams(siguientes, { replace: true })
  }
  const aceptar = async () => {
    if (!(await instalar())) posponerFranja()
  }

  return (
    <aside className="franja-instalar" aria-label="Instalar Akampar">
      <p className="franja-instalar__texto">
        <strong>Instala Akampar</strong>
        {compartir ? 'Toca Compartir y luego «Agregar a inicio».' : 'Tenla a la mano en tu celular.'}
      </p>
      {!compartir && (
        <button type="button" className="btn" onClick={() => void aceptar()}>
          Instalar
        </button>
      )}
      <button type="button" className="franja-instalar__cerrar" aria-label="Cerrar" onClick={cerrar}>
        ×
      </button>
    </aside>
  )
}
