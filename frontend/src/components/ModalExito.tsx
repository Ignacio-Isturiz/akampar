import { useEffect, useState, useSyncExternalStore } from 'react'
import { alCambiarExito, cerrarExito, exitoActual, GIRO_MS, VISIBLE_MS, type Exito } from '../lib/exito'
import { Animado } from './Animado'
import { HojaModal } from './HojaModal'
import { IconCheck } from './Icons'

export function ModalExito() {
  const exito = useSyncExternalStore(alCambiarExito, exitoActual)
  // A cuál ya se le hizo el chulo: uno nuevo vuelve a empezar girando.
  const [marcado, setMarcado] = useState<Exito | null>(null)

  useEffect(() => {
    if (exito?.fase !== 'listo') return
    const chulo = window.setTimeout(() => setMarcado(exito), GIRO_MS)
    const fin = window.setTimeout(cerrarExito, GIRO_MS + (exito.texto ? VISIBLE_MS.conTexto : VISIBLE_MS.corto))
    return () => {
      window.clearTimeout(chulo)
      window.clearTimeout(fin)
    }
  }, [exito])

  if (!exito) return null
  const listo = exito === marcado
  // Mientras carga no se puede cerrar; ya listo, basta tocar fuera, «atrás» o Escape.
  const cerrar = () => {
    if (listo) cerrarExito()
  }

  return (
    <HojaModal tituloId="exito-titulo" alCerrar={cerrar} clase="exito-modal">
      <span className={listo ? 'exito-modal__marca exito-modal__marca--lista' : 'exito-modal__marca'} aria-hidden>
        {listo ? <IconCheck /> : <span className="girando" />}
      </span>
      <output className="exito-modal__texto">
        <strong id="exito-titulo">
          <Animado>{exito.titulo}</Animado>
        </strong>
        {exito.texto && <span>{exito.texto}</span>}
      </output>
    </HojaModal>
  )
}
