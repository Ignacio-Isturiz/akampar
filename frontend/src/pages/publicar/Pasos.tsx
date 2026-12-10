import { ActivarAvisos } from '../../components/ActivarAvisos'
import { useRef, useState, type ChangeEvent, type ReactNode } from 'react'
import { Link, Navigate, useLocation, useNavigate, useOutletContext } from 'react-router'
import { EnlaceExterno } from '../../components/EnlaceExterno'
import { IconArrowLeft, IconCamera, IconCheckCircle, IconClose, IconInfo, IconPin, IconPlus } from '../../components/Icons'
import { useTactil } from '../../hooks/useTactil'
import { COLORES } from '../../data/busqueda'
import { formatoPrecio } from '../../data/mock'
import { elegida, ficha as fichaCatalogo, seleccionValida, type Categoria } from '../../lib/catalogo'
import { URL_PRIVACIDAD, URL_TERMINOS } from '../../lib/legal'
import { PROHIBIDO } from '../../lib/prohibido'
import { CamposCategoria } from './CamposCategoria'
import { MensajeError } from './MensajeError'
import { MAX_FOTOS, type Borrador, type ContextoPublicar, type Entrega, type Resultado } from './PublicarLayout'

const ESTADOS = ['Como nuevo', 'Buen estado', 'Usado', 'Para reparar']
const ENTREGAS: { valor: Entrega; etiqueta: string }[] = [
  { valor: 'persona', etiqueta: 'En persona' },
  { valor: 'envio', etiqueta: 'Envío' },
  { valor: 'ambas', etiqueta: 'Ambas' },
]
const ETIQUETA_ENTREGA: Record<Entrega, string> = { persona: 'Entrega en persona', envio: 'Envío', ambas: 'Entrega y envío' }

const puntos = (n: number) => (n ? new Intl.NumberFormat('es-CO').format(n) : '')
const soloNumero = (v: string) => Number(v.replace(/\D/g, '').slice(0, 9))

function erroresInfo(b: Borrador) {
  const e: Partial<Record<'titulo' | 'estado' | 'descripcion', string>> = {}
  if (b.titulo.trim().length < 5) e.titulo = 'Escribe un título de al menos 5 caracteres'
  else if (PROHIBIDO.test(b.titulo)) e.titulo = 'Este tipo de artículo no está permitido en Akampar'
  if (!b.estado) e.estado = 'Elige el estado del artículo'
  if (b.descripcion.trim().length < 10) e.descripcion = 'Cuenta un poco más (mínimo 10 caracteres)'
  else if (PROHIBIDO.test(b.descripcion)) e.descripcion = 'La publicación incluye contenido no permitido en Akampar'
  return e
}

function erroresPrecio(b: Borrador) {
  const e: Partial<Record<'precio' | 'precioMinimo', string>> = {}
  if (b.precio <= 0) e.precio = 'Escribe el precio de venta'
  if (b.aceptaOfertas && b.precioMinimo > b.precio) e.precioMinimo = 'El precio mínimo no puede superar el precio de venta'
  return e
}

const useCtx = () => useOutletContext<ContextoPublicar>()
/** Falta algo del paso 2. Sin catálogo aún (null) no se puede juzgar la categoría. */
const infoIncompleta = (b: Borrador, categorias: Categoria[] | null) =>
  Object.keys(erroresInfo(b)).length > 0 || (categorias !== null && !seleccionValida(categorias, b))

/** Las categorías se piden al servidor: mientras llegan, o si no hay conexión, se explica. */
/** Color principal del artículo (opcional): con él aparece en el filtro de color de Buscar. */
function CampoColor({ valor, onCambio }: { valor: string; onCambio: (color: string) => void }) {
  return (
    <fieldset className="publicar__campo">
      <legend>
        Color <small>(opcional)</small>
      </legend>
      <div className="publicar__chips publicar__colores" role="radiogroup" aria-label="Color">
        {COLORES.map((c) => (
          <label key={c.nombre} className={`publicar__chip${valor === c.nombre ? ' activo' : ''}`}>
            <input type="radio" name="color" value={c.nombre} checked={valor === c.nombre} onChange={() => onCambio(c.nombre)} />
            <span className="publicar__muestra" style={{ background: c.muestra }} aria-hidden />
            {c.nombre}
          </label>
        ))}
        {valor && (
          <button type="button" className="publicar__chip publicar__quitar-color" onClick={() => onCambio('')}>
            Sin color
          </button>
        )}
      </div>
    </fieldset>
  )
}

