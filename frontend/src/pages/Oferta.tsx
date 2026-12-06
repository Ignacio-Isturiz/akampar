import { useState, type FormEvent } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { IconArrowLeft, IconInfo } from '../components/Icons'
import { conversacionDe } from '../data/chat'
import { EsqueletoPagina } from '../components/Esqueletos'
import { Imagen } from '../components/Imagen'
import { nombreCiudad } from '../data/ciudades'
import { formatoPrecio } from '../data/mock'
import { useCarga } from '../hooks/useCarga'
import { useDocumentTitle } from '../hooks/useDocumentTitle'
import { ApiError } from '../lib/api'
import { detallePublicacion, type Detalle } from '../lib/publicaciones'
import { NoEncontrada } from './Pendiente'

const ATAJOS = [5, 10, 15]
const puntos = (n: number) => (n ? new Intl.NumberFormat('es-CO').format(n) : '')
const redondear = (n: number) => Math.round(n / 1000) * 1000

/** Hacer oferta: carga la publicación y muestra el formulario. */
export function Oferta() {
  const { id = '' } = useParams()
  const { datos, cargando, fallo, error, reintentar } = useCarga(() => detallePublicacion(id), id)
  useDocumentTitle('Hacer oferta · Akampar')

  if (cargando) return <EsqueletoPagina />
  if (fallo && error instanceof ApiError && error.status === 404) return <NoEncontrada />
  if (fallo || !datos) {
    return (
      <section className="contenedor listado-aviso" role="alert">
        <h1>No pudimos cargar la publicación</h1>
        <button type="button" className="btn" onClick={reintentar}>
          Reintentar
        </button>
      </section>
    )
  }
  return <FormularioOferta p={datos} />
}

/** Monto con atajos de descuento y mensaje opcional. */
function FormularioOferta({ p }: { p: Detalle }) {
  const navigate = useNavigate()
  const v = p.vendedor
  const [monto, setMonto] = useState(() => redondear(p.precio * 0.9))
  const [mensaje, setMensaje] = useState('')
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
          <div className="oferta__foto producto__foto--real">
            {p.fotos[0] && <Imagen src={p.fotos[0]} alt={p.titulo} width={400} height={300} prioridad />}
          </div>
          <div className="oferta__datos">
            <h2>{p.ficha.some(([k]) => k === 'Talla') ? `${p.titulo}, talla ${p.ficha.find(([k]) => k === 'Talla')?.[1]}` : p.titulo}</h2>
            <p>
              {primerNombre} · {p.estado} · {nombreCiudad(p.ciudad)}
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
