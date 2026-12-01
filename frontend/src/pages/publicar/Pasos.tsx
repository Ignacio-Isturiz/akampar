import { useRef, useState, type ChangeEvent, type ReactNode } from 'react'
import { Link, Navigate, useNavigate, useOutletContext } from 'react-router'
import { EnlaceExterno } from '../../components/EnlaceExterno'
import { IconArrowLeft, IconCheckCircle, IconClose, IconInfo, IconPin, IconPlus } from '../../components/Icons'
import { CATEGORIAS, UBICACION, formatoPrecio } from '../../data/mock'
import { URL_PRIVACIDAD, URL_TERMINOS } from '../../lib/legal'
import { MAX_FOTOS, type Borrador, type ContextoPublicar, type Entrega } from './PublicarLayout'

const ESTADOS = ['Como nuevo', 'Buen estado', 'Usado', 'Para reparar']
const ENTREGAS: { valor: Entrega; etiqueta: string }[] = [
  { valor: 'persona', etiqueta: 'En persona' },
  { valor: 'envio', etiqueta: 'Envío' },
  { valor: 'ambas', etiqueta: 'Ambas' },
]
const ETIQUETA_ENTREGA: Record<Entrega, string> = { persona: 'Entrega en persona', envio: 'Envío', ambas: 'Entrega y envío' }

// Filtro básico de catálogo prohibido (Apple 1.2 / Google UGC). La moderación real va en el backend.
const PROHIBIDO = /\b(armas? de fuego|pistolas?|revolver|revólver|rifles?|municion(?:es)?|munición|marihuana|cocaina|cocaína|drogas?|falsificad[oa]s?|replicas? de marca|réplicas? de marca)\b/i

const puntos = (n: number) => (n ? new Intl.NumberFormat('es-CO').format(n) : '')
const soloNumero = (v: string) => Number(v.replace(/\D/g, '').slice(0, 9))

function erroresInfo(b: Borrador) {
  const e: Partial<Record<'titulo' | 'categoria' | 'estado' | 'descripcion', string>> = {}
  if (b.titulo.trim().length < 5) e.titulo = 'Escribe un título de al menos 5 caracteres'
  else if (PROHIBIDO.test(b.titulo)) e.titulo = 'Este tipo de artículo no está permitido en Akampar'
  if (!b.categoria) e.categoria = 'Elige una categoría'
  if (!b.estado) e.estado = 'Elige el estado del artículo'
  if (b.descripcion.trim().length < 10) e.descripcion = 'Cuenta un poco más (mínimo 10 caracteres)'
  else if (PROHIBIDO.test(b.descripcion)) e.descripcion = 'La descripción incluye contenido no permitido en Akampar'
  return e
}

function erroresPrecio(b: Borrador) {
  const e: Partial<Record<'precio' | 'precioMinimo', string>> = {}
  if (b.precio <= 0) e.precio = 'Escribe el precio de venta'
  if (b.aceptaOfertas && b.precioMinimo > b.precio) e.precioMinimo = 'El precio mínimo no puede superar el precio de venta'
  return e
}

const useCtx = () => useOutletContext<ContextoPublicar>()
const nombreCategoria = (slug: string) => CATEGORIAS.find((c) => c.slug === slug)?.nombre ?? ''
const tituloCompleto = (b: Borrador) => (b.talla.trim() ? `${b.titulo.trim()}, talla ${b.talla.trim()}` : b.titulo.trim())

/** Tarjeta «Así lo verán los compradores» (solo web, a la derecha de los pasos). */
function TarjetaPrevia({ b }: { b: Borrador }) {
  return (
    <aside className="publicar__previa" aria-label="Así lo verán los compradores">
      <h2>Así lo verán los compradores</h2>
      <article className="publicar__tarjeta">
        <div className="publicar__tarjeta-foto producto__foto--verde">
          {b.fotos[0] ? <img src={b.fotos[0].url} alt="" /> : <span className="publicar__vacia">Tu foto principal</span>}
          {b.aceptaOfertas && <span className="publicar__negociable">Negociable</span>}
        </div>
        <h3>{b.titulo.trim() || 'Título de tu artículo'}</h3>
        <b>{b.precio ? formatoPrecio(b.precio) : '$0'}</b>
        <p>{[b.estado || 'Estado', UBICACION.zona.split(',')[0]].join(' · ')}</p>
      </article>
    </aside>
  )
}

function Pie({ children }: { children: ReactNode }) {
  return <div className="publicar__pie">{children}</div>
}

function MensajeError({ id, texto }: { id: string; texto?: string }) {
  return (
    <p id={id} className="publicar__error" role="alert" hidden={!texto}>
      {texto}
    </p>
  )
}

/* ---------------------------------- Paso 1 ---------------------------------- */