function SinCategorias({ fallo, vacio, reintentar }: { fallo: boolean; vacio: boolean; reintentar: () => void }) {
  if (vacio) return <p className="publicar__nota">Por ahora no hay categorías disponibles para publicar.</p>
  if (!fallo) return <p className="publicar__nota" role="status">Cargando categorías…</p>
  return (
    <div role="alert">
      <p className="publicar__error">No pudimos cargar las categorías. Revisa tu conexión.</p>
      <button type="button" className="btn btn--contorno" onClick={reintentar}>
        Reintentar
      </button>
    </div>
  )
}

/** Tarjeta «Así lo verán los compradores» (solo web, a la derecha de los pasos). */
function TarjetaPrevia({ b }: { b: Borrador }) {
  const { ciudad } = useCtx()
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
        <p>{[b.estado || 'Estado', ciudad].join(' · ')}</p>
      </article>
    </aside>
  )
}

function Pie({ children }: { children: ReactNode }) {
  return <div className="publicar__pie">{children}</div>
}

/* ---------------------------------- Paso 1 ---------------------------------- */

export function PasoFotos() {
  const { borrador: b, agregarFotos, quitarFoto, hacerPrincipal, base } = useCtx()
  const navigate = useNavigate()
  const entrada = useRef<HTMLInputElement>(null)
  const camara = useRef<HTMLInputElement>(null)
  const tactil = useTactil()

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
          {!lleno && tactil && (
            <li>
              <button type="button" className="publicar__agregar" onClick={() => camara.current?.click()}>
                <IconCamera />
                <span>Tomar foto</span>
              </button>
            </li>
          )}
          {!lleno && (
            <li>
              <button type="button" className="publicar__agregar" onClick={() => entrada.current?.click()}>
                <IconPlus />
                <span>{tactil ? 'Galería' : 'Agregar fotos'}</span>
              </button>
            </li>
          )}
        </ul>
        {/* Selectores del sistema, sin permisos amplios. El de galería (multiple) en Android 13+ abre el selector de
            fotos, que no ofrece cámara; por eso la cámara va aparte con `capture`. */}
        <input ref={entrada} type="file" accept="image/*" multiple hidden onChange={elegir} />
        <input ref={camara} type="file" accept="image/*" capture="environment" hidden onChange={elegir} data-testid="entrada-camara" />

        <PermisoIA />

        <p className="publicar__tip">
          <IconInfo /> Tip: fotografía con luz natural y muestra los detalles de uso. La primera foto es la que ven en el listado.
        </p>

        <Pie>
          {b.fotos.length === 0 && <span className="publicar__falta">Agrega al menos una foto</span>}
          <button type="button" className="btn publicar__sig" disabled={b.fotos.length === 0} onClick={() => void navigate(`${base}/informacion`)}>
            Siguiente
          </button>
        </Pie>
      </section>
      <TarjetaPrevia b={b} />
    </div>
  )
}

/* ---------------------------------- Paso 2 ---------------------------------- */

/**
 * Aviso y permiso para analizar la foto principal con IA. Se pregunta una vez, de forma explícita, antes de
 * enviar nada al proveedor (Apple 5.1.2(i) y Google Play lo exigen); después el análisis es automático.
 */
export function PermisoIA() {
  const { borrador: b, ia, editando } = useCtx()
  if (editando || ia.permiso !== null || b.fotos.length === 0) return null
  return (
    <section className="publicar__ia" aria-labelledby="pub-ia-t">
      <h3 id="pub-ia-t">¿Autocompletar con inteligencia artificial?</h3>
      <p>
        Analizamos tu foto principal con IA (Groq, nuestro proveedor) para proponerte el título, la descripción y la categoría. Solo se envía esa foto, nada más de tu cuenta. Revisa lo que sugiera antes de publicar. Más en la{' '}
        <EnlaceExterno href={URL_PRIVACIDAD}>Política de privacidad</EnlaceExterno> y los <EnlaceExterno href={URL_TERMINOS}>Términos</EnlaceExterno>.
      </p>
      <div className="publicar__ia-acciones">
        <button type="button" className="btn" onClick={() => ia.decidir('si')}>
          Sí, autocompletar
        </button>
        <button type="button" className="btn btn--contorno" onClick={() => ia.decidir('no')}>
          No, gracias
        </button>
      </div>
    </section>
  )
}

