import { Animado } from '../Animado'
import { useId, useState, type SubmitEvent } from 'react'
import type { Conversacion } from '../../lib/chat'
import { mensajeDeError } from '../../lib/publicaciones'
import { calificar, MAX_RESENA } from '../../lib/resenas'
import { HojaModal } from '../HojaModal'
import { SelectorEstrellas } from './Estrellas'

type Props = { chat: Conversacion; alEnviar: () => void }

/**
 * Después de la entrega: la hoja se abre sola cuando la venta se confirma con el chat a la vista y,
 * si se deja para luego, queda el aviso en el chat hasta que venza el plazo.
 */
export function CalificarVenta({ chat, alEnviar }: Readonly<Props>) {
  const estado = chat.resena?.estado
  const [previo, setPrevio] = useState(estado)
  const [abierta, setAbierta] = useState(false)
  if (estado !== previo) {
    setPrevio(estado)
    if (estado === 'pendiente') setAbierta(true)
  }
  if (!chat.resena) return null
  if (estado === 'enviada') return <p className="resena-aviso resena-aviso--hecha">Ya calificaste esta venta.</p>

  const nombre = chat.con.nombre.split(' ')[0]
  const limite = new Date(chat.resena.venceEn).toLocaleDateString('es-CO', { day: 'numeric', month: 'long' })
  return (
    <>
      <div className="resena-aviso">
        <p>
          <b>¿Cómo te fue con {nombre}?</b>
          <span>Puedes calificar hasta el {limite}.</span>
        </p>
        <button type="button" className="btn btn--fogata" aria-haspopup="dialog" onClick={() => setAbierta(true)}>
          Calificar
        </button>
      </div>
      {abierta && <Hoja chatId={chat.id} nombre={nombre} alCerrar={() => setAbierta(false)} alEnviar={alEnviar} />}
    </>
  )
}

type PropsHoja = { chatId: string; nombre: string; alCerrar: () => void; alEnviar: () => void }

function Hoja({ chatId, nombre, alCerrar, alEnviar }: Readonly<PropsHoja>) {
  const ids = useId()
  const [estrellas, setEstrellas] = useState<number | null>(null)
  const [texto, setTexto] = useState('')
  const [enviando, setEnviando] = useState(false)
  const [error, setError] = useState('')

  const enviar = async (e: SubmitEvent) => {
    e.preventDefault()
    if (estrellas === null) return
    setEnviando(true)
    setError('')
    try {
      await calificar(chatId, estrellas, texto)
      alCerrar()
      alEnviar()
    } catch (error_) {
      setError(mensajeDeError(error_))
      setEnviando(false)
    }
  }
  // Un toque fuera no borra lo ya puesto.
  const alTocarFuera = () => {
    if (estrellas === null && !texto.trim()) alCerrar()
  }

  return (
    <HojaModal tituloId={`${ids}-titulo`} alCerrar={alCerrar} alTocarFuera={alTocarFuera}>
      <form className="reportar-modal__detalle" onSubmit={(e) => void enviar(e)}>
        <h2 id={`${ids}-titulo`} data-foco tabIndex={-1}>
          Califica a {nombre}
        </h2>
        <p className="resena-nota">
          Es anónima: {nombre} no verá tu reseña, solo su promedio. Los demás la leen sin tu nombre. No se puede
          editar.
        </p>
        <SelectorEstrellas valor={estrellas} alCambiar={setEstrellas} />
        <label htmlFor={`${ids}-texto`}>
          Comentario <span>(opcional)</span>
        </label>
        <textarea
          id={`${ids}-texto`}
          rows={3}
          maxLength={MAX_RESENA}
          value={texto}
          placeholder="Puntualidad, trato, estado del artículo…"
          onChange={(e) => setTexto(e.target.value)}
        />
        <p className="reportar-modal__ayuda">
          <span>No escribas nombres ni datos personales.</span>
          <span>
            {texto.length}/{MAX_RESENA}
          </span>
        </p>
        {error && (
          <p className="reportar-modal__error" role="alert">
            {error}
          </p>
        )}
        <button type="submit" className="btn" disabled={enviando || estrellas === null}>
          <Animado>{enviando ? 'Enviando…' : 'Enviar calificación'}</Animado>
        </button>
        <button type="button" className="chat-acuerdo__enlace" onClick={alCerrar}>
          Ahora no
        </button>
      </form>
    </HojaModal>
  )
}
