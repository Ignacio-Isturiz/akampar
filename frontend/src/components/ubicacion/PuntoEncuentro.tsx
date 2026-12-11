import { useEffect, useState } from 'react'
import { compartir } from '../../lib/compartir'
import { mensajeDeError } from '../../lib/publicaciones'
import {
  aceptarEncuentro,
  enlaceComoLlegar,
  horaSugerida,
  paraCampoFecha,
  proponerEncuentro,
  textoCuando,
  verEncuentro,
  type Encuentro,
  type EstadoEncuentro,
} from '../../lib/ubicacion'
import { IconPin } from '../Icons'
import { SelectorUbicacion, type Marcado } from './SelectorUbicacion'

type Props = {
  chatId: string
  /** Con quién se van a ver. */
  nombre: string
  /** Cambia cuando pasa algo en el chat: entonces se vuelve a consultar. */
  huella: string
  alCambiar: () => void
}

const TITULOS: Record<Encuentro['estado'], string> = {
  propuesto: 'Propuesta de encuentro',
  aceptado: 'Encuentro acordado',
  sin_vigencia: 'Encuentro sin vigencia',
  entregado: 'Entrega hecha',
}

const CONSEJO = 'No compartas tu dirección. Acuerden un lugar público.'

/** El lugar y la hora para entregar en persona. La app nunca comparte dónde está el artículo. */
export function PuntoEncuentro({ chatId, nombre, huella, alCambiar }: Readonly<Props>) {
  const [estado, setEstado] = useState<EstadoEncuentro | null>(null)
  const [version, setVersion] = useState(0)
  const [proponiendo, setProponiendo] = useState(false)
  const [ocupado, setOcupado] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    let vigente = true
    verEncuentro(chatId).then(
      (e) => vigente && setEstado(e),
      () => undefined, // sin conexión: se vuelve a intentar con el siguiente cambio
    )
    return () => {
      vigente = false
    }
  }, [chatId, huella, version])

  const hacer = async (accion: () => Promise<void>) => {
    setError('')
    setOcupado(true)
    try {
      await accion()
      setProponiendo(false)
      alCambiar()
    } catch (e) {
      setError(mensajeDeError(e))
    }
    setVersion((v) => v + 1)
    setOcupado(false)
  }

  if (!estado) return null
  const { encuentro, puedeProponer } = estado
  if (!encuentro && !puedeProponer) return <p className="encuentro__consejo">{CONSEJO}</p>

  const contenido = (
    <>
      <Acciones
        estado={estado}
        nombre={nombre}
        ocupado={ocupado}
        alAceptar={(id) => void hacer(() => aceptarEncuentro(chatId, id))}
        alProponer={() => setProponiendo(true)}
        alCopiar={() => setError('Enlace copiado.')}
      />
      {!puntoDe(encuentro) && <p className="encuentro__consejo">{CONSEJO}</p>}
      {error && !proponiendo && (
        <p className="chat__aviso" role="alert">
          {error}
        </p>
      )}
      {proponiendo && (
        <Propuesta
          estado={estado}
          ocupado={ocupado}
          error={error}
          alCerrar={() => {
            setProponiendo(false)
            setError('')
          }}
          alProponer={(datos) => void hacer(() => proponerEncuentro(chatId, datos))}
        />
      )}
    </>
  )

  // Sin propuesta aún, botón y consejo van en una fila: el hilo necesita la altura.
  if (!encuentro) {
    return (
      <section className="encuentro encuentro--sin" aria-label="Punto de encuentro">
        {contenido}
      </section>
    )
  }
  // Con propuesta, plegada en una línea; se abre sola cuando toca responder.
  return (
    <details key={`${encuentro.id}${encuentro.estado}`} className="encuentro" open={encuentro.estado === 'propuesto' && !encuentro.mio}>
      <summary>
        <Dato encuentro={encuentro} nombre={nombre} />
      </summary>
      {encuentro.cercaDeTuArticulo && (
        <p className="encuentro__alerta">Ese lugar queda muy cerca de donde tienes el artículo. Mejor elige un sitio público.</p>
      )}
      {contenido}
    </details>
  )
}

