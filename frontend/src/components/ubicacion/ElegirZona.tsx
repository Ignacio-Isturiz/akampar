import { useId, useState, type FormEvent } from 'react'
import { CIUDADES_PRINCIPALES, DESTINOS, enColombia, lugaresConocidos, type LugarConocido } from '../../data/lugares'
import { comoActivarUbicacion, type Motivo } from '../../lib/posicion'
import { buscarLugares } from '../../lib/ubicacion'
import { elegirRadio, elegirZona, explorar, RADIOS, useZona } from '../../lib/zona'
import { HojaModal } from '../HojaModal'
import { IconClose, IconSearch } from '../Icons'
import { BotonUbicarme } from './BotonUbicarme'

type Props = {
  /** `explorar`: mirar otro lugar sin cambiar la zona propia. */
  modo: 'zona' | 'explorar'
  alCerrar: () => void
}

export function ElegirZona({ modo, alCerrar }: Props) {
  const ids = useId()
  const { radio } = useZona()
  const [texto, setTexto] = useState('')
  const [hallados, setHallados] = useState<LugarConocido[] | null>(null)
  const [aviso, setAviso] = useState('')
  const [buscando, setBuscando] = useState(false)
  const conocidos = hallados ?? lugaresConocidos(texto)
  const sugeridos = modo === 'explorar' ? [...DESTINOS, ...CIUDADES_PRINCIPALES.slice(0, 4)] : CIUDADES_PRINCIPALES

  const elegir = (lugar: LugarConocido) => {
    if (modo === 'explorar') explorar(lugar)
    else elegirZona({ lat: lugar.lat, lon: lugar.lon, nombre: lugar.nombre, origen: 'lugar' })
    alCerrar()
  }

  const buscar = async (e: FormEvent) => {
    e.preventDefault()
    // La hoja puede abrirse desde dentro del buscador: sin esto, React le pasaría el envío a ese formulario.
    e.stopPropagation()
    if (texto.trim().length < 3) return
    setBuscando(true)
    setAviso('')
    try {
      const lugares = await buscarLugares(texto)
      setHallados(lugares.map((l) => ({ lat: l.lat, lon: l.lon, nombre: [l.nombre, l.municipio].filter((v, i, a) => a.indexOf(v) === i).join(', ') })))
      if (!lugares.length) setAviso('No encontramos ese lugar. Prueba con la ciudad o el barrio.')
    } catch {
      setAviso('No pudimos buscar. Revisa tu conexión o elige una ciudad.')
    } finally {
      setBuscando(false)
    }
  }

  const fallar = (motivo: Motivo) =>
    setAviso(
      motivo === 'negado'
        ? `Sin problema, elige tu ciudad o barrio. ${comoActivarUbicacion()}`
        : 'No pudimos ubicarte. Elige tu zona.',
    )

  return (
    <HojaModal tituloId={`${ids}-titulo`} alCerrar={alCerrar}>
      <header className="reportar-modal__cabecera">
        <h2 id={`${ids}-titulo`}>{modo === 'explorar' ? 'Explorar otro lugar' : '¿Dónde quieres buscar?'}</h2>
        <button type="button" className="reportar-modal__cerrar" aria-label="Cerrar" data-foco onClick={alCerrar}>
          <IconClose />
        </button>
      </header>
      <div className="elegir-zona">
        {modo === 'zona' && (
          <>
            <p>Con tu ubicación te mostramos artículos cerca. Nadie más la ve.</p>
            <BotonUbicarme
              texto="Usar mi ubicación"
              className="btn"
              alFallar={fallar}
              alUbicar={(p) => {
                if (!enColombia(p)) return setAviso('AKAMPAR funciona en Colombia. Elige un lugar.')
                elegirZona({ lat: p.lat, lon: p.lon, nombre: 'Mi ubicación', origen: 'gps' })
                alCerrar()
              }}
            />
          </>
        )}

        <form className="buscar-lugar" role="search" onSubmit={(e) => void buscar(e)}>
          <label htmlFor={`${ids}-texto`} className="sr-only">
            Escribe tu ciudad o barrio
          </label>
          <input
            id={`${ids}-texto`}
            className="buscar-lugar__campo"
            placeholder="Escribe tu ciudad o barrio"
            value={texto}
            maxLength={120}
            enterKeyHint="search"
            onChange={(e) => {
              setTexto(e.target.value)
              setHallados(null)
            }}
          />
          <button type="submit" className="buscar-lugar__boton" aria-label="Buscar lugar" disabled={buscando}>
            <IconSearch />
          </button>
        </form>

        <p className="elegir-zona__aviso" role="status">
          {buscando ? 'Buscando…' : aviso}
        </p>

        {conocidos.length > 0 && (
          <ul className="lista-lugares">
            {conocidos.map((l) => (
              <li key={`${l.nombre}${l.lat}${l.lon}`}>
                <button type="button" onClick={() => elegir(l)}>
                  {l.nombre}
                </button>
              </li>
            ))}
          </ul>
        )}

        <ul className="chips-lugar" aria-label={modo === 'explorar' ? 'Destinos sugeridos' : 'Ciudades principales'}>
          {sugeridos.map((l) => (
            <li key={l.nombre}>
              <button type="button" onClick={() => elegir(l)}>
                {l.nombre}
              </button>
            </li>
          ))}
        </ul>

        <fieldset className="radios">
          <legend>Distancia</legend>
          {RADIOS.map((r) => (
            <label key={r}>
              <input type="radio" name={`${ids}-radio`} checked={radio === r} onChange={() => elegirRadio(r)} />
              <span>{r} km</span>
            </label>
          ))}
        </fieldset>
      </div>
    </HojaModal>
  )
}