export function PasoFotos() {
  const { borrador: b, agregarFotos, quitarFoto, hacerPrincipal } = useCtx()
  const navigate = useNavigate()
  const entrada = useRef<HTMLInputElement>(null)

  const elegir = (e: ChangeEvent<HTMLInputElement>) => {
    agregarFotos(Array.from(e.target.files ?? []))
    e.target.value = '' // permite volver a elegir la misma foto
  }
  const lleno = b.fotos.length >= MAX_FOTOS

  return (
    <div className="publicar__cols">
      <section className="publicar__panel" aria-labelledby="pub-fotos">
        <p id="pub-fotos" className="publicar__ayuda">
          Agrega hasta {MAX_FOTOS} fotos. La primera será la principal.
        </p>
        <ul className="publicar__fotos">
          {b.fotos.map((f, i) => (
            <li key={f.id} className="publicar__foto">
              <img src={f.url} alt={`Foto ${i + 1} de ${b.fotos.length}`} />
              {i === 0 ? (
                <span className="publicar__principal">Principal</span>
              ) : (
                <button type="button" className="publicar__hacer" onClick={() => hacerPrincipal(f.id)}>
                  Hacer principal
                </button>
              )}
              <button type="button" className="publicar__quitar" aria-label={`Quitar foto ${i + 1}`} onClick={() => quitarFoto(f.id)}>
                <IconClose />
              </button>
            </li>
          ))}
          {!lleno && (
            <li>
              <button type="button" className="publicar__agregar" onClick={() => entrada.current?.click()}>
                <IconPlus />
                <span>Agregar fotos</span>
              </button>
            </li>
          )}
        </ul>
        {/* Selector del sistema: en Android/iOS abre la galería o la cámara sin pedir permisos amplios. */}
        <input ref={entrada} type="file" accept="image/*" multiple hidden onChange={elegir} />

        <p className="publicar__tip">
          <IconInfo /> Tip: fotografía con luz natural y muestra los detalles de uso. Quitamos el fondo por ti.
        </p>

        <Pie>
          {b.fotos.length === 0 && <span className="publicar__falta">Agrega al menos una foto</span>}
          <button type="button" className="btn publicar__sig" disabled={b.fotos.length === 0} onClick={() => void navigate('/publicar/informacion')}>
            Siguiente
          </button>
        </Pie>
      </section>
      <TarjetaPrevia b={b} />
    </div>
  )
}

/* ---------------------------------- Paso 2 ---------------------------------- */

export function PasoInformacion() {
  const { borrador: b, cambiar } = useCtx()
  const navigate = useNavigate()
  const [intentado, setIntentado] = useState(false)
  if (b.fotos.length === 0) return <Navigate to="/publicar" replace />

  const e = erroresInfo(b)
  const ver = (k: keyof typeof e) => (intentado ? e[k] : undefined)
  const siguiente = () => {
    setIntentado(true)
    if (Object.keys(e).length === 0) void navigate('/publicar/precio')
  }

  return (
    <div className="publicar__cols">
      <form className="publicar__panel" noValidate onSubmit={(ev) => (ev.preventDefault(), siguiente())}>
        <div className="publicar__campo">
          <label htmlFor="pub-titulo">Título</label>
          <input
            id="pub-titulo"
            value={b.titulo}
            maxLength={70}
            placeholder="Ej. Bicicleta MTB GW Zeta"
            autoComplete="off"
            aria-invalid={Boolean(ver('titulo'))}
            aria-describedby="pub-titulo-e"
            onChange={(ev) => cambiar({ titulo: ev.target.value })}
          />
          <MensajeError id="pub-titulo-e" texto={ver('titulo')} />
        </div>

        <fieldset className="publicar__campo">
          <legend>Categoría</legend>
          <div className="publicar__chips" role="radiogroup" aria-describedby="pub-cat-e">
            {CATEGORIAS.map((c) => (
              <label key={c.slug} className={`publicar__chip${b.categoria === c.slug ? ' activo' : ''}`}>
                <input type="radio" name="categoria" value={c.slug} checked={b.categoria === c.slug} onChange={() => cambiar({ categoria: c.slug })} />
                <img src={c.icono} alt="" width={28} height={28} />
                {c.nombre}
              </label>
            ))}
          </div>
          <MensajeError id="pub-cat-e" texto={ver('categoria')} />
        </fieldset>

        <div className="publicar__fila">
          <div className="publicar__campo">
            <label htmlFor="pub-marca">Marca</label>
            <input id="pub-marca" value={b.marca} maxLength={40} autoComplete="off" onChange={(ev) => cambiar({ marca: ev.target.value })} />
          </div>
          <div className="publicar__campo">
            <label htmlFor="pub-talla">Talla</label>
            <input id="pub-talla" value={b.talla} maxLength={12} autoComplete="off" onChange={(ev) => cambiar({ talla: ev.target.value })} />
          </div>
        </div>

        <div className="publicar__campo">
          <label htmlFor="pub-estado">Estado</label>
          <select id="pub-estado" value={b.estado} aria-invalid={Boolean(ver('estado'))} aria-describedby="pub-estado-e" onChange={(ev) => cambiar({ estado: ev.target.value })}>
            <option value="" disabled>
              Elige el estado
            </option>
            {ESTADOS.map((s) => (
              <option key={s}>{s}</option>
            ))}
          </select>
          <MensajeError id="pub-estado-e" texto={ver('estado')} />
        </div>

        <div className="publicar__campo">
          <label htmlFor="pub-desc">Descripción</label>
          <textarea
            id="pub-desc"
            rows={4}
            maxLength={600}
            value={b.descripcion}
            placeholder="Cuenta cómo está, qué incluye y cuánto lo usaste."
            aria-invalid={Boolean(ver('descripcion'))}
            aria-describedby="pub-desc-e"
            onChange={(ev) => cambiar({ descripcion: ev.target.value })}
          />
          <MensajeError id="pub-desc-e" texto={ver('descripcion')} />
        </div>

        <Pie>
          <button type="submit" className="btn publicar__sig">
            Siguiente
          </button>
        </Pie>
      </form>
      <TarjetaPrevia b={b} />
    </div>
  )
}