/** El punto del encuentro, si sigue vigente (los vencidos y entregados ya no lo muestran). */
function puntoDe(encuentro: Encuentro | null) {
  const vivo = encuentro?.estado === 'propuesto' || encuentro?.estado === 'aceptado'
  return vivo && encuentro.lat !== null && encuentro.lon !== null ? { lat: encuentro.lat, lon: encuentro.lon } : null
}

function Dato({ encuentro, nombre }: Readonly<{ encuentro: Encuentro; nombre: string }>) {
  return (
    <span className="encuentro__dato">
      <IconPin />
      <span>
        <b>{TITULOS[encuentro.estado]}</b>
        {puntoDe(encuentro) && (
          <span>
            {encuentro.nombre} · {textoCuando(encuentro.cuando)}
          </span>
        )}
        {encuentro.estado === 'propuesto' && encuentro.mio && <small>Esperando respuesta de {nombre}.</small>}
      </span>
    </span>
  )
}

type PropsAcciones = {
  estado: EstadoEncuentro
  nombre: string
  ocupado: boolean
  alAceptar: (id: string) => void
  alProponer: () => void
  alCopiar: () => void
}

const textoProponer = (encuentro: Encuentro | null) => {
  if (!puntoDe(encuentro)) return 'Proponer encuentro'
  return encuentro?.estado === 'aceptado' ? 'Cambiar' : 'Proponer otro'
}

function Acciones({ estado, nombre, ocupado, alAceptar, alProponer, alCopiar }: Readonly<PropsAcciones>) {
  const { encuentro, puedeProponer } = estado
  const punto = puntoDe(encuentro)
  return (
    <div className="encuentro__acciones">
      {encuentro?.estado === 'propuesto' && !encuentro.mio && (
        <button type="button" className="btn" disabled={ocupado} onClick={() => alAceptar(encuentro.id)}>
          Aceptar
        </button>
      )}
      {punto && (
        <a className="btn btn--contorno" href={enlaceComoLlegar(punto)} target="_blank" rel="noopener noreferrer">
          Cómo llegar
        </a>
      )}
      {punto && encuentro?.estado === 'aceptado' && (
        <button
          type="button"
          className="btn btn--contorno"
          onClick={() =>
            void compartir(
              `Me veo con ${nombre} en ${encuentro.nombre}, ${textoCuando(encuentro.cuando)}`,
              enlaceComoLlegar(punto),
            ).then((r) => r === 'copiado' && alCopiar())
          }
        >
          Compartir con alguien de confianza
        </button>
      )}
      {puedeProponer && (
        <button type="button" className="btn btn--contorno" onClick={alProponer}>
          {textoProponer(encuentro)}
        </button>
      )}
    </div>
  )
}

type PropsPropuesta = {
  estado: EstadoEncuentro
  ocupado: boolean
  error: string
  alCerrar: () => void
  alProponer: (datos: { lat: number; lon: number; nombre: string; cuando: string }) => void
}

function Propuesta({ estado, ocupado, error, alCerrar, alProponer }: Readonly<PropsPropuesta>) {
  const [cuando, setCuando] = useState(() => paraCampoFecha(horaSugerida(estado.limite)))
  const [desde] = useState(() => paraCampoFecha(new Date()))
  const enviar = ({ lat, lon, nombre }: Marcado) => alProponer({ lat, lon, nombre, cuando: new Date(cuando).toISOString() })
  return (
    <SelectorUbicacion
      titulo="Proponer encuentro"
      para="encuentro"
      inicial={estado.zona}
      accion="Enviar propuesta"
      ocupado={ocupado || !cuando}
      error={error}
      alCerrar={alCerrar}
      alConfirmar={enviar}
    >
      <div className="selector__campos">
        <label>
          <span>Día y hora</span>
          <input
            type="datetime-local"
            value={cuando}
            min={desde}
            max={estado.limite ? paraCampoFecha(new Date(estado.limite)) : undefined}
            onChange={(e) => setCuando(e.target.value)}
          />
        </label>
      </div>
      <ul className="selector__consejos">
        <li>Un lugar público, con gente y de día.</li>
        <li>Cuéntale a alguien de confianza dónde vas a estar.</li>
        <li>Revisa el artículo antes de pagar.</li>
      </ul>
    </SelectorUbicacion>
  )
}
