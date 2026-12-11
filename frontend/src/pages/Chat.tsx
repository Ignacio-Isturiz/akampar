import { Estado } from '../components/Estado'
import { Falla } from '../components/Falla'
import { Animado } from '../components/Animado'
import { useSyncExternalStore } from 'react'
import { Link, useParams } from 'react-router'
import { ChatNuevo } from '../components/chat/ChatNuevo'
import { Conversacion } from '../components/chat/Conversacion'
import { AvatarChat } from '../components/chat/Piezas'
import { useDocumentTitle } from '../hooks/useDocumentTitle'
import { useEnVivo } from '../hooks/useEnVivo'
import { cuandoFue } from '../lib/avisos'
import { listarChats, type ResumenChat } from '../lib/chat'

const CADA_MS = 15_000
const ANCHA = '(min-width: 900px)'

function seguirAnchura(aviso: () => void) {
  const consulta = window.matchMedia?.(ANCHA)
  consulta?.addEventListener('change', aviso)
  return () => consulta?.removeEventListener('change', aviso)
}

const esAncha = () => window.matchMedia?.(ANCHA).matches ?? false

/** Mensajes + negociación. Web: lista, conversación y producto. Móvil: lista y conversación en pantallas separadas. */
export function Chat() {
  const { id, publicacion } = useParams()
  useDocumentTitle('Mensajes · Akampar')
  const ancha = useSyncExternalStore(seguirAnchura, esAncha)
  const { datos: chats, error, refrescar } = useEnVivo(listarChats, 'chats', CADA_MS)

  // En web, sin conversación elegida se abre la primera; en móvil solo se ve la lista
  // (abrirla sin verla la daría por leída).
  const primera = ancha ? chats?.[0]?.id : undefined
  const activa = publicacion ? undefined : (id ?? primera)
  const abierto = Boolean(id || publicacion)

  return (
    <div className={abierto ? 'contenedor chat chat--abierto' : 'contenedor chat'}>
      <section className="chat__lista" aria-labelledby="chat-titulo">
        <h1 id="chat-titulo">Mensajes</h1>
        <Lista chats={chats} activa={activa} fallo={Boolean(error)} reintentar={refrescar} />
      </section>
      {publicacion && <ChatNuevo key={publicacion} publicacion={publicacion} />}
      {activa && <Conversacion key={activa} id={activa} />}
    </div>
  )
}

type PropsLista = { chats: ResumenChat[] | null; activa?: string; fallo: boolean; reintentar: () => Promise<void> }

function Lista({ chats, activa, fallo, reintentar }: Readonly<PropsLista>) {
  if (!chats) {
    if (!fallo) return <p><output><Animado>Cargando…</Animado></output></p>
    return (
      <Falla compacto titulo="No pudimos cargar tus mensajes" onReintentar={reintentar} />
    )
  }
  if (!chats.length) {
    return (
      <Estado compacto foto="radio" titulo="Todavía no tienes mensajes" texto="Escribe desde una publicación que te guste.">
        <Link to="/buscar" className="btn">
          Explorar la tienda
        </Link>
      </Estado>
    )
  }
  return (
    <ul>
      {chats.map((c) => {
        const sinLeer = c.sinLeer && c.id !== activa
        return (
          <li key={c.id}>
            <Link
              to={`/chat/${c.id}`}
              className={c.id === activa ? 'chat-fila chat-fila--activa' : 'chat-fila'}
              aria-current={c.id === activa ? 'page' : undefined}
            >
              <AvatarChat foto={c.con.foto} />
              <span className="chat-fila__texto">
                <b>{c.con.nombre}</b>
                <span className="chat-fila__titulo">{c.titulo}</span>
                <span className={sinLeer ? 'chat-fila__previa chat-fila__previa--nueva' : 'chat-fila__previa'}>{c.ultimo}</span>
              </span>
              <span className="chat-fila__meta">
                <time dateTime={c.actualizadaEn}>{cuandoFue(c.actualizadaEn)}</time>
                {sinLeer && <span className="chat-fila__punto">
                    <span className="sr-only">Sin leer</span>
                  </span>}
              </span>
            </Link>
          </li>
        )
      })}
    </ul>
  )
}
