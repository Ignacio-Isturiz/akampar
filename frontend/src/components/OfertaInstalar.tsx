import { useEffect, useRef, useState } from 'react'
import { useSearchParams } from 'react-router'
import { useEvento } from '../hooks/useEvento'
import { alCambiarInstalacion, estaInstalada, instalar, pidioInstalar, posponerFranja, sePuedeInstalar } from '../lib/instalacion'
import { Logo } from './Logo'

/**
 * Al llegar desde el botón «Instalar» de la landing (`?instalar=1`): un solo botón que abre el
 * diálogo nativo de instalación (Chrome y Edge). Donde el navegador no lo permite (iPhone), no sale.
 */
export function OfertaInstalar() {
  const [params, setParams] = useSearchParams()
  const pedido = pidioInstalar(`?${params}`)
  const [disponible, setDisponible] = useState(sePuedeInstalar)

  const boton = useRef<HTMLButtonElement>(null)
  const dialogo = useRef<HTMLDialogElement>(null)
  const visible = pedido && disponible && !estaInstalada()

  useEffect(() => alCambiarInstalacion(() => setDisponible(sePuedeInstalar())), [])
  useEffect(() => {
    if (visible) boton.current?.focus()
  }, [visible])

  const cerrar = () => {
    posponerFranja() // quien dice que no aquí no debe ver enseguida la franja
    const siguientes = new URLSearchParams(params)
    siguientes.delete('instalar')
    setParams(siguientes, { replace: true })
  }
  useEvento(dialogo, 'keydown', (e) => e.key === 'Escape' && cerrar())

  if (!visible) return null

  const aceptar = async () => {
    await instalar()
    cerrar()
  }

  return (
    <dialog ref={dialogo} className="oferta-instalar" open aria-modal="true" aria-labelledby="oferta-instalar-titulo">
      <div className="oferta-instalar__hoja">
        <Logo />
        <h2 id="oferta-instalar-titulo">Instala Akampar</h2>
        <button ref={boton} type="button" className="btn oferta-instalar__boton" onClick={aceptar}>
          Instalar
        </button>
        <button type="button" className="oferta-instalar__luego" onClick={cerrar}>
          Ahora no
        </button>
      </div>
    </dialog>
  )
}
