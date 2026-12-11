import { Animado } from '../Animado'
import { useEffect, useEffectEvent, useRef, useState } from 'react'
import { hayBotonPreciso, ubicarme, type Motivo, type Posicion, ErrorPosicion } from '../../lib/posicion'
import { IconPin } from '../Icons'

// Lo que avisa el botón de ubicación de Android (`@capacitor/geolocation`).
type Ubicado = CustomEvent<{ coords: { latitude: number; longitude: number; accuracy: number } }>
type Permiso = CustomEvent<{ granted: boolean }>

type Props = {
  texto: string
  alUbicar: (posicion: Posicion) => void
  alFallar: (motivo: Motivo) => void
  /** Cuando importa la calle (mi dirección o la de un artículo): en Android, el botón de ubicación precisa del sistema. */
  precisa?: boolean
  className?: string
}

/** «Usar mi ubicación». El permiso se pide al tocarlo, nunca antes. */
export function BotonUbicarme({ texto, alUbicar, alFallar, precisa, className = 'btn btn--contorno' }: Readonly<Props>) {
  const [buscando, setBuscando] = useState(false)
  const [delSistema, setDelSistema] = useState(false)

  useEffect(() => {
    let vigente = true
    if (precisa) void hayBotonPreciso().then((hay) => vigente && setDelSistema(hay))
    return () => {
      vigente = false
    }
  }, [precisa])

  const tocar = async () => {
    setBuscando(true)
    try {
      alUbicar(await ubicarme(precisa))
    } catch (error) {
      alFallar(error instanceof ErrorPosicion ? error.motivo : 'sin_senal')
    } finally {
      setBuscando(false)
    }
  }

  if (delSistema) {
    return (
      <>
        <BotonDelSistema
          alUbicar={alUbicar}
          alFallar={alFallar}
          alBuscar={setBuscando}
          alNoDibujarse={() => setDelSistema(false)}
        />
        {/* Android puede ocultar su botón sin avisar: siempre queda otra forma de ubicarse. */}
        <button type="button" className="boton-sistema__otro" disabled={buscando} onClick={() => void tocar()}>
          <Animado>{buscando ? 'Buscándote…' : 'Usar ubicación aproximada'}</Animado>
        </button>
      </>
    )
  }
  return (
    <button type="button" className={className} disabled={buscando} onClick={() => void tocar()}>
      <IconPin className={buscando ? 'saltando' : undefined} /> <Animado>{buscando ? 'Buscándote…' : texto}</Animado>
    </button>
  )
}

/** El botón que dibuja Android: da la ubicación precisa solo para esta vez, sin pedir el permiso amplio. */
function BotonDelSistema({
  alUbicar,
  alFallar,
  alBuscar,
  alNoDibujarse,
}: Pick<Props, 'alUbicar' | 'alFallar'> & { alBuscar: (buscando: boolean) => void; alNoDibujarse: () => void }) {
  const caja = useRef<HTMLDivElement>(null)
  const ubicado = useEffectEvent((e: Ubicado) => {
    const { latitude, longitude, accuracy } = e.detail.coords
    alBuscar(false)
    alUbicar({ lat: latitude, lon: longitude, precisionM: accuracy })
  })
  const permiso = useEffectEvent((e: Permiso) => {
    alBuscar(e.detail.granted)
    if (!e.detail.granted) alFallar('negado')
  })
  const fallo = useEffectEvent(() => {
    alBuscar(false)
    alFallar('sin_senal')
  })
  const sinDibujo = useEffectEvent(() => alNoDibujarse())

  useEffect(() => {
    const boton = document.createElement('os-location-button')
    boton.addEventListener('location-position', ubicado as EventListener)
    boton.addEventListener('location-grant', permiso as EventListener)
    boton.addEventListener('location-error', fallo)
    boton.addEventListener('nativeislanderror', sinDibujo)
    caja.current?.appendChild(boton)
    return () => boton.remove()
  }, [])

  return <div ref={caja} className="boton-sistema" />
}
