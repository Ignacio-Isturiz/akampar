import { useState } from 'react'
import { IconPin } from '../../components/Icons'
import { SelectorUbicacion } from '../../components/ubicacion/SelectorUbicacion'
import { centroDe } from '../../data/lugares'
import { mensajeDeError } from '../../lib/publicaciones'
import { useSesion } from '../../lib/sesion'
import { moverPublicaciones, type UbicacionExacta } from '../../lib/ubicacion'
import { MensajeError } from './MensajeError'

const DE_VALOR = 1_000_000

type Props = {
  valor: UbicacionExacta | null
  precio: number
  error?: string
  onCambio: (ubicacion: UbicacionExacta) => void
}

/** Dónde está el artículo: obligatorio, porque con él lo encuentran quienes están cerca. */
export function CampoUbicacion({ valor, precio, error, onCambio }: Readonly<Props>) {
  const { usuario } = useSesion()
  const [abierto, setAbierto] = useState(false)
  return (
    <div className="publicar__campo">
      <span className="publicar__rotulo">Ubicación del artículo</span>
      <button type="button" className="publicar__lugar" aria-describedby="pub-lugar-e" onClick={() => setAbierto(true)}>
        <IconPin />
        <span>
          <b>{valor ? [valor.barrio, valor.municipio].filter(Boolean).join(', ') : 'Marcar en el mapa'}</b>
          <small>Entrega en persona. Solo mostramos la zona.</small>
        </span>
        <span aria-hidden>{valor ? 'Cambiar' : '›'}</span>
      </button>
      <MensajeError id="pub-lugar-e" texto={error} />
      {precio >= DE_VALOR && <p className="publicar__nota">Es un artículo de valor: entrégalo en un lugar público y con gente.</p>}
      {abierto && (
        <SelectorUbicacion
          titulo="¿Dónde está el artículo?"
          para="articulo"
          inicial={valor ? { ...valor, exacto: true } : centroDe(usuario?.ciudad)}
          accion="Usar este punto"
          alCerrar={() => setAbierto(false)}
          alConfirmar={({ lat, lon, barrio, municipio, departamento }) => {
            onCambio({ lat, lon, barrio, municipio, departamento })
            setAbierto(false)
          }}
        />
      )}
    </div>
  )
}

/** Tras cambiar el lugar de una publicación: llevarlo también a las demás. */
export function OfrecerLugarEnTodas({ lugar }: Readonly<{ lugar: UbicacionExacta }>) {
  const [estado, setEstado] = useState<'oferta' | 'enviando' | 'hecho'>('oferta')
  const [error, setError] = useState('')
  const mover = () => {
    setEstado('enviando')
    setError('')
    moverPublicaciones(lugar).then(
      () => setEstado('hecho'),
      (e: unknown) => {
        setEstado('oferta')
        setError(mensajeDeError(e))
      },
    )
  }
  if (estado === 'hecho') return <p><output>Listo: tus publicaciones quedan en {lugar.barrio ?? lugar.municipio}.</output></p>
  return (
    <div>
      <button type="button" className="btn btn--contorno" disabled={estado === 'enviando'} onClick={mover}>
        Usar este lugar en todas mis publicaciones
      </button>
      {error && <p role="alert">{error}</p>}
    </div>
  )
}
