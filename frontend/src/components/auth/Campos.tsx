import { useState, type InputHTMLAttributes, type ReactNode } from 'react'
import { buscarCiudades, ciudadExacta } from '../../data/ciudades'
import { REGLAS_CONTRASENA } from '../../lib/validacion'
import { IconAlert, IconCheck, IconEye, IconEyeOff, IconPin } from '../Icons'

type Marco = {
  id: string
  etiqueta: string
  error?: string
  ayuda?: ReactNode
  ok?: boolean
}

function Mensaje({ id, error, ayuda }: Readonly<{ id: string; error?: string; ayuda?: ReactNode }>) {
  if (error) {
    return (
      <p id={`${id}-error`} className="campo__error">
        <IconAlert /> {error}
      </p>
    )
  }
  if (!ayuda) return null
  return (
    <p id={`${id}-ayuda`} className="campo__ayuda">
      {ayuda}
    </p>
  )
}

function describir(id: string, error?: string, ayuda?: ReactNode, extra?: string) {
  const deAyuda = ayuda ? `${id}-ayuda` : null
  return [error ? `${id}-error` : deAyuda, extra].filter(Boolean).join(' ') || undefined
}

/** Etiqueta + control + mensaje (error en vivo para lectores de pantalla). */
function CampoMarco({ id, etiqueta, error, ayuda, ok, children }: Marco & { children: ReactNode }) {
  return (
    <div className={`campo${error ? ' campo--error' : ''}${ok ? ' campo--ok' : ''}`}>
      <label htmlFor={id} className="campo__etiqueta">
        {etiqueta}
      </label>
      <div className="campo__control">{children}</div>
      <div className="campo__mensaje" aria-live="polite">
        <Mensaje id={id} error={error} ayuda={ayuda} />
      </div>
    </div>
  )
}

type CampoProps = Marco &
  Omit<InputHTMLAttributes<HTMLInputElement>, 'id'> & {
    prefijo?: ReactNode
    accion?: ReactNode
    descripcionExtra?: string
  }

export function Campo({ id, etiqueta, error, ayuda, ok, prefijo, accion, descripcionExtra, className, ...input }: CampoProps) {
  return (
    <CampoMarco id={id} etiqueta={etiqueta} error={error} ayuda={ayuda} ok={ok}>
      {prefijo && <span className="campo__prefijo">{prefijo}</span>}
      <input
        id={id}
        className={`campo__input ${className ?? ''}`}
        aria-invalid={Boolean(error)}
        aria-describedby={describir(id, error, ayuda, descripcionExtra)}
        {...input}
      />
      {ok && !accion && <IconCheck className="campo__check" />}
      {accion}
    </CampoMarco>
  )
}

type CiudadProps = Omit<Marco, 'ok'> & {
  /** Lo que está escrito en el campo. */
  texto: string
  /** Ciudad elegida: id de la lista, el nombre propio confirmado o '' si aún no hay. */
  valor: string
  onCambio: (texto: string, valor: string) => void
  onSalir: () => void
}

type Opcion = { valor: string; nombre: string; detalle: string; propia?: boolean }

/**
 * Ciudad con autocompletar (patrón combobox de WAI-ARIA): filtra la lista mientras se
 * escribe (sin importar tildes), se elige con clic, flechas + Enter, y si la ciudad no está
 * se puede usar el texto escrito. Escribir el nombre exacto de una ciudad de la lista
 * también cuenta como elegirla.
 */
