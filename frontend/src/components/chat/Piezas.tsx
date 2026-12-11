import { useState, type SubmitEvent } from 'react'
import { Link } from 'react-router'
import { formatoPrecio } from '../../data/mock'
import { MAX_MENSAJE, type ProductoChat, type SituacionProducto } from '../../lib/chat'
import { IconArrowRight, IconSend, IconUser } from '../Icons'
import { Imagen } from '../Imagen'

/** Para que, al enviar la oferta, se vuelva al chat en vez de apilarlo dos veces en el historial. */
const DESDE_CHAT = { desdeChat: true }

export function AvatarChat({ foto, className = '' }: Readonly<{ foto: string | null; className?: string }>) {
  return (
    <span className={`chat-avatar ${className}`}>
      {foto ? <Imagen src={foto} alt="" width={56} height={56} /> : <IconUser />}
    </span>
  )
}

const SITUACION: Record<SituacionProducto, string> = {
  disponible: 'Disponible',
  reservado: 'Reservado',
  vendido: 'Vendido',
  no_disponible: 'No disponible',
}

function Ficha({ producto }: Readonly<{ producto: ProductoChat }>) {
  return (
    <>
      <span className="chat__producto-foto producto__foto--verde" aria-hidden>
        {producto.foto && <Imagen src={producto.foto} alt="" width={56} height={56} />}
      </span>
      <span className="chat__producto-datos">
        <b>{producto.titulo}</b>
        {producto.precio !== null && <span>{formatoPrecio(producto.precio)}</span>}
      </span>
      <span className={`chat__disponible chat__disponible--${producto.situacion}`}>{SITUACION[producto.situacion]}</span>
    </>
  )
}

/** El artículo del que se habla, sobre la conversación (móvil y pantallas medianas). */
export function ProductoArriba({ producto }: Readonly<{ producto: ProductoChat }>) {
  if (!producto.id) {
    return (
      <div className="chat__producto">
        <Ficha producto={producto} />
      </div>
    )
  }
  return (
    <Link to={`/publicacion/${producto.id}`} className="chat__producto">
      <Ficha producto={producto} />
    </Link>
  )
}

/** La columna del artículo en pantallas anchas. */
export function ProductoAlLado({ producto, puedeOfertar }: Readonly<{ producto: ProductoChat; puedeOfertar: boolean }>) {
  return (
    <aside className="chat__aside" aria-label="Producto de la conversación">
      <div className="chat__aside-foto producto__foto--verde" aria-hidden>
        {producto.foto && <Imagen src={producto.foto} alt="" width={300} height={210} />}
      </div>
      <h2>{producto.titulo}</h2>
      {producto.precio !== null && <p className="chat__aside-precio">{formatoPrecio(producto.precio)}</p>}
      <span className={`chat__disponible chat__disponible--${producto.situacion}`}>{SITUACION[producto.situacion]}</span>
      {producto.id && puedeOfertar && (
        <Link to={`/publicacion/${producto.id}/oferta`} state={DESDE_CHAT} className="btn btn--fogata">
          Hacer oferta
        </Link>
      )}
      {producto.id && (
        <Link to={`/publicacion/${producto.id}`} className="btn btn--contorno">
          Ver publicación
        </Link>
      )}
      <p className="chat__aside-nota">Coordina la entrega en un lugar público y revisa el artículo antes de pagar.</p>
    </aside>
  )
}

const ATAJOS = ['¿Sigue disponible?', '¿Dónde nos vemos?']

type PropsCompositor = {
  /** Envía y devuelve si salió bien: si no, se conserva lo escrito. */
  alEnviar: (texto: string) => Promise<boolean>
  /** Publicación sobre la que se puede ofertar desde aquí. */
  ofertarEn?: string | null
}

export function Compositor({ alEnviar, ofertarEn }: Readonly<PropsCompositor>) {
  const [texto, setTexto] = useState('')
  const [enviando, setEnviando] = useState(false)

  const enviar = async (contenido: string) => {
    const limpio = contenido.trim()
    if (!limpio || enviando) return false
    setEnviando(true)
    const salio = await alEnviar(limpio)
    setEnviando(false)
    return salio
  }

  const alMandar = async (e: SubmitEvent) => {
    e.preventDefault()
    const enviado = texto
    // Lo escrito mientras se enviaba se conserva.
    if (await enviar(enviado)) setTexto((t) => (t.startsWith(enviado) ? t.slice(enviado.length).trimStart() : t))
  }

  return (
    <div className="chat__compositor">
      <div className="chat__atajos">
        {ofertarEn && (
          <Link to={`/publicacion/${ofertarEn}/oferta`} state={DESDE_CHAT}>
            Hacer oferta
          </Link>
        )}
        {ATAJOS.map((a) => (
          <button key={a} type="button" disabled={enviando} onClick={() => void enviar(a)}>
            {a}
          </button>
        ))}
      </div>
      <form className="chat__form" onSubmit={(e) => void alMandar(e)}>
        <label htmlFor="chat-texto" className="sr-only">
          Escribe un mensaje
        </label>
        <input
          id="chat-texto"
          type="text"
          enterKeyHint="send"
          autoComplete="off"
          maxLength={MAX_MENSAJE}
          placeholder="Escribe un mensaje…"
          value={texto}
          onChange={(e) => setTexto(e.target.value)}
        />
        {/* Sin quitarle el foco al campo, el teclado del teléfono no se cierra al enviar. */}
        <button
          type="submit"
          className="chat__enviar"
          aria-label="Enviar mensaje"
          disabled={enviando || !texto.trim()}
          onPointerDown={(e) => e.preventDefault()}
        >
          <IconSend className="solo-web" />
          <IconArrowRight className="solo-movil" />
        </button>
      </form>
    </div>
  )
}
