import { Link, Navigate, useNavigate, useSearchParams } from 'react-router'
import { BotonesSociales, SeparadorO, AvisoLegalSocial } from '../../components/auth/BotonesSociales'
import { AvisoError, Campo, CampoContrasena } from '../../components/auth/Campos'
import { useDocumentTitle } from '../../hooks/useDocumentTitle'
import { useFormulario, type Errores } from '../../hooks/useFormulario'
import { usePasoCorreo } from '../../hooks/usePasoCorreo'
import { CORREO_NO_VERIFICADO, SOCIAL_DISPONIBLE, datoDeError, iniciarSesion } from '../../lib/auth'
import { useSesion } from '../../lib/sesion'
import { destinoSeguro, validarCorreo } from '../../lib/validacion'

type Valores = { correo: string; contrasena: string }

const validar = (v: Valores): Errores<Valores> => ({
  correo: validarCorreo(v.correo),
  // Al entrar no se exigen las reglas de creación: solo que no esté vacía.
  contrasena: v.contrasena ? undefined : 'Escribe tu contraseña.',
})

export function Ingresar() {
  useDocumentTitle('Iniciar sesión · Akampar')
  const { usuario, terminada, abrir } = useSesion()
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const destino = destinoSeguro(params.get('volver'))
  const f = useFormulario<Valores>({ correo: '', contrasena: '' }, validar)
  const { enCorreo, irACorreo } = usePasoCorreo()
  const soloCorreo = enCorreo || !SOCIAL_DISPONIBLE

  // Con sesión (o al terminar de entrar) se va a donde quería ir.
  if (usuario) return <Navigate to={destino} replace />

  const entrar = f.enviar(async ({ correo, contrasena }) => {
    try {
      abrir(await iniciarSesion(correo, contrasena))
    } catch (e) {
      if (datoDeError(e, 'codigo') !== CORREO_NO_VERIFICADO) throw e
      // El servidor ya envió un código nuevo junto con este aviso.
      const registroId = datoDeError(e, 'registroId')
      void navigate('/verificar-correo', { state: { correo: correo.trim(), registroId, volver: destino } })
    }
  })

  const conVolver = (ruta: string) => (destino !== '/' ? `${ruta}?volver=${encodeURIComponent(destino)}` : ruta)

  return (
    <div className={`acceso ${soloCorreo ? 'acceso--correo' : 'acceso--opciones'}`}>
      <h1 className="auth__titulo">Bienvenido</h1>
      <p className="auth__subtitulo">
        <span className="acceso__texto-opciones">Compra, vende y negocia equipo outdoor.</span>
        <span className="acceso__texto-correo">Ingresa con tu correo y contraseña.</span>
      </p>

      {SOCIAL_DISPONIBLE && (
        <>
          <BotonesSociales deshabilitado={f.enviando} />
          <AvisoLegalSocial className="acceso__legal" />
          <SeparadorO />
          <button type="button" className="btn auth__enviar acceso__cta" onClick={irACorreo}>
            Iniciar sesión con correo
          </button>
        </>
      )}

      <form className="formulario acceso__form" onSubmit={entrar} noValidate>
        <Campo
          id="correo"
          etiqueta="Correo electrónico"
          type="email"
          inputMode="email"
          autoComplete="email"
          autoCapitalize="none"
          spellCheck={false}
          enterKeyHint="next"
          placeholder="tu@correo.com"
          value={f.valores.correo}
          onChange={(e) => f.cambiar('correo', e.target.value)}
          onBlur={() => f.tocar('correo')}
          error={f.error('correo')}
          ok={f.ok('correo')}
        />
        <div className="formulario__fila-contrasena">
          <CampoContrasena
            id="contrasena"
            etiqueta="Contraseña"
            autoComplete="current-password"
            enterKeyHint="go"
            value={f.valores.contrasena}
            onChange={(e) => f.cambiar('contrasena', e.target.value)}
            onBlur={() => f.tocar('contrasena')}
            error={f.error('contrasena')}
          />
          <Link to="/recuperar" state={{ correo: f.valores.correo.trim() }} className="enlace formulario__olvido">
            ¿Olvidaste tu contraseña?
          </Link>
        </div>

        <AvisoError mensaje={f.errorGeneral || (terminada ? 'Tu sesión terminó. Inicia sesión de nuevo.' : null)} />

        <button type="submit" className="btn auth__enviar" disabled={f.enviando} aria-busy={f.enviando}>
          {f.enviando && <span className="girando girando--claro" aria-hidden />}
          {f.enviando ? 'Ingresando…' : 'Iniciar sesión'}
        </button>
      </form>

      <p className="auth__pie auth__pie--cambio">
        ¿No tienes cuenta?{' '}
        <Link to={conVolver('/registro')} replace className="enlace enlace--fuerte">
          Crea una
        </Link>
      </p>
    </div>
  )
}
