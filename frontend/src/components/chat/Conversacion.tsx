import { Estado } from '../Estado'
import { Falla } from '../Falla'
import { Animado } from '../Animado'
import { useState } from 'react'
import { Link } from 'react-router'
import { useEnVivo } from '../../hooks/useEnVivo'
import { ApiError } from '../../lib/api'
import {
  bloquear,
  contraofertar,
  enviarMensaje,
  responderOferta,
  verChat,
  type AccionOferta,
  type Conversacion as Chat,
  type Oferta,
} from '../../lib/chat'
import { mensajeDeError } from '../../lib/publicaciones'
import { IconArrowLeft, IconDots } from '../Icons'
import { Reportar } from '../Reportar'
import { CalificarVenta } from '../resenas/CalificarVenta'
import { PuntoEncuentro } from '../ubicacion/PuntoEncuentro'
import { Acuerdo } from './Acuerdo'
import { Contraoferta, Hilo } from './Hilo'
import { AvatarChat, Compositor, ProductoAlLado, ProductoArriba } from './Piezas'

const CADA_MS = 4_000

/** Un chat abierto. Se refresca solo mientras está a la vista. */
export function Conversacion({ id }: Readonly<{ id: string }>) {
  const { datos, error, refrescar } = useEnVivo(() => verChat(id), id, CADA_MS)

  if (datos) return <Abierto chat={datos} refrescar={refrescar} />
  const fallo = Boolean(error)
  const noExiste = error instanceof ApiError && error.status === 404
  return (
    <section className="chat__conv chat__conv--aviso" aria-label="Conversación">
      {!fallo && (
        <p>
          <output>
            <Animado>Abriendo la conversación…</Animado>
          </output>
        </p>
      )}
      {fallo && noExiste && (
        <Estado compacto alerta foto="huellas" titulo="Esa conversación no existe.">
          <Link to="/chat">Volver a mensajes</Link>
        </Estado>
      )}
      {fallo && !noExiste && (
        <Falla compacto titulo="No pudimos abrir la conversación" error={error} onReintentar={refrescar}>
          <Link to="/chat">Volver a mensajes</Link>
        </Falla>
      )}
    </section>
  )
}

function Abierto({ chat, refrescar }: Readonly<{ chat: Chat; refrescar: () => Promise<void> }>) {
  const [error, setError] = useState('')
  const [ocupado, setOcupado] = useState(false)
  const [contra, setContra] = useState<Oferta | null>(null)

  /** Hace algo en el servidor, vuelve a leer el chat y devuelve el error (vacío si salió bien). */
  const hacer = async (accion: () => Promise<unknown>): Promise<string> => {
    setError('')
    setOcupado(true)
    let fallo = ''
    try {
      await accion()
    } catch (e) {
      fallo = mensajeDeError(e)
    }
    await refrescar()
    setOcupado(false)
    return fallo
  }
  const ejecutar = async (accion: () => Promise<unknown>) => {
    const fallo = await hacer(accion)
    setError(fallo)
    return !fallo
  }
  const responder = (oferta: Oferta, accion: AccionOferta) =>
    void ejecutar(() => responderOferta(chat.id, oferta.id, accion))

  const { producto, acuerdo } = chat
  const negociable = chat.puedeEscribir && producto.situacion === 'disponible'

  return (
    <>
      <section className="chat__conv" aria-label={`Conversación con ${chat.con.nombre}`}>
        <Cabecera chat={chat} alBloquear={(b) => void ejecutar(() => bloquear(chat.con.id, b))} />
        <ProductoArriba producto={producto} />
        {acuerdo && (
          <Acuerdo chat={chat} acuerdo={acuerdo} alCambiar={() => void refrescar()} alCancelar={() => responder(acuerdo, 'cancelar')} />
        )}
        <CalificarVenta key={`resena-${chat.id}`} chat={chat} alEnviar={() => void refrescar()} />
        <PuntoEncuentro
          key={chat.id}
          chatId={chat.id}
          nombre={chat.con.nombre}
          huella={`${chat.mensajes.length}|${chat.puedeEscribir}|${acuerdo?.id ?? ''}`}
          alCambiar={() => void refrescar()}
        />
        <Hilo
          mensajes={chat.mensajes}
          nombre={chat.con.nombre}
          ocupado={ocupado}
          alContraofertar={negociable ? setContra : null}
          alResponder={responder}
        />
        {error && (
          <p className="chat__aviso" role="alert">
            {error}
          </p>
        )}
        {chat.puedeEscribir ? (
          <Compositor
            alEnviar={(texto) => ejecutar(() => enviarMensaje(chat.id, texto))}
            ofertarEn={chat.puedeOfertar ? producto.id : null}
          />
        ) : (
          <p className="chat__bloqueado">
            {chat.bloqueada ? `Bloqueaste a ${chat.con.nombre}. No podrán escribirse. ` : 'Ya no puedes escribirle a esta persona.'}
            {chat.bloqueada && (
              <button type="button" onClick={() => void ejecutar(() => bloquear(chat.con.id, false))}>
                Desbloquear
              </button>
            )}
          </p>
        )}
      </section>
      <ProductoAlLado producto={producto} puedeOfertar={chat.puedeOfertar} />
      {contra && (
        <Contraoferta oferta={contra} alEnviar={(monto) => hacer(() => contraofertar(chat.id, monto))} alCerrar={() => setContra(null)} />
      )}
    </>
  )
}

/** Quién es la otra persona y el menú de seguridad (Apple y Google exigen reportar y bloquear). */
function Cabecera({ chat, alBloquear }: Readonly<{ chat: Chat; alBloquear: (bloquear: boolean) => void }>) {
  const [menu, setMenu] = useState(false)
  return (
    <header className="chat__cabecera">
      <Link to="/chat" className="chat__atras" aria-label="Volver a mensajes">
        <IconArrowLeft />
      </Link>
      <AvatarChat foto={chat.con.foto} className="chat-avatar--cabecera" />
      <div className="chat__quien">
        <Link to={`/vendedor/${chat.con.id}`}>
          <b>{chat.con.nombre}</b>
        </Link>
      </div>
      <div className="chat__menu">
        <button
          type="button"
          className="chat__mas"
          aria-label="Más opciones"
          aria-haspopup="menu"
          aria-expanded={menu}
          onClick={() => setMenu(!menu)}
        >
          <IconDots />
        </button>
        {menu && (
          <ul className="chat__opciones">
            <li>
              <Reportar objetivo={{ tipo: 'chat', id: chat.id }}>Reportar usuario</Reportar>
            </li>
            <li>
              <button
                type="button"
                onClick={() => {
                  setMenu(false)
                  alBloquear(!chat.bloqueada)
                }}
              >
                {chat.bloqueada ? 'Desbloquear usuario' : 'Bloquear usuario'}
              </button>
            </li>
          </ul>
        )}
      </div>
    </header>
  )
}
