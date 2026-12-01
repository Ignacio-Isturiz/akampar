import { useState } from 'react'
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router'
import { AvisoLegalSocial, BotonesSociales, SeparadorO } from '../../components/auth/BotonesSociales'
import { EnlaceExterno } from '../../components/EnlaceExterno'
import { AvisoError, Campo, CampoCiudad, CampoContrasena, Casilla } from '../../components/auth/Campos'
import { useDocumentTitle } from '../../hooks/useDocumentTitle'
import { useFormulario, type Errores } from '../../hooks/useFormulario'
import { usePasoCorreo } from '../../hooks/usePasoCorreo'
import { ApiError } from '../../lib/api'
import { ES_SIMULADO, registrar } from '../../lib/auth'
import { URL_PRIVACIDAD, URL_TERMINOS, URL_TRATAMIENTO_DATOS } from '../../lib/legal'
import { useSesion } from '../../lib/sesion'
import {
  destinoSeguro,
  formatearTelefono,
  soloDigitosTelefono,
  validarContrasenaNueva,
  validarCorreo,
  validarNombre,
  validarTelefono,
} from '../../lib/validacion'

type Valores = {
  nombre: string
  correo: string
  telefono: string
  /** Id de la ciudad elegida (o el nombre propio confirmado); '' mientras no se elija. */
  ciudad: string
  ciudadTexto: string
  contrasena: string
  acepta: boolean
}

const validar = (v: Valores): Errores<Valores> => ({
  nombre: validarNombre(v.nombre),
  correo: validarCorreo(v.correo),
  telefono: validarTelefono(v.telefono),
  ciudad: v.ciudad
    ? undefined
    : v.ciudadTexto.trim()
      ? 'Elige una ciudad de la lista (o usa la tuya).'
      : 'Escribe tu ciudad.',
  contrasena: validarContrasenaNueva(v.contrasena),
  acepta: v.acepta ? undefined : 'Para crear tu cuenta debes aceptar los términos y autorizar el tratamiento de datos.',
})

const INICIAL: Valores = {
  nombre: '',
  correo: '',
  telefono: '',
  ciudad: '',
  ciudadTexto: '',
  contrasena: '',
  acepta: false,
}