/* ---------------------------------- Paso 3 ---------------------------------- */

export function PasoPrecio() {
  const { borrador: b, cambiar } = useCtx()
  const navigate = useNavigate()
  const [intentado, setIntentado] = useState(false)
  if (b.fotos.length === 0) return <Navigate to="/publicar" replace />
  if (Object.keys(erroresInfo(b)).length > 0) return <Navigate to="/publicar/informacion" replace />

  const e = erroresPrecio(b)
  const ver = (k: keyof typeof e) => (intentado ? e[k] : undefined)
  const siguiente = () => {
    setIntentado(true)
    if (Object.keys(e).length === 0) void navigate('/publicar/vista-previa')
  }

  return (
    <div className="publicar__cols">
      <form className="publicar__panel" noValidate onSubmit={(ev) => (ev.preventDefault(), siguiente())}>
        <div className="publicar__campo">
          <label htmlFor="pub-precio">Precio de venta</label>
          <div className={`publicar__precio${ver('precio') ? ' publicar__precio--error' : ''}`}>
            <span aria-hidden>$</span>
            <input
              id="pub-precio"
              inputMode="numeric"
              autoComplete="off"
              value={puntos(b.precio)}
              placeholder="0"
              aria-invalid={Boolean(ver('precio'))}
              aria-describedby="pub-precio-e"
              onChange={(ev) => cambiar({ precio: soloNumero(ev.target.value) })}
            />
          </div>
          <MensajeError id="pub-precio-e" texto={ver('precio')} />
        </div>

        <div className="publicar__ofertas">
          <div className="publicar__interruptor">
            <div>
              <b id="pub-ofertas">Aceptar ofertas</b>
              <small>Los compradores podrán negociar</small>
            </div>
            <button type="button" role="switch" aria-checked={b.aceptaOfertas} aria-labelledby="pub-ofertas" className="publicar__switch" onClick={() => cambiar({ aceptaOfertas: !b.aceptaOfertas })} />
          </div>
          {b.aceptaOfertas && (
            <div className="publicar__campo">
              <label htmlFor="pub-min">Precio mínimo (opcional)</label>
              <input
                id="pub-min"
                inputMode="numeric"
                autoComplete="off"
                value={puntos(b.precioMinimo)}
                aria-invalid={Boolean(ver('precioMinimo'))}
                aria-describedby="pub-min-e pub-min-a"
                onChange={(ev) => cambiar({ precioMinimo: soloNumero(ev.target.value) })}
              />
              <p id="pub-min-a" className="publicar__nota">
                Solo tú lo ves. Rechazamos ofertas menores automáticamente.
              </p>
              <MensajeError id="pub-min-e" texto={ver('precioMinimo')} />
            </div>
          )}
        </div>

        <fieldset className="publicar__campo">
          <legend>¿Cómo lo entregas?</legend>
          <div className="publicar__segmentos" role="radiogroup">
            {ENTREGAS.map((o) => (
              <label key={o.valor} className={b.entrega === o.valor ? 'activo' : ''}>
                <input type="radio" name="entrega" value={o.valor} checked={b.entrega === o.valor} onChange={() => cambiar({ entrega: o.valor })} />
                {o.etiqueta}
              </label>
            ))}
          </div>
        </fieldset>

        <p className="publicar__zona">
          <IconPin /> {UBICACION.zona} · solo mostramos la zona aproximada.
        </p>

        <Pie>
          <button type="submit" className="btn publicar__sig">
            Ver vista previa
          </button>
        </Pie>
      </form>
      <TarjetaPrevia b={b} />
    </div>
  )
}

