import { useState } from 'react'
import { Link, Navigate, useLocation, useNavigate } from 'react-router'
import { AvisoError, Campo, CampoContrasena } from '../../components/auth/Campos'
import { PantallaExito } from '../../components/auth/PantallaExito'
import { PasoCodigo } from '../../components/auth/PasoCodigo'
import { IconKey, IconLock, IconMail } from '../../components/Icons'
import { useDocumentTitle } from '../../hooks/useDocumentTitle'
import { useFormulario, type Errores } from '../../hooks/useFormulario'
import { restablecerContrasena, solicitarRecuperacion, verificarCodigoRecuperacion } from '../../lib/auth'
import { ocultarCorreo, validarConfirmacion, validarContrasenaNueva, validarCorreo } from '../../lib/validacion'

type Estado = { correo?: string; token?: string } | null

/*
 * Recuperar la contraseña en tres pasos:
 *   /recuperar          → correo
 *   /recuperar/codigo   → código de 6 dígitos (el backend devuelve un token de un solo uso)
 *   /recuperar/nueva    → nueva contraseña
 * El estado viaja en `location.state`; si falta (recarga), se vuelve al paso 1.
 */

// ---------- Paso 1: correo ----------

type ValoresCorreo = { correo: string }
const validarPaso1 = (v: ValoresCorreo): Errores<ValoresCorreo> => ({ correo: validarCorreo(v.correo) })

export function RecuperarCorreo() {
  useDocumentTitle('Recuperar contraseña · Akampar')
  const navigate = useNavigate()
  const estado = useLocation().state as Estado
  const f = useFormulario<ValoresCorreo>({ correo: estado?.correo ?? '' }, validarPaso1)

  const enviar = f.enviar(async ({ correo }) => {
    await solicitarRecuperacion(correo.trim())
    void navigate('/recuperar/codigo', { state: { correo: correo.trim() } })
  })

  return (
    <>
      <span className="auth__icono">
        <IconKey />
      </span>
      <h1 className="auth__titulo">¿Olvidaste tu contraseña?</h1>
      <p className="auth__subtitulo">Escribe el correo de tu cuenta y te enviaremos un código para crear una nueva.</p>

      <form className="formulario" onSubmit={enviar} noValidate>
        <Campo
          id="correo"
          etiqueta="Correo electrónico"
          type="email"
          inputMode="email"
          autoComplete="email"
          autoCapitalize="none"
          spellCheck={false}
          enterKeyHint="send"
          placeholder="tu@correo.com"
          value={f.valores.correo}
          onChange={(e) => f.cambiar('correo', e.target.value)}
          onBlur={() => f.tocar('correo')}
          error={f.error('correo')}
          ok={f.ok('correo')}
        />
        <AvisoError mensaje={f.errorGeneral} />
        <button type="submit" className="btn auth__enviar" disabled={f.enviando} aria-busy={f.enviando}>
          {f.enviando && <span className="girando girando--claro" aria-hidden />}
          {f.enviando ? 'Enviando…' : 'Enviar código'}
        </button>
      </form>

      <p className="auth__pie">
        ¿La recordaste?{' '}
        <Link to="/ingresar" className="enlace enlace--fuerte">
          Inicia sesión
        </Link>
      </p>
    </>
  )
}

// ---------- Paso 2: código ----------

export function RecuperarCodigo() {
  useDocumentTitle('Revisa tu correo · Akampar')
  const navigate = useNavigate()
  const estado = useLocation().state as Estado
  if (!estado?.correo) return <Navigate to="/recuperar" replace />
  const correo = estado.correo

  return (
    <>
      <span className="auth__icono">
        <IconMail />
      </span>
      <h1 className="auth__titulo">Revisa tu correo</h1>
      {/* Mismo texto exista o no la cuenta: no revela qué correos están registrados. */}
      <p className="auth__subtitulo">
        Si hay una cuenta con <strong>{ocultarCorreo(correo)}</strong>, te llegará un código de 6 dígitos. Vence en 10
        minutos.
      </p>

      <PasoCodigo
        onReenviar={() => solicitarRecuperacion(correo)}
        textoBoton="Continuar"
        onVerificar={async (codigo) => {
          const token = await verificarCodigoRecuperacion(correo, codigo)
          void navigate('/recuperar/nueva', { replace: true, state: { correo, token } })
        }}
      />

      <p className="auth__pie">
        ¿Otro correo?{' '}
        <Link to="/recuperar" replace state={{ correo }} className="enlace enlace--fuerte">
          Cámbialo
        </Link>
      </p>
    </>
  )
}

// ---------- Paso 3: nueva contraseña ----------

type ValoresNueva = { contrasena: string; confirmacion: string }
const validarPaso3 = (v: ValoresNueva): Errores<ValoresNueva> => ({
  contrasena: validarContrasenaNueva(v.contrasena),
  confirmacion: validarConfirmacion(v.contrasena, v.confirmacion),
})

export function RecuperarNueva() {
  useDocumentTitle('Nueva contraseña · Akampar')
  const estado = useLocation().state as Estado
  const f = useFormulario<ValoresNueva>({ contrasena: '', confirmacion: '' }, validarPaso3)
  const [listo, setListo] = useState(false)

  if (listo) {
    return (
      <PantallaExito
        titulo="Contraseña actualizada"
        acciones={
          <Link to="/ingresar" replace className="btn auth__enviar">
            Iniciar sesión
          </Link>
        }
      >
        <p>Ya puedes entrar con tu nueva contraseña. Por seguridad, cerramos tu sesión en los demás dispositivos.</p>
      </PantallaExito>
    )
  }
  if (!estado?.token) return <Navigate to="/recuperar" replace />
  const token = estado.token

  const guardar = f.enviar(async ({ contrasena }) => {
    await restablecerContrasena(token, contrasena)
    setListo(true)
  })

  return (
    <>
      <span className="auth__icono">
        <IconLock />
      </span>
      <h1 className="auth__titulo">Crea una nueva contraseña</h1>
      <p className="auth__subtitulo">Elige una que no uses en otros sitios.</p>

      <form className="formulario" onSubmit={guardar} noValidate>
        {/* Campo oculto con el correo: ayuda a los gestores de contraseñas a guardarla bien. */}
        <input type="email" name="username" autoComplete="username" value={estado.correo ?? ''} readOnly hidden />
        <CampoContrasena
          id="contrasena"
          etiqueta="Nueva contraseña"
          autoComplete="new-password"
          enterKeyHint="next"
          conReglas
          value={f.valores.contrasena}
          onChange={(e) => f.cambiar('contrasena', e.target.value)}
          onBlur={() => f.tocar('contrasena')}
          error={f.error('contrasena')}
          ok={f.ok('contrasena')}
        />
        <CampoContrasena
          id="confirmacion"
          etiqueta="Repite la contraseña"
          autoComplete="new-password"
          enterKeyHint="done"
          value={f.valores.confirmacion}
          onChange={(e) => f.cambiar('confirmacion', e.target.value)}
          onBlur={() => f.tocar('confirmacion')}
          error={f.error('confirmacion')}
          ok={f.ok('confirmacion')}
        />
        <AvisoError mensaje={f.errorGeneral} />
        <button type="submit" className="btn auth__enviar" disabled={f.enviando} aria-busy={f.enviando}>
          {f.enviando && <span className="girando girando--claro" aria-hidden />}
          {f.enviando ? 'Guardando…' : 'Guardar contraseña'}
        </button>
      </form>
    </>
  )
}
