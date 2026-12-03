import { useState, type FormEvent } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { IconArrowLeft, IconInfo } from '../components/Icons'
import { conversacionDe } from '../data/chat'
import { buscarDetalle, formatoPrecio } from '../data/mock'
import { useDocumentTitle } from '../hooks/useDocumentTitle'
import { NoEncontrada } from './Pendiente'
import { Imagen } from '../components/Imagen'

const ATAJOS = [5, 10, 15]
const puntos = (n: number) => (n ? new Intl.NumberFormat('es-CO').format(n) : '')
const redondear = (n: number) => Math.round(n / 1000) * 1000

/** Hacer oferta: monto con atajos de descuento y mensaje opcional. */
export function Oferta() {
  const { id = '' } = useParams()
  const navigate = useNavigate()
  const d = buscarDetalle(id)
  const [monto, setMonto] = useState(() => (d ? redondear(d.publicacion.precio * 0.9) : 0))
  const [mensaje, setMensaje] = useState('')
  useDocumentTitle('Hacer oferta · Akampar')

  if (!d) return <NoEncontrada />
  const { publicacion: p, vendedor: v } = d
  const primerNombre = v.nombre.split(' ')[0]
  const conv = conversacionDe(p.id)

  const dif = p.precio > 0 ? Math.round((1 - monto / p.precio) * 100) : 0
  const invalido = monto <= 0 || monto > p.precio
  const nota =
    monto <= 0
      ? 'Escribe cuánto quieres ofrecer'
      : monto > p.precio
        ? 'La oferta no puede superar el precio publicado'
        : dif <= 0
          ? 'Ofreces el precio publicado'
          : `${dif}% menos que el precio publicado`

  const enviar = (e: FormEvent) => {
    e.preventDefault()
    if (invalido) return
    void navigate(`/chat/${conv.id}`, { state: { oferta: { conversacion: conv.id, monto, original: p.precio, mensaje: mensaje.trim() } } })
  }

  return (
    <div className="contenedor oferta">
      <header className="oferta__movil">
        <button type="button" className="oferta__atras" aria-label="Volver" onClick={() => void navigate(-1)}>
          <IconArrowLeft />
        </button>
        <h1>Hacer oferta</h1>
      </header>

      <nav className="detalle__migas oferta__migas" aria-label="Ruta">
        <Link to="/">Inicio</Link>
        <span aria-hidden>/</span>
        <Link to={`/publicacion/${p.id}`}>{p.titulo}</Link>
        <span aria-hidden>/</span>
        <b>Hacer oferta</b>
      </nav>

      <div className="oferta__grid">
        <section className="oferta__producto" aria-label="Producto">
          <div className={`oferta__foto producto__foto--${p.banda}`}>
            <Imagen src={p.foto} alt={p.titulo} width={400} height={300} prioridad />
          </div>
          <div className="oferta__datos">
            <h2>{d.ficha.some(([k]) => k === 'Talla') ? `${p.titulo}, talla ${d.ficha.find(([k]) => k === 'Talla')?.[1]}` : p.titulo}</h2>
            <p>
              {primerNombre} P. · {p.estado} · {p.km} km
            </p>
            <div className="oferta__publicado">
              <span>Precio publicado</span>
              <b>{formatoPrecio(p.precio)}</b>
            </div>
          </div>
        </section>

        <form className="oferta__form" onSubmit={enviar}>
          <h1 className="oferta__titulo">Hacer oferta</h1>

          <label htmlFor="oferta-monto" className="oferta__rotulo">
            Tu oferta
          </label>
          <div className="oferta__monto">
            <span aria-hidden>$</span>
            <input
              id="oferta-monto"
              inputMode="numeric"
              autoComplete="off"
              value={puntos(monto)}
              aria-describedby="oferta-nota"
              onChange={(e) => setMonto(Number(e.target.value.replace(/\D/g, '').slice(0, 9)))}
            />
          </div>
          <p id="oferta-nota" className={invalido ? 'oferta__nota oferta__nota--error' : 'oferta__nota'} role="status">
            {nota}
          </p>

          <div className="oferta__atajos" role="group" aria-label="Atajos de descuento">
            {ATAJOS.map((a) => {
              const valor = redondear(p.precio * (1 - a / 100))
              return (
                <button key={a} type="button" aria-pressed={monto === valor} className={monto === valor ? 'activo' : ''} onClick={() => setMonto(valor)}>
                  −{a}% · {formatoPrecio(valor)}
                </button>
              )
            })}
            <button type="button" aria-pressed={monto === p.precio} className={monto === p.precio ? 'activo' : ''} onClick={() => setMonto(p.precio)}>
              Precio completo
            </button>
          </div>

          <label htmlFor="oferta-mensaje" className="oferta__etiqueta">
            Mensaje (opcional)
          </label>
          <textarea
            id="oferta-mensaje"
            rows={3}
            maxLength={300}
            value={mensaje}
            placeholder={`Hola ${primerNombre}, me interesa. ¿Podemos encontrarnos esta semana?`}
            onChange={(e) => setMensaje(e.target.value)}
          />
          <p className="oferta__info">
            <IconInfo /> El vendedor podrá aceptarla, rechazarla o enviarte una contraoferta.
          </p>

          <button type="submit" className="btn btn--fogata oferta__enviar" disabled={invalido}>
            Enviar oferta
          </button>
        </form>
      </div>
    </div>
  )
}