export function CampoCiudad({ id, etiqueta, texto, valor, onCambio, onSalir, error, ayuda }: CiudadProps) {
  const [abierta, setAbierta] = useState(false)
  const [activa, setActiva] = useState(0)

  const sugeridas = buscarCiudades(texto)
  // Su propia ciudad solo se ofrece cuando nada de la lista coincide con lo escrito.
  const propia = texto.trim().length >= 3 && sugeridas.length === 0 ? texto.trim() : null
  const opciones: Opcion[] = [
    ...sugeridas.map((c) => ({ valor: c.id, nombre: c.nombre, detalle: c.departamento })),
    ...(propia ? [{ valor: propia, nombre: propia, detalle: 'Usar esta ciudad', propia: true }] : []),
  ]
  const mostrar = abierta && opciones.length > 0
  const listaId = `${id}-lista`

  const elegir = (o: Opcion) => {
    onCambio(o.nombre, o.valor)
    setAbierta(false)
  }

  return (
    <CampoMarco id={id} etiqueta={etiqueta} error={mostrar ? undefined : error} ayuda={ayuda} ok={Boolean(valor) && !mostrar}>
      <IconPin className="campo__icono" />
      <input
        id={id}
        className="campo__input campo__input--icono"
        type="text"
        role="combobox"
        aria-autocomplete="list"
        aria-expanded={mostrar}
        aria-controls={listaId}
        aria-activedescendant={mostrar ? `${id}-op-${activa}` : undefined}
        aria-invalid={Boolean(error) && !mostrar}
        aria-describedby={describir(id, mostrar ? undefined : error, ayuda)}
        autoComplete="off"
        autoCapitalize="words"
        spellCheck={false}
        enterKeyHint="next"
        placeholder="Escribe tu ciudad"
        value={texto}
        onChange={(e) => {
          const t = e.target.value
          onCambio(t, ciudadExacta(t)?.id ?? '')
          setAbierta(true)
          setActiva(0)
        }}
        onFocus={() => setAbierta(true)}
        onBlur={() => {
          setAbierta(false)
          onSalir()
        }}
        onKeyDown={(e) => {
          if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
            e.preventDefault()
            if (!mostrar) return setAbierta(true)
            const paso = e.key === 'ArrowDown' ? 1 : -1
            setActiva((a) => (a + paso + opciones.length) % opciones.length)
          } else if (e.key === 'Enter' && mostrar) {
            e.preventDefault()
            elegir(opciones[Math.min(activa, opciones.length - 1)])
          } else if (e.key === 'Escape') {
            setAbierta(false)
          }
        }}
      />
      {Boolean(valor) && !mostrar && <IconCheck className="campo__check" />}
      <ul id={listaId} role="listbox" aria-label="Ciudades sugeridas" className="sugerencias" hidden={!mostrar}>
        {opciones.map((o, i) => (
          <li
            key={o.valor}
            id={`${id}-op-${i}`}
            role="option"
            tabIndex={-1}
            aria-selected={i === activa}
            className={`sugerencias__item${i === activa ? ' sugerencias__item--activa' : ''}${o.propia ? ' sugerencias__item--propia' : ''}`}
            // mousedown sin perder el foco del input; el clic elige
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => elegir(o)}
            onKeyDown={(e) => e.key === 'Enter' && elegir(o)}
            onMouseEnter={() => setActiva(i)}
          >
            <IconPin />
            <span>
              <strong>{o.nombre}</strong>
              {o.detalle && <small>{o.detalle}</small>}
            </span>
          </li>
        ))}
      </ul>
    </CampoMarco>
  )
}

type ContrasenaProps = Omit<CampoProps, 'type' | 'accion' | 'prefijo'> & {
  /** Muestra la lista de requisitos y cuáles se cumplen (al crear una contraseña). */
  conReglas?: boolean
}

/** Contraseña con botón para mostrarla u ocultarla y, si se pide, sus requisitos en vivo. */
export function CampoContrasena({ conReglas, id, value, ...props }: ContrasenaProps) {
  const [visible, setVisible] = useState(false)
  const texto = String(value ?? '')

  return (
    <>
      <Campo
        {...props}
        id={id}
        value={value}
        type={visible ? 'text' : 'password'}
        autoCapitalize="none"
        autoCorrect="off"
        spellCheck={false}
        descripcionExtra={conReglas ? `${id}-reglas` : undefined}
        accion={
          <button
            type="button"
            className="campo__ojo"
            onClick={() => setVisible((v) => !v)}
            aria-label={visible ? 'Ocultar contraseña' : 'Mostrar contraseña'}
            aria-pressed={visible}
            aria-controls={id}
          >
            {visible ? <IconEyeOff /> : <IconEye />}
          </button>
        }
      />
      {conReglas && (
        <ul id={`${id}-reglas`} className="reglas" aria-label="Requisitos de la contraseña">
          {REGLAS_CONTRASENA.map((r) => {
            const cumple = r.cumple(texto)
            return (
              <li key={r.id} className={cumple ? 'reglas__item reglas__item--ok' : 'reglas__item'}>
                <span className="reglas__punto" aria-hidden>
                  {cumple && <IconCheck />}
                </span>
                {r.texto}
                <span className="sr-only">{cumple ? ' (cumplido)' : ' (pendiente)'}</span>
              </li>
            )
          })}
        </ul>
      )}
    </>
  )
}

