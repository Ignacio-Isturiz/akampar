import { Animado } from '../Animado'
import { useEffect, useId, useRef, useState, type SubmitEvent, type ReactNode } from 'react'
import { enColombia, type Punto } from '../../data/lugares'
import { comoActivarUbicacion, type Posicion } from '../../lib/posicion'
import { buscarLugares, nombrarPunto, type Lugar, type UbicacionExacta } from '../../lib/ubicacion'
import { direccionDe } from '../../lib/zonaGps'
import { HojaModal } from '../HojaModal'
import { IconClose, IconPin, IconSearch } from '../Icons'
import { BotonUbicarme } from './BotonUbicarme'
import { MapaDiferido } from './MapaDiferido'

/** Desde este acercamiento se distingue una cuadra: antes no se puede confirmar el punto. */
export const ZOOM_PRECISO = 15
const COLOMBIA = { lat: 4.6, lon: -74.1, zoom: 5 }

export type Marcado = UbicacionExacta & { nombre: string }

type Props = {
  titulo: string
  /** `articulo`: dónde está lo que se vende; `encuentro`: dónde se van a ver; `zona`: dónde buscar. */
  para: 'articulo' | 'encuentro' | 'zona'
  /** Dónde abrir el mapa. `exacto`: es un punto ya marcado, no solo la zona. */
  inicial?: (Punto & { exacto?: boolean; barrio?: string | null; municipio?: string; departamento?: string | null }) | null
  /** Consejos o campos propios de quien lo usa, sobre el botón de confirmar. */
  children?: ReactNode
  accion: string
  ocupado?: boolean
  error?: string
  alConfirmar: (marcado: Marcado) => void
  alCerrar: () => void
}

/** Lo que impide confirmar el punto; vacío si ya se puede. */
function zoomInicial(exacto: boolean | undefined, para: Props['para']) {
  if (exacto) return 17
  return para === 'zona' ? 16 : 13
}

function queFalta(centro: Punto & { zoom: number }, para: Props['para'], municipio: string, nombre: string): string {
  if (centro.zoom < ZOOM_PRECISO) {
    return para === 'zona' ? 'Busca tu barrio o acerca el mapa hasta donde estás.' : 'Acerca el mapa hasta ver las calles.'
  }
  if (!enColombia(centro)) return 'El punto debe estar en Colombia.'
  if (para === 'articulo' && municipio.trim().length < 2) return 'Escribe el municipio.'
  if (para === 'encuentro' && nombre.trim().length < 3) return 'Ponle nombre al lugar.'
  return ''
}

