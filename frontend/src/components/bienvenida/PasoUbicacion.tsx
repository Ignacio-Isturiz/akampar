import { useEffect, useRef, useState } from 'react'
import { CIUDADES_PRINCIPALES, enColombia, type LugarConocido } from '../../data/lugares'
import type { Motivo, Posicion } from '../../lib/posicion'
import { nombrarPunto } from '../../lib/ubicacion'
import { elegirZona } from '../../lib/zona'
import { IconPin } from '../Icons'
import { BotonUbicarme } from '../ubicacion/BotonUbicarme'

type Resultado = { lugar: string } | { aviso: string } | null

/**
 * Permiso de ubicación y detección. Antes del diálogo del sistema solo hay «Continuar», sin botón
 * para evitarlo (Apple 5.1.1(iv)); si la persona dice que no, elige su ciudad y la app sigue igual.
 */
export function PasoUbicacion({ alSeguir }: { alSeguir: () => void }) {
  const [resultado, setResultado] = useState<Resultado>(null)
  const [pidiendo, setPidiendo] = useState(false)
  const seguir = useRef<HTMLButtonElement>(null)

  // El botón «Continuar» desaparece al responder: el foco pasa al que lo reemplaza.
  useEffect(() => {
    if (resultado) seguir.current?.focus()
  }, [resultado])

  // Un navegador puede dejar el diálogo sin responder: al rato se ofrece elegir ciudad.
  useEffect(() => {
    if (!pidiendo || resultado) return
    const espera = setTimeout(() => setResultado({ aviso: 'No pudimos ubicarte. Elige tu ciudad.' }), 20_000)
    return () => clearTimeout(espera)
  }, [pidiendo, resultado])

  const ubicado = async (p: Posicion) => {
    if (!enColombia(p)) return setResultado({ aviso: 'AKAMPAR funciona en Colombia. Elige dónde quieres mirar.' })
    const fijar = (nombre: string) => {
      elegirZona({ lat: p.lat, lon: p.lon, nombre, origen: 'gps' })
      setResultado({ lugar: nombre })
    }
    fijar('Mi ubicación')
    const lugar = await nombrarPunto(p).catch(() => null) // sin conexión se queda sin nombre
    if (lugar) fijar([lugar.barrio, lugar.municipio].filter(Boolean).join(', '))
  }

  const fallar = (motivo: Motivo) =>
    setResultado({
      aviso: motivo === 'negado' ? 'Sin problema: elige tu ciudad.' : 'No pudimos ubicarte. Elige tu ciudad.',
    })

  const elegir = (l: LugarConocido) => {
    elegirZona({ lat: l.lat, lon: l.lon, nombre: l.nombre, origen: 'lugar' })
    alSeguir()
  }

  return (
    <>
      <div className="bienvenida__paso">
        <IconPin className="bienvenida__icono" />
        <h2>{resultado && 'lugar' in resultado ? '¡Listo!' : 'Artículos cerca de ti'}</h2>
        <p role="status">
          {!resultado && 'Detectamos dónde estás para mostrarte lo que hay a máximo 5 km. Nadie más ve tu punto exacto.'}
          {resultado && ('lugar' in resultado ? `Estás cerca de: ${resultado.lugar}` : resultado.aviso)}
        </p>
        {resultado && 'aviso' in resultado && (
          <ul className="chips-lugar" aria-label="Ciudades principales">
            {CIUDADES_PRINCIPALES.map((l) => (
              <li key={l.nombre}>
                <button type="button" onClick={() => elegir(l)}>
                  {l.nombre}
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
      <div className="bienvenida__abajo">
        {resultado ? (
          <button ref={seguir} type="button" className="btn bienvenida__seguir" onClick={alSeguir}>
            {'lugar' in resultado ? 'Seguir' : 'Ahora no'}
          </button>
        ) : (
          <div className="bienvenida__seguir" onClickCapture={() => setPidiendo(true)}>
            <BotonUbicarme texto="Continuar" className="btn" alUbicar={(p) => void ubicado(p)} alFallar={fallar} />
          </div>
        )}
      </div>
    </>
  )
}