type CodigoProps = {
  id: string
  etiqueta: string
  valor: string
  onCambio: (valor: string) => void
  error?: string
  deshabilitado?: boolean
}

/**
 * Código de 6 dígitos: un único input (autocompletado del SMS/correo en iOS y Android con
 * `one-time-code`, pegar funciona) dibujado como 6 casillas.
 */
export function CampoCodigo({ id, etiqueta, valor, onCambio, error, deshabilitado }: Readonly<CodigoProps>) {
  const [foco, setFoco] = useState(false)
  return (
    <div className={`campo codigo${error ? ' campo--error' : ''}`}>
      <label htmlFor={id} className="campo__etiqueta">
        {etiqueta}
      </label>
      <div className="codigo__marco">
        <input
          id={id}
          className="codigo__input"
          type="text"
          inputMode="numeric"
          autoComplete="one-time-code"
          enterKeyHint="done"
          pattern="[0-9]*"
          maxLength={6}
          value={valor}
          disabled={deshabilitado}
          onChange={(e) => onCambio(e.target.value.replace(/\D/g, '').slice(0, 6))}
          onFocus={() => setFoco(true)}
          onBlur={() => setFoco(false)}
          aria-invalid={Boolean(error)}
          aria-describedby={error ? `${id}-error` : undefined}
        />
        <div className="codigo__cajas" aria-hidden>
          {Array.from({ length: 6 }, (_, i) => (
            <span
              key={i}
              className={`codigo__caja${valor[i] ? ' codigo__caja--llena' : ''}${foco && i === Math.min(valor.length, 5) ? ' codigo__caja--activa' : ''}`}
            >
              {valor[i] ?? ''}
            </span>
          ))}
        </div>
      </div>
      <div className="campo__mensaje" aria-live="polite">
        {error && (
          <p id={`${id}-error`} className="campo__error">
            <IconAlert /> {error}
          </p>
        )}
      </div>
    </div>
  )
}

type CasillaProps = {
  id: string
  marcada: boolean
  onCambio: (marcada: boolean) => void
  error?: string
  children: ReactNode
}

export function Casilla({ id, marcada, onCambio, error, children }: Readonly<CasillaProps>) {
  return (
    <div className={`casilla${error ? ' casilla--error' : ''}`}>
      <input
        id={id}
        type="checkbox"
        className="casilla__input"
        checked={marcada}
        onChange={(e) => onCambio(e.target.checked)}
        aria-invalid={Boolean(error)}
        aria-describedby={error ? `${id}-error` : undefined}
      />
      <label htmlFor={id} className="casilla__texto">
        <span className="casilla__caja" aria-hidden>
          <IconCheck />
        </span>
        <span>{children}</span>
      </label>
      <div className="campo__mensaje" aria-live="polite">
        {error && (
          <p id={`${id}-error`} className="campo__error">
            <IconAlert /> {error}
          </p>
        )}
      </div>
    </div>
  )
}

/** Error que no es de un campo (credenciales, conexión, servidor). */
export function AvisoError({ mensaje, children }: Readonly<{ mensaje: string | null; children?: ReactNode }>) {
  return (
    <div aria-live="assertive" className="aviso-contenedor">
      {mensaje && (
        <div className="aviso aviso--error" role="alert">
          <IconAlert />
          <div>
            <p>{mensaje}</p>
            {children}
          </div>
        </div>
      )}
    </div>
  )
}
