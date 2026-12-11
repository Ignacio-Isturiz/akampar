import { useEffect, useEffectEvent, useId } from 'react'
import { leerEnWeb } from '../../lib/escaner'
import { HojaModal } from '../HojaModal'

type Props = { alLeer: (texto: string) => void; alFallar: () => void; alCerrar: () => void }

/** La cámara en una hoja de la app. Al cerrarse (o salir de la pantalla) se apaga. */
export function EscanerWeb({ alLeer, alFallar, alCerrar }: Readonly<Props>) {
  const ids = useId()
  const leer = useEffectEvent(alLeer)
  const fallar = useEffectEvent(alFallar)

  useEffect(
    () =>
      leerEnWeb(
        `${ids}-visor`,
        (texto) => leer(texto),
        () => fallar(),
      ),
    [ids],
  )

  return (
    <HojaModal tituloId={`${ids}-titulo`} alCerrar={alCerrar}>
      <div className="chat-hoja">
        <h2 id={`${ids}-titulo`}>Escanear código</h2>
        <p>Apunta al código de quien vende.</p>
        <div id={`${ids}-visor`} className="chat-visor" />
        <button type="button" className="btn btn--contorno" data-foco onClick={alCerrar}>
          Cancelar
        </button>
      </div>
    </HojaModal>
  )
}