/** Estado del autocompletado: deja claro cuándo trabaja la IA y permite reintentar o desactivarla. */
function EstadoIA() {
  const { ia } = useCtx()
  if (ia.permiso !== 'si' || ia.estado === 'reposo') return null
  return (
    <div className="publicar__ia" aria-live="polite">
      {ia.estado === 'trabajando' ? (
        <p className="publicar__ia-nota">
          <IconInfo /> Autocompletando con inteligencia artificial a partir de tu foto…
        </p>
      ) : (
        <>
          <p className={ia.estado === 'error' ? 'publicar__error' : 'publicar__ia-nota'} role={ia.estado === 'error' ? 'alert' : 'status'}>
            {ia.estado === 'listo' && <IconInfo />} {ia.mensaje}
          </p>
          <div className="publicar__ia-acciones">
            <button type="button" className="btn btn--contorno" onClick={ia.reintentar}>
              {ia.estado === 'error' ? 'Reintentar' : 'Volver a autocompletar'}
            </button>
            <button type="button" className="btn btn--contorno" onClick={() => ia.decidir('no')}>
              Desactivar IA
            </button>
          </div>
        </>
      )}
    </div>
  )
}

function EtiquetaIA({ campo }: { campo: 'titulo' | 'descripcion' }) {
  const { ia } = useCtx()
  return ia.sugeridos.has(campo) ? <span className="publicar__ia-tag">Sugerido por IA</span> : null
}

