import { Estado } from '../components/Estado'
import { Falla } from '../components/Falla'
import { Animado } from '../components/Animado'
import { useState, type SubmitEvent } from 'react'
import { Link, useLocation, useNavigate, useParams } from 'react-router'
import { IconArrowLeft, IconInfo } from '../components/Icons'
import { EsqueletoPagina } from '../components/Esqueletos'
import { Imagen } from '../components/Imagen'
import { nombreCiudad } from '../data/ciudades'
import { formatoPrecio } from '../data/mock'
import { useCarga } from '../hooks/useCarga'
import { useDocumentTitle } from '../hooks/useDocumentTitle'
import { ApiError } from '../lib/api'
import { errorDeMonto, iniciarChat } from '../lib/chat'
import { detallePublicacion, mensajeDeError, type Detalle } from '../lib/publicaciones'
import { useSesion } from '../lib/sesion'
import { NoDisponible } from './Pendiente'

const ATAJOS = [5, 10, 15]
const puntos = (n: number) => (n ? new Intl.NumberFormat('es-CO').format(n) : '')
const redondear = (n: number) => Math.round(n / 1000) * 1000

/** Hacer oferta: carga la publicación y muestra el formulario. */
export function Oferta() {
  const { id = '' } = useParams()
  const { datos, cargando, fallo, error, reintentar } = useCarga(() => detallePublicacion(id), id)
  useDocumentTitle('Hacer oferta · Akampar')

  if (cargando) return <EsqueletoPagina />
  if (fallo && error instanceof ApiError && error.status === 404) return <NoDisponible />
  if (fallo || !datos) {
    return (
      <section className="contenedor">
        <Falla titulo="No pudimos cargar la publicación" nivel="h1" error={error} onReintentar={reintentar} />
      </section>
    )
  }
  return <Ofertable p={datos} />
}

/** Solo se muestra el formulario si de verdad se puede ofertar. */
function Ofertable({ p }: Readonly<{ p: Detalle }>) {
  const { usuario } = useSesion()
  const motivo =
    (usuario?.id === p.vendedor.id && 'Es tu propia publicación.') ||
    (p.reservada && 'Está reservado: hay un acuerdo en curso.') ||
    (!p.negociable && 'Esta publicación no acepta ofertas.')
  if (!motivo) return <FormularioOferta p={p} />
  return (
    <section className="contenedor">
      <Estado nivel="h1" foto="candado" titulo="No puedes ofertar" texto={motivo}>
        <Link to={`/publicacion/${p.id}`} className="btn">
          Volver a la publicación
        </Link>
      </Estado>
    </section>
  )
}

/** Monto con atajos de descuento y mensaje opcional. */
function FormularioOferta({ p }: Readonly<{ p: Detalle }>) {
  const navigate = useNavigate()
  const v = p.vendedor
  const [monto, setMonto] = useState(() => redondear(p.precio * 0.9))
  const [mensaje, setMensaje] = useState('')
  const primerNombre = v.nombre.split(' ')[0]
  const [enviando, setEnviando] = useState(false)
  const { state } = useLocation()
  const [error, setError] = useState('')

  const dif = p.precio > 0 ? Math.round((1 - monto / p.precio) * 100) : 0
  const invalido = errorDeMonto(monto, p.precio)
  const nota = invalido || (dif <= 0 ? 'Ofreces el precio publicado' : `${dif}% menos que el precio publicado`)

  const enviar = async (e: SubmitEvent) => {
    e.preventDefault()
    if (invalido) return
    setEnviando(true)
    setError('')
    try {
      const id = await iniciarChat({ publicacionId: p.id, monto, texto: mensaje.trim() || undefined })
      if ((state as { desdeChat?: boolean } | null)?.desdeChat) void navigate(-1)
      else void navigate(`/chat/${id}`, { replace: true })
    } catch (error_) {
      setError(mensajeDeError(error_))
      setEnviando(false)
    }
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

        <form className="oferta__form" onSubmit={(e) => void enviar(e)}>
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
          <p id="oferta-nota" className={invalido ? 'oferta__nota oferta__nota--error' : 'oferta__nota'}>
            <output>
              {nota}
            </output>
          </p>

          <fieldset className="oferta__atajos" aria-label="Atajos de descuento">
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
          </fieldset>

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
            <IconInfo /> El vendedor tiene 48 horas para aceptarla, rechazarla o contraofertar. Si acepta, tienen 24
            horas para verse.
          </p>
          {error && (
            <p className="oferta__nota oferta__nota--error" role="alert">
              {error}
            </p>
          )}

          <button type="submit" className="btn btn--fogata oferta__enviar" disabled={enviando || Boolean(invalido)}>
            <Animado>{enviando ? 'Enviando…' : 'Enviar oferta'}</Animado>
          </button>
        </form>
      </div>
    </div>
  )
}
