import { useState } from 'react'
import { Link, Navigate, useNavigate } from 'react-router'
import { useCarga } from '../../hooks/useCarga'
import { iniciarChat, listarChats, type ProductoChat } from '../../lib/chat'
import { detallePublicacion, mensajeDeError } from '../../lib/publicaciones'
import { IconArrowLeft } from '../Icons'
import { AvatarChat, Compositor, ProductoAlLado, ProductoArriba } from './Piezas'

/** Antes del primer mensaje: no se crea ninguna conversación hasta enviar algo. */
export function ChatNuevo({ publicacion }: Readonly<{ publicacion: string }>) {
  const navigate = useNavigate()
  const [error, setError] = useState('')
  const { datos, fallo, reintentar } = useCarga(async () => {
    const [detalle, chats] = await Promise.all([detallePublicacion(publicacion), listarChats()])
    return { detalle, previo: chats.find((c) => c.publicacionId === publicacion && c.soy === 'comprador') }
  }, publicacion)

  if (datos?.previo) return <Navigate to={`/chat/${datos.previo.id}`} replace />
  if (!datos) {
    return (
      <section className="chat__conv chat__conv--aviso" aria-label="Conversación">
        {fallo ? (
          <div role="alert">
            <p>No pudimos abrir el chat de esta publicación.</p>
            <button type="button" className="btn" onClick={reintentar}>
              Reintentar
            </button>
            <Link to="/chat">Volver a mensajes</Link>
          </div>
        ) : (
          <p><output>Abriendo la conversación…</output></p>
        )}
      </section>
    )
  }

  const { detalle: d } = datos
  const puedeOfertar = d.negociable && !d.reservada
  const producto: ProductoChat = {
    id: d.id,
    titulo: d.titulo,
    precio: d.precio,
    foto: d.fotos[0] ?? null,
    situacion: d.reservada ? 'reservado' : 'disponible',
    aceptaOfertas: d.negociable,
  }

  const enviar = async (texto: string) => {
    setError('')
    try {
      const id = await iniciarChat({ publicacionId: d.id, texto })
      void navigate(`/chat/${id}`, { replace: true })
      return true
    } catch (e) {
      setError(mensajeDeError(e))
      return false
    }
  }

  return (
    <>
      <section className="chat__conv" aria-label={`Conversación con ${d.vendedor.nombre}`}>
        <header className="chat__cabecera">
          <Link to={`/publicacion/${d.id}`} className="chat__atras" aria-label="Volver a la publicación">
            <IconArrowLeft />
          </Link>
          <AvatarChat foto={d.vendedor.foto ?? null} className="chat-avatar--cabecera" />
          <div className="chat__quien">
            <b>{d.vendedor.nombre}</b>
          </div>
        </header>
        <ProductoArriba producto={producto} />
        <div className="chat__hilo">
          <p className="chat__dia">Escribe tu primer mensaje. Se entrega en persona.</p>
        </div>
        {error && (
          <p className="chat__aviso" role="alert">
            {error}
          </p>
        )}
        <Compositor alEnviar={enviar} ofertarEn={puedeOfertar ? d.id : null} />
      </section>
      <ProductoAlLado producto={producto} puedeOfertar={puedeOfertar} />
    </>
  )
}