/* ------------------------------- Vista previa ------------------------------- */

export function VistaPrevia() {
  const { borrador: b, publicar } = useCtx()
  const navigate = useNavigate()
  if (b.fotos.length === 0) return <Navigate to="/publicar" replace />
  if (Object.keys(erroresInfo(b)).length > 0) return <Navigate to="/publicar/informacion" replace />
  if (Object.keys(erroresPrecio(b)).length > 0) return <Navigate to="/publicar/precio" replace />

  const volver = () => void navigate('/publicar/precio')
  const ficha: [string, string][] = [
    ['Marca', b.marca.trim() || '—'],
    ['Talla', b.talla.trim() || '—'],
    ['Estado', b.estado],
    ...(b.aceptaOfertas && b.precioMinimo ? ([['Precio mínimo (solo tú)', formatoPrecio(b.precioMinimo)]] as [string, string][]) : []),
  ]

  return (
    <div className="publicar__previa-pag">
      <header className="publicar__movil publicar__movil--previa">
        <button type="button" className="oferta__atras" aria-label="Volver" onClick={volver}>
          <IconArrowLeft />
        </button>
        <h1>Vista previa</h1>
        <button type="button" className="publicar__editar" onClick={() => void navigate('/publicar')}>
          Editar
        </button>
      </header>

      <nav className="detalle__migas publicar__migas" aria-label="Ruta">
        <Link to="/">Inicio</Link>
        <span aria-hidden>/</span>
        <Link to="/publicar">Vender un artículo</Link>
        <span aria-hidden>/</span>
        <b>Vista previa</b>
      </nav>
      <div className="publicar__cabeza">
        <h1 className="publicar__titulo">Vista previa de tu publicación</h1>
        <div className="publicar__acciones">
          <button type="button" className="btn btn--contorno" onClick={() => void navigate('/publicar')}>
            Editar
          </button>
          <button type="button" className="btn btn--fogata" onClick={publicar}>
            Publicar artículo
          </button>
        </div>
      </div>

      <div className="publicar__detalle">
        <div className="publicar__gran-foto producto__foto--verde">
          <img src={b.fotos[0].url} alt={b.titulo.trim()} />
          <span className="publicar__cat">{nombreCategoria(b.categoria)}</span>
        </div>
        <div className="publicar__info">
          <h2>{tituloCompleto(b)}</h2>
          <p className="publicar__linea-precio">
            <b>{formatoPrecio(b.precio)}</b>
            {b.aceptaOfertas && <span className="publicar__negociable publicar__negociable--linea">Negociable</span>}
          </p>
          <ul className="publicar__etiquetas">
            <li>{b.estado}</li>
            <li>{ETIQUETA_ENTREGA[b.entrega]}</li>
            <li>{UBICACION.zona.split(',')[0]}</li>
          </ul>
          <h3>Descripción</h3>
          <p className="publicar__descripcion">{b.descripcion.trim()}</p>
          <dl className="publicar__ficha">
            {ficha.map(([k, v]) => (
              <div key={k}>
                <dt>{k}</dt>
                <dd>{v}</dd>
              </div>
            ))}
          </dl>
          <p className="publicar__legal">
            Al publicar aceptas los <EnlaceExterno href={URL_TERMINOS}>Términos</EnlaceExterno> y la <EnlaceExterno href={URL_PRIVACIDAD}>Política de privacidad</EnlaceExterno>. No se permiten armas, drogas ni productos falsificados.
          </p>
        </div>
      </div>

      <div className="publicar__pie publicar__pie--previa">
        <button type="button" className="btn btn--fogata publicar__sig" onClick={publicar}>
          Publicar artículo
        </button>
      </div>
    </div>
  )
}

/* -------------------------------- Publicado -------------------------------- */

export function Publicado() {
  const { publicado, borrador: b } = useCtx()
  if (!publicado) return <Navigate to="/publicar" replace />
  return (
    <section className="publicar__exito" aria-live="polite">
      <IconCheckCircle />
      <h1>¡Tu artículo está publicado!</h1>
      <p>«{b.titulo.trim()}» ya aparece para quienes buscan equipo cerca de {UBICACION.zona.split(',')[0]}. Te avisaremos cuando alguien te escriba o haga una oferta.</p>
      <Link to="/perfil/operaciones" className="btn">
        Ver mis operaciones
      </Link>
      <Link to="/" className="btn btn--contorno">
        Volver al inicio
      </Link>
    </section>
  )
}
