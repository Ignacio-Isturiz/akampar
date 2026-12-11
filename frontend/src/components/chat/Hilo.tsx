import { Animado } from '../Animado'
import { useEffect, useId, useRef, useState, type SubmitEvent } from 'react'
import { formatoPrecio } from '../../data/mock'
import { diaDe, errorDeMonto, horaDe, rotuloOferta, textoEstado, type AccionOferta, type MensajeChat, type Oferta } from '../../lib/chat'
import { HojaModal } from '../HojaModal'
import { IconCheck, IconTag } from '../Icons'

type Responder = (oferta: Oferta, accion: AccionOferta) => void

type PropsHilo = {
  mensajes: MensajeChat[]
  nombre: string
  ocupado: boolean
  /** Vacío si ya no se puede negociar (bloqueo, vendido, reservado). */
  alContraofertar: ((oferta: Oferta) => void) | null
  alResponder: Responder
}

/** Los mensajes, separados por día. Baja solo al llegar algo nuevo. */
export function Hilo({ mensajes, nombre, ocupado, alContraofertar, alResponder }: Readonly<PropsHilo>) {
  const hilo = useRef<HTMLDivElement>(null)
  const ultimo = mensajes.at(-1)?.id

  useEffect(() => {
    const el = hilo.current
    if (el) el.scrollTop = el.scrollHeight
  }, [ultimo])

  // Al abrirse el teclado el hilo se encoge: si se estaba al final, sigue al final.
  useEffect(() => {
    const el = hilo.current
    if (!el || typeof ResizeObserver === 'undefined') return undefined
    let alFinal = true
    const anotar = () => {
      alFinal = el.scrollHeight - el.scrollTop - el.clientHeight < 40
    }
    const observador = new ResizeObserver(() => {
      if (alFinal) el.scrollTop = el.scrollHeight
    })
    el.addEventListener('scroll', anotar, { passive: true })
    observador.observe(el)
    return () => {
      observador.disconnect()
      el.removeEventListener('scroll', anotar)
    }
  }, [])

  return (
    <div className="chat__hilo" ref={hilo} role="log" aria-live="polite" aria-label="Mensajes">
      {mensajes.map((m, i) => {
        const dia = diaDe(m.creadoEn)
        const cambia = i === 0 || diaDe(mensajes[i - 1].creadoEn) !== dia
        return (
          <div key={m.id} className="chat__renglon">
            {cambia && <p className="chat__dia">{dia}</p>}
            {m.tipo === 'sistema' && (
              <p className="chat__sistema">
                <IconCheck /> {m.texto}
              </p>
            )}
            {m.tipo === 'texto' && (
              <div className={m.mio ? 'burbuja burbuja--yo' : 'burbuja'}>
                <p>{m.texto}</p>
                <time dateTime={m.creadoEn}>{horaDe(m.creadoEn)}</time>
              </div>
            )}
            {m.oferta && (
              <TarjetaOferta oferta={m.oferta} nombre={nombre} ocupado={ocupado} alContraofertar={alContraofertar} alResponder={alResponder} />
            )}
          </div>
        )
      })}
    </div>
  )
}

function TarjetaOferta({ oferta, nombre, ocupado, alContraofertar, alResponder }: { oferta: Oferta } & Omit<PropsHilo, 'mensajes'>) {
  const pendiente = oferta.estado === 'pendiente'
  return (
    <div className={oferta.mia ? 'burbuja burbuja--oferta' : 'burbuja burbuja--contra'}>
      <span className={oferta.mia ? 'burbuja__rotulo' : 'burbuja__rotulo burbuja__rotulo--fogata'}>
        <IconTag /> {rotuloOferta(oferta, nombre)}
      </span>
      <p className="burbuja__monto">
        {formatoPrecio(oferta.monto)} {oferta.monto < oferta.precioPublicado && <s>{formatoPrecio(oferta.precioPublicado)}</s>}
      </p>
      <small>{textoEstado(oferta)}</small>
      {pendiente && !oferta.mia && (
        <div className="burbuja__acciones">
          <button type="button" className="burbuja__boton burbuja__boton--ok" disabled={ocupado} onClick={() => alResponder(oferta, 'aceptar')}>
            Aceptar
          </button>
          <button type="button" className="burbuja__boton" disabled={ocupado} onClick={() => alResponder(oferta, 'rechazar')}>
            Rechazar
          </button>
          {alContraofertar && (
            <button type="button" className="burbuja__boton" disabled={ocupado} onClick={() => alContraofertar(oferta)}>
              Contraofertar
            </button>
          )}
        </div>
      )}
      {pendiente && oferta.mia && (
        <div className="burbuja__acciones">
          <button type="button" className="burbuja__boton" disabled={ocupado} onClick={() => alResponder(oferta, 'retirar')}>
            Retirar oferta
          </button>
        </div>
      )}
    </div>
  )
}

type PropsContra = { oferta: Oferta; alEnviar: (monto: number) => Promise<string>; alCerrar: () => void }

/** Responder con otro valor. `alEnviar` devuelve el error del servidor, o vacío si se envió. */
export function Contraoferta({ oferta, alEnviar, alCerrar }: Readonly<PropsContra>) {
  const ids = useId()
  const [monto, setMonto] = useState(0)
  const [error, setError] = useState('')
  const [enviando, setEnviando] = useState(false)
  const invalido = errorDeMonto(monto, oferta.precioPublicado)

  const enviar = async (e: SubmitEvent) => {
    e.preventDefault()
    if (invalido) return setError(invalido)
    setEnviando(true)
    const fallo = await alEnviar(monto)
    setEnviando(false)
    if (fallo) setError(fallo)
    else alCerrar()
  }

  return (
    <HojaModal tituloId={`${ids}-titulo`} alCerrar={alCerrar}>
      <form className="chat-hoja" onSubmit={(e) => void enviar(e)}>
        <h2 id={`${ids}-titulo`}>Contraofertar</h2>
        <p>
          Te ofrecen {formatoPrecio(oferta.monto)}. El precio publicado es {formatoPrecio(oferta.precioPublicado)}.
        </p>
        <label htmlFor={`${ids}-monto`}>Tu valor</label>
        <input
          id={`${ids}-monto`}
          data-foco
          inputMode="numeric"
          autoComplete="off"
          value={monto ? new Intl.NumberFormat('es-CO').format(monto) : ''}
          onChange={(e) => {
            setError('')
            setMonto(Number(e.target.value.replace(/\D/g, '').slice(0, 9)))
          }}
        />
        {error && (
          <p className="chat-hoja__error" role="alert">
            {error}
          </p>
        )}
        <button type="submit" className="btn btn--fogata" disabled={enviando}>
          <Animado>{enviando ? 'Enviando…' : 'Enviar contraoferta'}</Animado>
        </button>
        <button type="button" className="btn btn--contorno" onClick={alCerrar}>
          Cancelar
        </button>
      </form>
    </HojaModal>
  )
}
