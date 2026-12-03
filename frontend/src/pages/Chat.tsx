import { useEffect, useRef, useState, type FormEvent } from 'react'
import { Link, useLocation, useNavigate, useParams } from 'react-router'
import { IconArrowLeft, IconArrowRight, IconCheck, IconDots, IconSend, IconTag, IconUser } from '../components/Icons'
import {
  CONVERSACIONES,
  MENSAJES_INICIALES,
  horaActual,
  resumen,
  type Conversacion,
  type Mensaje,
} from '../data/chat'
import { formatoPrecio } from '../data/mock'
import { buscarPublicacion } from '../data/perfil'
import { useDocumentTitle } from '../hooks/useDocumentTitle'
import { NoEncontrada } from './Pendiente'
import { Imagen } from '../components/Imagen'

type EstadoNavegacion = { oferta?: { conversacion: string; monto: number; original: number; mensaje?: string } } | null

function Avatar({ c, className = '' }: { c: Conversacion; className?: string }) {
  return (
    <span className={`chat-avatar ${className}`}>
      {c.avatar ? <Imagen src={c.avatar} alt="" width={56} height={56} /> : <IconUser />}
    </span>
  )
}

/** Mensajes + negociación. Web: lista, conversación y producto. Móvil: lista y conversación en pantallas separadas. */
export function Chat() {
  const { id } = useParams()
  const location = useLocation()
  const navigate = useNavigate()
  useDocumentTitle('Mensajes · Akampar')

  const [mensajes, setMensajes] = useState<Record<string, Mensaje[]>>(() => {
    const base = structuredClone(MENSAJES_INICIALES)
    const oferta = (location.state as EstadoNavegacion)?.oferta
    if (oferta) {
      const hora = horaActual()
      base[oferta.conversacion] = [
        ...(base[oferta.conversacion] ?? []),
        ...(oferta.mensaje ? [{ id: `t${Date.now()}`, tipo: 'texto' as const, de: 'yo' as const, texto: oferta.mensaje, hora }] : []),
        { id: `o${Date.now()}`, tipo: 'oferta', monto: oferta.monto, original: oferta.original, estado: 'esperando', hora },
        { id: `s${Date.now()}`, tipo: 'sistema', texto: `Oferta de ${formatoPrecio(oferta.monto)} enviada` },
      ]
    }
    return base
  })
  const [leidas, setLeidas] = useState<Set<string>>(new Set())
  const [bloqueados, setBloqueados] = useState<Set<string>>(new Set())
  const [reportados, setReportados] = useState<Set<string>>(new Set())
  const [menuDe, setMenuDe] = useState<string | null>(null)
  const [texto, setTexto] = useState('')
  const hilo = useRef<HTMLDivElement>(null)

  // En web, sin conversación elegida se abre la primera; en móvil solo se ve la lista.
  const activaId = id ?? CONVERSACIONES[0].id
  const activa = CONVERSACIONES.find((c) => c.id === activaId)
  const lista = mensajes[activaId]

  useEffect(() => {
    const el = hilo.current
    if (el) el.scrollTop = el.scrollHeight
  }, [lista, activaId])

  if (id && !activa) return <NoEncontrada />
  if (!activa) return null
  const publicacion = buscarPublicacion(activa.publicacion)
  if (!publicacion) return <NoEncontrada />
  const bloqueado = bloqueados.has(activa.id)
  const menu = menuDe === activa.id

  const agregar = (m: Mensaje[]) => setMensajes((prev) => ({ ...prev, [activa.id]: [...(prev[activa.id] ?? []), ...m] }))

  const enviar = (contenido: string) => {
    const limpio = contenido.trim()
    if (!limpio || bloqueado) return
    agregar([{ id: `m${Date.now()}`, tipo: 'texto', de: 'yo', texto: limpio, hora: horaActual() }])
  }

  const alEnviar = (e: FormEvent) => {
    e.preventDefault()
    enviar(texto)
    setTexto('')
  }

  const aceptar = (mid: string, monto: number) => {
    setMensajes((prev) => ({
      ...prev,
      [activa.id]: [
        ...(prev[activa.id] ?? []).map((m) => (m.id === mid && m.tipo === 'contraoferta' ? { ...m, estado: 'aceptada' as const } : m)),
        { id: `s${Date.now()}`, tipo: 'sistema', texto: `Aceptaste la contraoferta de ${formatoPrecio(monto)}` },
      ],
    }))
  }

  const irAOferta = () => navigate(`/publicacion/${publicacion.id}/oferta`)

  const alternarBloqueo = () => {
    setBloqueados((s) => {
      const n = new Set(s)
      if (n.has(activa.id)) n.delete(activa.id)
      else n.add(activa.id)
      return n
    })
    setMenuDe(null)
  }

  const reportar = () => {
    setReportados((s) => new Set(s).add(activa.id))
    setMenuDe(null)
  }

  return (
    <div className={id ? 'contenedor chat chat--abierto' : 'contenedor chat'}>
      {/* ===== Lista de conversaciones ===== */}
      <section className="chat__lista" aria-labelledby="chat-titulo">
        <h1 id="chat-titulo">Mensajes</h1>
        <ul>
          {CONVERSACIONES.map((c) => {
            const m = mensajes[c.id] ?? []
            const ultimo = [...m].reverse().find((x) => x.tipo !== 'dia' && x.tipo !== 'sistema')
            const sinLeer = c.sinLeer && !leidas.has(c.id) && c.id !== id
            return (
              <li key={c.id}>
                <Link
                  to={`/chat/${c.id}`}
                  onClick={() => setLeidas((l) => new Set(l).add(c.id))}
                  className={c.id === activa.id ? 'chat-fila chat-fila--activa' : 'chat-fila'}
                  aria-current={c.id === activa.id && id ? 'page' : undefined}
                >
                  <Avatar c={c} />
                  <span className="chat-fila__texto">
                    <b>{c.nombre}</b>
                    <span className={sinLeer ? 'chat-fila__previa chat-fila__previa--nueva' : 'chat-fila__previa'}>{resumen(ultimo)}</span>
                  </span>
                  <span className="chat-fila__meta">
                    <time>{c.cuando}</time>
                    {sinLeer && <span className="chat-fila__punto" role="img" aria-label="Sin leer" />}
                  </span>
                </Link>
              </li>
            )
          })}
        </ul>
      </section>

      {/* ===== Conversación ===== */}
      <section className="chat__conv" aria-label={`Conversación con ${activa.nombre}`}>
        <header className="chat__cabecera">
          <Link to="/chat" className="chat__atras" aria-label="Volver a mensajes">
            <IconArrowLeft />
          </Link>
          <Avatar c={activa} className="chat-avatar--cabecera" />
          <div className="chat__quien">
            <b>{activa.nombre}</b>
            {activa.enLinea && !bloqueado && (
              <small className="chat__linea">
                <span aria-hidden /> En línea
              </small>
            )}
          </div>
          <div className="chat__menu">
            <button
              type="button"
              className="chat__mas"
              aria-label="Más opciones"
              aria-haspopup="menu"
              aria-expanded={menu}
              onClick={() => setMenuDe(menu ? null : activa.id)}
            >
              <IconDots />
            </button>
            {menu && (
              <ul className="chat__opciones" role="menu">
                <li role="none">
                  <button type="button" role="menuitem" onClick={reportar}>
                    Reportar usuario
                  </button>
                </li>
                <li role="none">
                  <button type="button" role="menuitem" onClick={alternarBloqueo}>
                    {bloqueado ? 'Desbloquear usuario' : 'Bloquear usuario'}
                  </button>
                </li>
              </ul>
            )}
          </div>
        </header>

        <Link to={`/publicacion/${publicacion.id}`} className="chat__producto">
          <span className={`chat__producto-foto producto__foto--${publicacion.banda}`}>
            <Imagen src={publicacion.foto} alt="" width={64} height={64} />
          </span>
          <span className="chat__producto-datos">
            <b>{publicacion.titulo}</b>
            <span>{formatoPrecio(publicacion.precio)}</span>
          </span>
          <span className="chat__disponible">Disponible</span>
        </Link>

        {reportados.has(activa.id) && (
          <p className="chat__aviso" role="status">
            Recibimos tu reporte sobre {activa.nombre}. Lo revisaremos en menos de 24 horas.
          </p>
        )}

        <div className="chat__hilo" ref={hilo} role="log" aria-live="polite" aria-label="Mensajes">
          {(lista ?? []).map((m) => {
            switch (m.tipo) {
              case 'dia':
                return (
                  <p key={m.id} className="chat__dia">
                    {m.texto}
                  </p>
                )
              case 'sistema':
                return (
                  <p key={m.id} className="chat__sistema">
                    <IconCheck /> {m.texto}
                  </p>
                )
              case 'texto':
                return (
                  <div key={m.id} className={m.de === 'yo' ? 'burbuja burbuja--yo' : 'burbuja'}>
                    <p>{m.texto}</p>
                    <time>{m.hora}</time>
                  </div>
                )
              case 'oferta':
                return (
                  <div key={m.id} className="burbuja burbuja--oferta">
                    <span className="burbuja__rotulo">
                      <IconTag /> {m.estado === 'aceptada' ? 'Oferta aceptada' : 'Tu oferta'}
                    </span>
                    <p className="burbuja__monto">
                      {formatoPrecio(m.monto)} <s>{formatoPrecio(m.original)}</s>
                    </p>
                    <small>{m.estado === 'aceptada' ? 'El vendedor aceptó tu oferta' : 'Esperando respuesta del vendedor'}</small>
                  </div>
                )
              case 'contraoferta':
                return (
                  <div key={m.id} className="burbuja burbuja--contra">
                    <span className="burbuja__rotulo burbuja__rotulo--fogata">Contraoferta de {activa.nombre.split(' ')[0]}</span>
                    <p className="burbuja__monto">{formatoPrecio(m.monto)}</p>
                    {m.estado === 'pendiente' ? (
                      <div className="burbuja__acciones">
                        <button type="button" className="burbuja__boton burbuja__boton--ok" onClick={() => aceptar(m.id, m.monto)} disabled={bloqueado}>
                          Aceptar
                        </button>
                        <button type="button" className="burbuja__boton" onClick={irAOferta} disabled={bloqueado}>
                          Contraofertar
                        </button>
                      </div>
                    ) : (
                      <small>
                        <IconCheck /> Aceptada
                      </small>
                    )}
                  </div>
                )
            }
          })}
        </div>

        {bloqueado ? (
          <p className="chat__bloqueado">
            Bloqueaste a {activa.nombre}. No podrán escribirse.{' '}
            <button type="button" onClick={alternarBloqueo}>
              Desbloquear
            </button>
          </p>
        ) : (
          <div className="chat__compositor">
            <div className="chat__atajos">
              <button type="button" onClick={irAOferta}>
                Hacer oferta
              </button>
              <button type="button" onClick={() => enviar('¿Tiene envío?')}>
                ¿Tiene envío?
              </button>
              <button type="button" onClick={() => enviar('¿Dónde nos vemos?')}>
                <span className="solo-web">¿Dónde nos vemos?</span>
                <span className="solo-movil">¿Dónde la entregas?</span>
              </button>
            </div>
            <form className="chat__form" onSubmit={alEnviar}>
              <label htmlFor="chat-texto" className="sr-only">
                Escribe un mensaje
              </label>
              <input
                id="chat-texto"
                type="text"
                enterKeyHint="send"
                autoComplete="off"
                placeholder="Escribe un mensaje…"
                value={texto}
                onChange={(e) => setTexto(e.target.value)}
              />
              <button type="submit" className="chat__enviar" aria-label="Enviar mensaje" disabled={!texto.trim()}>
                <IconSend className="solo-web" />
                <IconArrowRight className="solo-movil" />
              </button>
            </form>
          </div>
        )}
      </section>

      {/* ===== Producto y acciones (web) ===== */}
      <aside className="chat__aside" aria-label="Producto de la conversación">
        <div className={`chat__aside-foto producto__foto--${publicacion.banda}`}>
          <Imagen src={publicacion.foto} alt={publicacion.titulo} width={400} height={300} />
        </div>
        <h2>{publicacion.titulo}</h2>
        <p className="chat__aside-precio">{formatoPrecio(publicacion.precio)}</p>
        <span className="etiqueta-negociable">Negociable</span>
        <button type="button" className="btn btn--fogata" onClick={irAOferta}>
          Hacer oferta
        </button>
        <Link to={`/publicacion/${publicacion.id}`} className="btn btn--contorno">
          Ver publicación
        </Link>
        <p className="chat__aside-nota">Coordina la entrega en un lugar público y confirma el estado del artículo antes de pagar.</p>
      </aside>
    </div>
  )
}