export function PasoInformacion() {
  const { borrador: b, cambiar, catalogo, ia, base } = useCtx()
  const { categorias } = catalogo
  const navigate = useNavigate()
  // Si otro paso devolvió aquí, lo que falta se marca desde el principio.
  const devuelto = Boolean((useLocation().state as { revisar?: boolean } | null)?.revisar)
  const [intentado, setIntentado] = useState(devuelto)
  if (b.fotos.length === 0) return <Navigate to={base} replace />

  const e = erroresInfo(b)
  const ver = (k: keyof typeof e) => (intentado ? e[k] : undefined)
  const siguiente = () => {
    setIntentado(true)
    if (categorias?.length && !infoIncompleta(b, categorias)) void navigate(`${base}/precio`)
  }

  return (
    <div className="publicar__cols">
      <form className="publicar__panel" noValidate onSubmit={(ev) => (ev.preventDefault(), siguiente())}>
        <EstadoIA />
        <div className="publicar__campo">
          <label htmlFor="pub-titulo">
            Título <EtiquetaIA campo="titulo" />
          </label>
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

        {categorias?.length ? (
          <CamposCategoria categorias={categorias} borrador={b} cambiar={cambiar} intentado={intentado} categoriaSugerida={ia.sugeridos.has('categoria')} />
        ) : (
          <SinCategorias fallo={catalogo.fallo} vacio={categorias !== null} reintentar={catalogo.reintentar} />
        )}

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

        <CampoColor valor={b.color} onCambio={(color) => cambiar({ color })} />

        <div className="publicar__campo">
          <label htmlFor="pub-desc">
            Descripción <EtiquetaIA campo="descripcion" />
          </label>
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
  const { borrador: b, cambiar, catalogo, ciudad, base } = useCtx()
  const navigate = useNavigate()
  const [intentado, setIntentado] = useState(false)
  if (b.fotos.length === 0) return <Navigate to={base} replace />
  if (infoIncompleta(b, catalogo.categorias)) return <Navigate to={`${base}/informacion`} state={{ revisar: true }} replace />

  const e = erroresPrecio(b)
  const ver = (k: keyof typeof e) => (intentado ? e[k] : undefined)
  const siguiente = () => {
    setIntentado(true)
    if (Object.keys(e).length === 0) void navigate(`${base}/vista-previa`)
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
          <IconPin /> {ciudad} · solo mostramos tu ciudad, nunca tu dirección.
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

const textoPublicar = ({ enviando, progreso, editando }: ContextoPublicar) => {
  if (!enviando) return editando ? 'Guardar cambios' : 'Publicar artículo'
  if (progreso) return `Subiendo fotos ${progreso.hechas}/${progreso.total}…`
  return editando ? 'Guardando…' : 'Publicando…'
}

export function VistaPrevia() {
  const ctx = useCtx()
  const { borrador: b, publicar, catalogo, ciudad, enviando, error, base, editando } = ctx
  const categorias = catalogo.categorias ?? []
  const navigate = useNavigate()
  if (b.fotos.length === 0) return <Navigate to={base} replace />
  // Si el panel cambió la categoría o sus datos mientras tanto, se vuelve a completar.
  if (infoIncompleta(b, categorias)) return <Navigate to={`${base}/informacion`} state={{ revisar: true }} replace />
  if (Object.keys(erroresPrecio(b)).length > 0) return <Navigate to={`${base}/precio`} replace />

  const volver = () => void navigate(`${base}/precio`)
  const { principal, sub } = elegida(categorias, b)
  const ficha: [string, string][] = [
    ...fichaCatalogo(categorias, b),
    ['Estado', b.estado],
    ...(b.color ? ([['Color', b.color]] as [string, string][]) : []),
    ...(b.aceptaOfertas && b.precioMinimo ? ([['Precio mínimo (solo tú)', formatoPrecio(b.precioMinimo)]] as [string, string][]) : []),
  ]

  return (
    <div className="publicar__previa-pag">
      <header className="publicar__movil publicar__movil--previa">
        <button type="button" className="oferta__atras" aria-label="Volver" onClick={volver}>
          <IconArrowLeft />
        </button>
        <h1>Vista previa</h1>
        <button type="button" className="publicar__editar" onClick={() => void navigate(base)}>
          Editar
        </button>
      </header>

      <nav className="detalle__migas publicar__migas" aria-label="Ruta">
        <Link to="/">Inicio</Link>
        <span aria-hidden>/</span>
        <Link to={base}>{editando ? 'Editar publicación' : 'Vender un artículo'}</Link>
        <span aria-hidden>/</span>
        <b>Vista previa</b>
      </nav>
      <div className="publicar__cabeza">
        <h1 className="publicar__titulo">{editando ? 'Revisa tus cambios' : 'Vista previa de tu publicación'}</h1>
        <div className="publicar__acciones">
          <button type="button" className="btn btn--contorno" onClick={() => void navigate(base)}>
            Editar
          </button>
          <button type="button" className="btn btn--fogata" disabled={enviando} onClick={publicar}>
            {textoPublicar(ctx)}
          </button>
        </div>
      </div>
      {error && (
        <p className="publicar__error" role="alert">
          {error}
        </p>
      )}

      <div className="publicar__detalle">
        <div className="publicar__gran-foto producto__foto--verde">
          <img src={b.fotos[0].url} alt={b.titulo.trim()} />
          <span className="publicar__cat">{[principal?.nombre, sub?.nombre].filter(Boolean).join(' · ')}</span>
        </div>
        <div className="publicar__info">
          <h2>{b.titulo.trim()}</h2>
          <p className="publicar__linea-precio">
            <b>{formatoPrecio(b.precio)}</b>
            {b.aceptaOfertas && <span className="publicar__negociable publicar__negociable--linea">Negociable</span>}
          </p>
          <ul className="publicar__etiquetas">
            <li>{b.estado}</li>
            <li>{ETIQUETA_ENTREGA[b.entrega]}</li>
            <li>{ciudad}</li>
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
            {editando
              ? 'Si cambias fotos, título, descripción, categoría o marca, la revisamos antes de mostrarla otra vez.'
              : 'Revisamos cada artículo antes de mostrarlo.'}
          </p>
          <p className="publicar__legal">
            Al {editando ? 'guardar' : 'publicar'} aceptas los <EnlaceExterno href={URL_TERMINOS}>Términos</EnlaceExterno> y la <EnlaceExterno href={URL_PRIVACIDAD}>Política de privacidad</EnlaceExterno>. No se permiten armas, drogas ni productos falsificados.
          </p>
        </div>
      </div>

      <div className="publicar__pie publicar__pie--previa">
        <button type="button" className="btn btn--fogata publicar__sig" disabled={enviando} onClick={publicar}>
          {textoPublicar(ctx)}
        </button>
      </div>
    </div>
  )
}

/* -------------------------------- Publicado -------------------------------- */

/** Qué contar al terminar según en qué quedó: nueva o con cambios de contenido va a revisión. */
function exitoDe({ titulo, situacion = 'revision' }: Resultado, editando: boolean) {
  if (situacion === 'revision') {
    return {
      encabezado: editando ? 'Cambios en revisión' : '¡Recibimos tu artículo!',
      texto: `Estamos revisando «${titulo}». Nadie la ve todavía: te avisaremos cuando se publique o si no se puede.`,
    }
  }
  return {
    encabezado: '¡Cambios guardados!',
    texto:
      situacion === 'pausada'
        ? `Guardamos los cambios de «${titulo}». Sigue en pausa: reactívala desde tu perfil cuando quieras que se vea.`
        : `Guardamos los cambios de «${titulo}». Los compradores ya ven la versión nueva.`,
  }
}

export function Publicado() {
  const { publicado, base, editando } = useCtx()
  if (!publicado) return <Navigate to={base} replace />
  const { encabezado, texto } = exitoDe(publicado, editando)
  return (
    <section className="publicar__exito" aria-live="polite">
      <IconCheckCircle />
      <h1>{encabezado}</h1>
      <p>{texto}</p>
      {(publicado.situacion ?? 'revision') === 'revision' && <ActivarAvisos />}
      {publicado.situacion === 'activa' && (
        <Link to={`/publicacion/${publicado.id}`} className="btn">
          Ver mi publicación
        </Link>
      )}
      <Link to="/perfil" className="btn btn--contorno">
        Mis publicaciones
      </Link>
    </section>
  )
}
