import { useEffect, useRef, useState } from 'react'
import { enColombia } from '../../data/lugares'
import type { Motivo, Posicion } from '../../lib/posicion'
import { usarPosicion } from '../../lib/zonaGps'
import { IconPin } from '../Icons'
import { BotonUbicarme } from '../ubicacion/BotonUbicarme'

const A_MANO = 'Enseguida puedes escribir tu dirección o marcarla en el mapa.'
const SIN_UBICAR = `No pudimos ubicarte. ${A_MANO}`

type Resultado = { lugar: string } | { aviso: string } | null

/**
 * Permiso de ubicación y detección. Antes del diálogo del sistema solo hay «Continuar», sin botón
 * para evitarlo (Apple 5.1.1(iv)); si la persona dice que no, después
 * escribe su dirección o la marca en el mapa.
 */
export function PasoUbicacion({ alSeguir }: Readonly<{ alSeguir: () => void }>) {
  const [resultado, setResultado] = useState<Resultado>(null)
  const [pidiendo, setPidiendo] = useState(false)
  const seguir = useRef<HTMLButtonElement>(null)

  // El botón «Continuar» desaparece al responder: el foco pasa al que lo reemplaza.
  useEffect(() => {
    if (resultado) seguir.current?.focus()
  }, [resultado])

  // Un navegador puede dejar el diálogo sin responder: al rato se puede seguir.
  useEffect(() => {
    if (!pidiendo || resultado) return
    const espera = setTimeout(() => setResultado({ aviso: SIN_UBICAR }), 20_000)
    return () => clearTimeout(espera)
  }, [pidiendo, resultado])

  const ubicado = async (p: Posicion) => {
    if (!enColombia(p)) return setResultado({ aviso: `AKAMPAR funciona en Colombia. ${A_MANO}` })
    await usarPosicion(p, (lugar) => setResultado({ lugar }))
  }

  const fallar = (motivo: Motivo) =>
    setResultado({
      aviso: motivo === 'negado' ? `Sin problema. ${A_MANO}` : SIN_UBICAR,
    })

  return (
    <>
      <div className="bienvenida__paso">
        <IconPin className="bienvenida__icono" />
        <h2>{resultado && 'lugar' in resultado ? '¡Listo!' : 'Artículos cerca de ti'}</h2>
        <p>
          <output>
            {!resultado && 'Detectamos dónde estás para mostrarte lo que está cerca. Nadie más ve tu punto exacto.'}
            {resultado && ('lugar' in resultado ? `Estás cerca de: ${resultado.lugar}` : resultado.aviso)}
          </output>
        </p>
      </div>
      <div className="bienvenida__abajo">
        {resultado ? (
          <button ref={seguir} type="button" className="btn bienvenida__seguir" onClick={alSeguir}>
            Seguir
          </button>
        ) : (
          <div className="bienvenida__seguir" onClickCapture={() => setPidiendo(true)}>
            <BotonUbicarme precisa texto="Continuar" className="btn" alUbicar={(p) => void ubicado(p)} alFallar={fallar} />
          </div>
        )}
      </div>
    </>
  )
}
