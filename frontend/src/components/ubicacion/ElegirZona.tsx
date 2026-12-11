import { Animado } from '../Animado'
import { useId, useState, type SubmitEvent } from 'react'
import { enColombia, lugaresConocidos, type LugarConocido } from '../../data/lugares'
import { comoActivarUbicacion, type Motivo } from '../../lib/posicion'
import { buscarLugares } from '../../lib/ubicacion'
import { elegirZona, estadoZona } from '../../lib/zona'
import { direccionDe, usarPosicion } from '../../lib/zonaGps'
import { HojaModal } from '../HojaModal'
import { IconClose, IconPin, IconSearch } from '../Icons'
import { BotonUbicarme } from './BotonUbicarme'
import { SelectorUbicacion } from './SelectorUbicacion'

type Props = {
  alCerrar: () => void
}

export function ElegirZona({ alCerrar }: Readonly<Props>) {
  const ids = useId()
  const [texto, setTexto] = useState('')
  const [hallados, setHallados] = useState<LugarConocido[] | null>(null)
  const [aviso, setAviso] = useState('')
  const [buscando, setBuscando] = useState(false)
  const [enMapa, setEnMapa] = useState(false)
  const conocidos = hallados ?? lugaresConocidos(texto)

  const elegir = (lugar: LugarConocido) => {
    // Las ciudades que se reconocen al escribir se llaman como su municipio.
    elegirZona({ lat: lugar.lat, lon: lugar.lon, nombre: lugar.nombre, municipio: lugar.municipio ?? lugar.nombre, origen: 'lugar' })
    alCerrar()
  }

  const buscar = async (e: SubmitEvent) => {
    e.preventDefault()
    // La hoja puede abrirse desde dentro del buscador: sin esto, React le pasaría el envío a ese formulario.
    e.stopPropagation()
    if (texto.trim().length < 3) return
    setBuscando(true)
    setAviso('')
    try {
      const lugares = await buscarLugares(texto)
      const conNombre = lugares.map((l) => ({ lat: l.lat, lon: l.lon, municipio: l.municipio, nombre: l.via ? direccionDe(l) : direccionDe({ via: l.nombre, municipio: l.municipio }) }))
      // Una calle larga llega partida en tramos que se llaman igual.
      setHallados([...new Map(conNombre.map((l) => [l.nombre, l])).values()])
      if (!lugares.length) setAviso('No encontramos ese lugar. Prueba con la ciudad o el barrio.')
    } catch {
      setAviso('No pudimos buscar. Revisa tu conexión e intenta otra vez.')
    } finally {
      setBuscando(false)
    }
  }

  const fallar = (motivo: Motivo) =>
    setAviso(
      motivo === 'negado'
        ? `Sin problema, escribe tu dirección o márcala en el mapa. ${comoActivarUbicacion()}`
        : 'No pudimos ubicarte. Escribe tu dirección o márcala en el mapa.',
    )

  if (enMapa) {
    return (
      <SelectorUbicacion
        titulo="Marca dónde estás"
        para="zona"
        inicial={estadoZona().propia}
        accion="Confirmar ubicación"
        alCerrar={() => setEnMapa(false)}
        alConfirmar={(punto) => {
          void usarPosicion(punto, undefined, 'lugar')
          alCerrar()
        }}
      />
    )
  }

  return (
    <HojaModal tituloId={`${ids}-titulo`} alCerrar={alCerrar}>
      <header className="reportar-modal__cabecera">
        <h2 id={`${ids}-titulo`}>¿Dónde estás?</h2>
        <button type="button" className="reportar-modal__cerrar" aria-label="Cerrar" data-foco onClick={alCerrar}>
          <IconClose />
        </button>
      </header>
      <div className="elegir-zona">
        <p>Con tu ubicación te mostramos artículos cerca. Nadie más la ve.</p>
        <BotonUbicarme
          texto="Usar mi ubicación"
          className="btn"
          precisa
          alFallar={fallar}
          alUbicar={(p) => {
            if (!enColombia(p)) return setAviso('AKAMPAR funciona en Colombia. Escribe una dirección de aquí.')
            void usarPosicion(p)
            alCerrar()
          }}
        />

        <form className="buscar-lugar" role="search" onSubmit={(e) => void buscar(e)}>
          <label htmlFor={`${ids}-texto`} className="sr-only">
            Escribe tu dirección o barrio
          </label>
          <input
            id={`${ids}-texto`}
            className="buscar-lugar__campo"
            placeholder="Escribe tu dirección o barrio"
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

        <button type="button" className="elegir-zona__mapa" onClick={() => setEnMapa(true)}>
          <IconPin /> Seleccionar en el mapa
        </button>

        <p className="elegir-zona__aviso">
          <output>
            <Animado>{buscando ? 'Buscando…' : aviso}</Animado>
          </output>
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
      </div>
    </HojaModal>
  )
}