export function Registro() {
  useDocumentTitle('Crear cuenta · Akampar')
  const { usuario } = useSesion()
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const destino = destinoSeguro(params.get('volver'))
  const f = useFormulario<Valores>(INICIAL, validar)
  const [correoEnUso, setCorreoEnUso] = useState(false)
  const { enCorreo, irACorreo } = usePasoCorreo()

  if (usuario) return <Navigate to={destino} replace />

  const crear = f.enviar(async (v) => {
    setCorreoEnUso(false)
    try {
      await registrar({
        nombre: v.nombre.trim(),
        correo: v.correo.trim(),
        telefono: soloDigitosTelefono(v.telefono),
        ciudad: v.ciudad,
        contrasena: v.contrasena,
        aceptaTerminos: new Date().toISOString(),
      })
    } catch (e) {
      if (e instanceof ApiError && e.status === 409) setCorreoEnUso(true)
      throw e
    }
    navigate('/verificar-correo', {
      state: { correo: v.correo.trim(), volver: destino },
    })
  })

  return (
    <div className={`acceso ${enCorreo ? 'acceso--correo' : 'acceso--opciones'}`}>
      <h1 className="auth__titulo">Crea tu cuenta</h1>
      <p className="auth__subtitulo">
        <span className="acceso__texto-opciones">Compra, vende y negocia equipo outdoor cerca de ti.</span>
        <span className="acceso__texto-correo">Cuéntanos un poco sobre ti.</span>
      </p>

      <BotonesSociales deshabilitado={f.enviando} />
      <AvisoLegalSocial className="acceso__legal" />
      <SeparadorO />
      <button type="button" className="btn auth__enviar acceso__cta" onClick={irACorreo}>
        Crear cuenta con correo
      </button>

      <form className="formulario acceso__form" onSubmit={crear} noValidate>
        <div className="formulario__cols">
          <Campo
            id="nombre"
            etiqueta="Nombre"
            autoComplete="name"
            autoCapitalize="words"
            enterKeyHint="next"
            placeholder="Juan Pérez"
            maxLength={60}
            value={f.valores.nombre}
            onChange={(e) => f.cambiar('nombre', e.target.value)}
            onBlur={() => f.tocar('nombre')}
            error={f.error('nombre')}
            ok={f.ok('nombre')}
          />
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
          <Campo
            id="telefono"
            etiqueta="Celular"
            type="tel"
            inputMode="numeric"
            autoComplete="tel-national"
            enterKeyHint="next"
            placeholder="300 123 4567"
            prefijo="+57"
            value={f.valores.telefono}
            onChange={(e) => f.cambiar('telefono', formatearTelefono(e.target.value))}
            onBlur={() => f.tocar('telefono')}
            error={f.error('telefono')}
            ok={f.ok('telefono')}
            ayuda="No se muestra en tu perfil."
          />
          <CampoCiudad
            id="ciudad"
            etiqueta="Ciudad"
            texto={f.valores.ciudadTexto}
            valor={f.valores.ciudad}
            onCambio={(texto, valor) => {
              f.cambiar('ciudadTexto', texto)
              f.cambiar('ciudad', valor)
            }}
            onSalir={() => f.tocar('ciudad')}
            error={f.error('ciudad')}
            ayuda="Para ver equipo cerca de ti."
          />
        </div>
        <CampoContrasena
          id="contrasena"
          etiqueta="Contraseña"
          autoComplete="new-password"
          enterKeyHint="done"
          conReglas
          value={f.valores.contrasena}
          onChange={(e) => f.cambiar('contrasena', e.target.value)}
          onBlur={() => f.tocar('contrasena')}
          error={f.error('contrasena')}
          ok={f.ok('contrasena')}
        />

        <Casilla
          id="acepta"
          marcada={f.valores.acepta}
          onCambio={(v) => f.cambiar('acepta', v)}
          error={f.error('acepta')}
        >
          Acepto los <EnlaceExterno href={URL_TERMINOS}>Términos</EnlaceExterno> y la{' '}
          <EnlaceExterno href={URL_PRIVACIDAD}>Política de privacidad</EnlaceExterno>, y autorizo el{' '}
          <EnlaceExterno href={URL_TRATAMIENTO_DATOS}>tratamiento de mis datos</EnlaceExterno> (Ley 1581).
        </Casilla>

        <AvisoError mensaje={f.errorGeneral}>
          {correoEnUso && (
            <p className="aviso__acciones">
              <Link to="/ingresar" className="enlace enlace--fuerte">
                Iniciar sesión
              </Link>
              <Link to="/recuperar" state={{ correo: f.valores.correo.trim() }} className="enlace enlace--fuerte">
                Recuperar contraseña
              </Link>
            </p>
          )}
        </AvisoError>

        <button type="submit" className="btn auth__enviar" disabled={f.enviando} aria-busy={f.enviando}>
          {f.enviando && <span className="girando girando--claro" aria-hidden />}
          {f.enviando ? 'Creando tu cuenta…' : 'Crear cuenta'}
        </button>
      </form>

      <p className="auth__pie auth__pie--cambio">
        ¿Ya tienes cuenta?{' '}
        <Link
          to={destino !== '/' ? `/ingresar?volver=${encodeURIComponent(destino)}` : '/ingresar'}
          replace
          className="enlace enlace--fuerte"
        >
          Inicia sesión
        </Link>
      </p>

      {ES_SIMULADO && import.meta.env.DEV && (
        <p className="nota-dev">
          Modo simulado: <strong>existe@akampar.com</strong> ya está registrado.
        </p>
      )}
    </div>
  )
}