export function SelectorUbicacion(props: Readonly<Props>) {
  const { titulo, para, inicial, children, accion, ocupado, error, alConfirmar, alCerrar } = props
  const ids = useId()
  const [vista, setVista] = useState(() =>
    inicial ? { lat: inicial.lat, lon: inicial.lon, zoom: zoomInicial(inicial.exacto, para) } : COLOMBIA,
  )
  const [centro, setCentro] = useState<Punto & { zoom: number }>(vista)
  const [barrio, setBarrio] = useState(inicial?.barrio ?? '')
  const [municipio, setMunicipio] = useState(inicial?.municipio ?? '')
  const [departamento, setDepartamento] = useState(inicial?.departamento ?? null)
  const [via, setVia] = useState('')
  const [nombre, setNombre] = useState('')
  const [texto, setTexto] = useState('')
  const [lugares, setLugares] = useState<Lugar[]>([])
  const [aviso, setAviso] = useState('')
  // El punto cuyo nombre ya conocemos: el inicial marcado o el último elegido de la búsqueda.
  const nombrado = useRef(inicial?.exacto ? `${inicial.lat.toFixed(4)},${inicial.lon.toFixed(4)}` : '')

  const cerca = centro.zoom >= ZOOM_PRECISO
  const clave = `${centro.lat.toFixed(4)},${centro.lon.toFixed(4)}`

  // Al soltar el mapa, se averigua cómo se llama ese lugar.
  useEffect(() => {
    if (!cerca || clave === nombrado.current) return
    let vigente = true
    const espera = setTimeout(() => {
      const [lat, lon] = clave.split(',').map(Number)
      nombrarPunto({ lat, lon }).then(
        (lugar) => {
          if (!vigente || !lugar) return
          nombrado.current = clave
          setVia(lugar.via ?? '')
          setBarrio(lugar.barrio ?? '')
          setMunicipio(lugar.municipio)
          setDepartamento(lugar.departamento)
        },
        () => undefined, // sin nombre: la persona lo escribe
      )
    }, 700)
    return () => {
      vigente = false
      clearTimeout(espera)
    }
  }, [cerca, clave])

  const ir = (punto: Punto, zoom: number) => {
    setVista({ lat: punto.lat, lon: punto.lon, zoom })
    setCentro({ lat: punto.lat, lon: punto.lon, zoom })
  }

  const buscar = async (e: SubmitEvent) => {
    e.preventDefault()
    // Puede abrirse desde dentro del buscador de la cabecera: el envío no es para él.
    e.stopPropagation()
    if (texto.trim().length < 3) return
    setAviso('Buscando…')
    try {
      const hallados = await buscarLugares(texto)
      setLugares(hallados)
      setAviso(hallados.length ? '' : 'No lo encontramos. Mueve el mapa hasta el lugar.')
    } catch {
      setAviso('No pudimos buscar la dirección. Mueve el mapa hasta el lugar.')
    }
  }

  const elegir = (lugar: Lugar) => {
    // La dirección escrita se descarta: solo quedan el punto y el nombre de la zona.
    setTexto('')
    setLugares([])
    nombrado.current = `${lugar.lat.toFixed(4)},${lugar.lon.toFixed(4)}`
    setVia(lugar.via ?? '')
    setBarrio(lugar.barrio ?? '')
    setMunicipio(lugar.municipio)
    setDepartamento(lugar.departamento)
    if (para === 'encuentro') setNombre(lugar.nombre)
    ir(lugar, 17)
  }

  const ubicado = (p: Posicion) => {
    if (!enColombia(p)) return setAviso('AKAMPAR funciona en Colombia.')
    const precisa = p.precisionM <= 100
    setAviso(precisa ? '' : 'Tu ubicación es aproximada: acerca el mapa y ponlo en el lugar exacto.')
    ir(p, precisa ? 17 : 13)
  }

  const falta = queFalta(centro, para, municipio, nombre)

  const confirmar = () =>
    alConfirmar({
      lat: centro.lat,
      lon: centro.lon,
      barrio: barrio.trim() || null,
      municipio: municipio.trim(),
      departamento,
      nombre: nombre.trim(),
    })

  return (
    <HojaModal tituloId={`${ids}-titulo`} alCerrar={alCerrar} alTocarFuera={() => undefined}>
      <header className="reportar-modal__cabecera">
        <h2 id={`${ids}-titulo`}>{titulo}</h2>
        <button type="button" className="reportar-modal__cerrar" aria-label="Cerrar" data-foco onClick={alCerrar}>
          <IconClose />
        </button>
      </header>
      <div className="selector">
        <form className="buscar-lugar" role="search" onSubmit={(e) => void buscar(e)}>
          <label htmlFor={`${ids}-texto`} className="sr-only">
            Buscar una dirección o un lugar
          </label>
          <input
            id={`${ids}-texto`}
            className="buscar-lugar__campo"
            placeholder={para === 'encuentro' ? 'Busca un parque, centro comercial…' : 'Busca una dirección o barrio'}
            value={texto}
            maxLength={120}
            enterKeyHint="search"
            onChange={(e) => setTexto(e.target.value)}
          />
          <button type="submit" className="buscar-lugar__boton" aria-label="Buscar lugar">
            <IconSearch />
          </button>
        </form>
        {lugares.length > 0 && (
          <ul className="lista-lugares">
            {lugares.map((l) => (
              <li key={`${l.lat}${l.lon}`}>
                <button type="button" onClick={() => elegir(l)}>
                  <b>{l.nombre}</b>
                  <small>{l.detalle}</small>
                </button>
              </li>
            ))}
          </ul>
        )}
        {para === 'articulo' && (
          <BotonUbicarme
            texto="Usar mi ubicación actual"
            precisa
            alUbicar={ubicado}
            alFallar={(m) =>
              setAviso(m === 'negado' ? comoActivarUbicacion() : 'No pudimos ubicarte. Mueve el mapa hasta el lugar.')
            }
          />
        )}
        <p className="elegir-zona__aviso">
          <output>
            <Animado>{aviso}</Animado>
          </output>
        </p>

        <div className="selector__mapa">
          <MapaDiferido
            vista={vista}
            etiqueta="Mapa: muévelo hasta dejar el marcador en el lugar"
            alMover={(c, zoom) => setCentro({ ...c, zoom })}
          />
          <IconPin className="selector__marcador" />
        </div>

        {para === 'zona' && (
          <p className="selector__punto">
            <output>
              {direccionDe({ via, barrio, municipio }) || 'Mueve el mapa hasta donde estás'}
            </output>
          </p>
        )}
        {para === 'articulo' && (
          <>
            <div className="selector__campos">
              <Campo rotulo="Barrio o vereda" value={barrio} maxLength={80} alCambiar={setBarrio} />
              <Campo rotulo="Municipio" value={municipio} maxLength={80} alCambiar={setMunicipio} />
            </div>
            <p className="selector__privacidad">Solo mostramos la zona. Tu punto exacto no lo ve nadie.</p>
          </>
        )}
        {para === 'encuentro' && (
          <div className="selector__campos">
            <Campo rotulo="Nombre del lugar" value={nombre} maxLength={120} placeholder="Ej.: Parque de Laureles" alCambiar={setNombre} />
          </div>
        )}
        {children}
        <p className="elegir-zona__aviso" role="alert">
          {error}
        </p>
        <button type="button" className="btn" disabled={Boolean(falta) || ocupado} onClick={confirmar}>
          <Animado>{ocupado ? 'Enviando…' : accion}</Animado>
        </button>
        {falta && <p className="selector__falta">{falta}</p>}
      </div>
    </HojaModal>
  )
}

type PropsCampo = { rotulo: string; value: string; maxLength: number; placeholder?: string; alCambiar: (v: string) => void }

function Campo({ rotulo, alCambiar, ...resto }: Readonly<PropsCampo>) {
  return (
    <label>
      <span>{rotulo}</span>
      <input {...resto} onChange={(e) => alCambiar(e.target.value)} />
    </label>
  )
}
