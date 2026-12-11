import { Animado } from '../Animado'
import { useEffect, useId, useRef, useState, type SubmitEvent } from 'react'
import { formatoPrecio } from '../../data/mock'
import { useCarga } from '../../hooks/useCarga'
import { codigoDeQr, codigoEntrega, confirmarEntrega, contenidoQr, tiempoRestante, type Conversacion, type Oferta } from '../../lib/chat'
import { escanearEnApp, escanerNativo } from '../../lib/escaner'
import { mensajeDeError } from '../../lib/publicaciones'
import { HojaModal } from '../HojaModal'
import { CodigoQr } from './CodigoQr'
import { EscanerWeb } from './EscanerWeb'

type Props = { chat: Conversacion; acuerdo: Oferta; alCambiar: () => void; alCancelar: () => void }

/** La franja del acuerdo vigente: cuánto queda y cómo confirmar la entrega según quién soy. */
export function Acuerdo({ chat, acuerdo, alCambiar, alCancelar }: Readonly<Props>) {
  const [cancelando, setCancelando] = useState(false)
  return (
    <section className="chat-acuerdo" aria-label="Acuerdo de entrega">
      <p>
        <b>Acuerdo por {formatoPrecio(acuerdo.monto)}</b>
        <span>Quedan {tiempoRestante(acuerdo.venceEn)} para verse y confirmar. Si no, se cancela.</span>
      </p>
      {chat.soy === 'vendedor' ? <Entregar chatId={chat.id} /> : <Recibir chatId={chat.id} alConfirmar={alCambiar} />}
      {cancelando ? (
        <fieldset className="chat-acuerdo__confirmar" aria-label="Confirmar cancelación">
          <span>¿Cancelar el acuerdo?</span>
          <button type="button" className="burbuja__boton" onClick={alCancelar}>
            Sí, cancelar
          </button>
          <button type="button" className="burbuja__boton" onClick={() => setCancelando(false)}>
            No
          </button>
        </fieldset>
      ) : (
        <button type="button" className="chat-acuerdo__enlace" onClick={() => setCancelando(true)}>
          Cancelar acuerdo
        </button>
      )}
    </section>
  )
}

/** Quien vende muestra el código cuando se encuentran. */
function Entregar({ chatId }: Readonly<{ chatId: string }>) {
  const [abierto, setAbierto] = useState(false)
  return (
    <>
      <button type="button" className="btn btn--fogata" aria-haspopup="dialog" onClick={() => setAbierto(true)}>
        Entregar: mostrar código
      </button>
      {abierto && <HojaCodigo chatId={chatId} alCerrar={() => setAbierto(false)} />}
    </>
  )
}

function HojaCodigo({ chatId, alCerrar }: Readonly<{ chatId: string; alCerrar: () => void }>) {
  const titulo = useId()
  const { datos, fallo, error, reintentar } = useCarga(() => codigoEntrega(chatId), chatId)
  return (
    <HojaModal tituloId={titulo} alCerrar={alCerrar}>
      <div className="chat-hoja">
        <h2 id={titulo}>Código de entrega</h2>
        <p>Muéstraselo a quien compra solo cuando ya tenga el artículo y te haya pagado.</p>
        {datos && (
          <>
            <CodigoQr contenido={contenidoQr(datos.codigo)} etiqueta="Código QR de la entrega" />
            <p className="chat-hoja__codigo">
              <span>Si no puede escanear, dile este número:</span>
              <b>{datos.codigo.split('').join(' ')}</b>
            </p>
          </>
        )}
        {!datos && !fallo && <p><output><Animado>Generando el código…</Animado></output></p>}
        {fallo && (
          <>
            <p className="chat-hoja__error" role="alert">
              {mensajeDeError(error)}
            </p>
            <button type="button" className="btn btn--contorno" onClick={reintentar}>
              Reintentar
            </button>
          </>
        )}
        <button type="button" className="btn" data-foco onClick={alCerrar}>
          Cerrar
        </button>
      </div>
    </HojaModal>
  )
}

/** Quien compra escanea el QR del vendedor, o escribe los 6 números. */
function Recibir({ chatId, alConfirmar }: Readonly<{ chatId: string; alConfirmar: () => void }>) {
  const [escribiendo, setEscribiendo] = useState(false)
  const [codigo, setCodigo] = useState('')
  const [ocupado, setOcupado] = useState(false)
  const [error, setError] = useState('')
  const [escaneando, setEscaneando] = useState(false)
  const [visor, setVisor] = useState(false)
  const aviso = useRef<HTMLParagraphElement>(null)
  const campo = useId()

  // El panel tiene su propio desplazamiento: el error no debe quedar fuera de la vista.
  useEffect(() => {
    aviso.current?.scrollIntoView?.({ block: 'nearest' })
  }, [error])

  const confirmar = async (valor: string) => {
    setOcupado(true)
    setError('')
    try {
      await confirmarEntrega(chatId, valor)
      alConfirmar()
    } catch (error_) {
      setError(mensajeDeError(error_))
    } finally {
      setOcupado(false)
    }
  }

  const leido = async (texto: string) => {
    setVisor(false)
    const valor = codigoDeQr(texto)
    if (!valor) return setError('Ese QR no es un código de entrega de Akampar.')
    await confirmar(valor)
  }

  const sinCamara = () => {
    setVisor(false)
    setEscribiendo(true)
    setError('No pudimos usar la cámara. Escribe el código que te muestre quien vende.')
  }

  const escanear = async () => {
    setError('')
    if (!escanerNativo()) return setVisor(true)
    setEscaneando(true)
    try {
      const texto = await escanearEnApp()
      if (texto !== null) await leido(texto)
    } catch {
      sinCamara()
    } finally {
      setEscaneando(false)
    }
  }

  const alEnviar = (e: SubmitEvent) => {
    e.preventDefault()
    void confirmar(codigo)
  }

  return (
    <div className="chat-acuerdo__recibir">
      <p className="chat-acuerdo__nota">Revisa el artículo antes de confirmar: confirmar marca la venta como hecha.</p>
      <button type="button" className="btn btn--fogata" disabled={ocupado || escaneando} onClick={() => void escanear()}>
        <Animado>{ocupado ? 'Confirmando…' : 'Recibir: escanear código'}</Animado>
      </button>
      {error && (
        <p ref={aviso} className="chat-hoja__error" role="alert">
          {error}
        </p>
      )}
      {visor && <EscanerWeb alLeer={(texto) => void leido(texto)} alFallar={sinCamara} alCerrar={() => setVisor(false)} />}
      {escribiendo ? (
        <form className="chat-acuerdo__form" onSubmit={alEnviar}>
          <label htmlFor={campo}>Código de 6 números</label>
          <input
            id={campo}
            inputMode="numeric"
            autoComplete="off"
            maxLength={6}
            value={codigo}
            onChange={(e) => setCodigo(e.target.value.replace(/\D/g, ''))}
          />
          <button type="submit" className="burbuja__boton burbuja__boton--ok" disabled={ocupado || codigo.length !== 6}>
            Confirmar
          </button>
        </form>
      ) : (
        <button type="button" className="chat-acuerdo__enlace" onClick={() => setEscribiendo(true)}>
          Escribir el código
        </button>
      )}
    </div>
  )
}
