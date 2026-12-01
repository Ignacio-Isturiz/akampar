import { useState } from 'react'
import { Link } from 'react-router'
import { AvisoError, CampoContrasena } from '../../components/auth/Campos'
import { PantallaExito } from '../../components/auth/PantallaExito'
import { IconArrowLeft } from '../../components/Icons'
import { useDocumentTitle } from '../../hooks/useDocumentTitle'
import { useFormulario, type Errores } from '../../hooks/useFormulario'
import { cambiarContrasena } from '../../lib/auth'
import { useSesion } from '../../lib/sesion'
import { validarConfirmacion, validarContrasenaNueva } from '../../lib/validacion'
import { IrAIngresar } from './MiCuenta'

type Valores = { actual: string; nueva: string; confirmacion: string }

const validar = (v: Valores): Errores<Valores> => ({
  actual: v.actual ? undefined : 'Escribe tu contraseña actual.',
  nueva: validarContrasenaNueva(v.nueva) ?? (v.nueva === v.actual ? 'Debe ser distinta de la actual.' : undefined),
  confirmacion: validarConfirmacion(v.nueva, v.confirmacion),
})

/** Cambiar la contraseña con la sesión iniciada (Ajustes → Seguridad). */
export function CambiarContrasena() {
  useDocumentTitle('Cambiar contraseña · Akampar')
  const { usuario } = useSesion()
  const f = useFormulario<Valores>({ actual: '', nueva: '', confirmacion: '' }, validar)
  const [listo, setListo] = useState(false)

  if (!usuario) return <IrAIngresar />

  const guardar = f.enviar(async (v) => {
    await cambiarContrasena(v.actual, v.nueva)
    setListo(true)
  })

  return (
    <section className="contenedor cuenta" aria-labelledby="cambiar-titulo">
      <Link to="/perfil/ajustes" className="cuenta__volver">
        <IconArrowLeft /> Ajustes
      </Link>
      <div className="cuenta__tarjeta cuenta__formulario">
        {listo ? (
          <PantallaExito
            titulo="Contraseña actualizada"
            acciones={
              <Link to="/perfil/ajustes" className="btn auth__enviar">
                Volver a Ajustes
              </Link>
            }
          >
            <p>La próxima vez que entres usa tu nueva contraseña. Cerramos tu sesión en los demás dispositivos.</p>
          </PantallaExito>
        ) : (
          <>
            <h1 id="cambiar-titulo" className="auth__titulo">
              Cambiar contraseña
            </h1>
            <p className="auth__subtitulo">Por seguridad, primero confirma la que usas hoy.</p>

            <form className="formulario" onSubmit={guardar} noValidate>
              <input type="email" name="username" autoComplete="username" value={usuario.correo} readOnly hidden />
              <CampoContrasena
                id="actual"
                etiqueta="Contraseña actual"
                autoComplete="current-password"
                enterKeyHint="next"
                value={f.valores.actual}
                onChange={(e) => f.cambiar('actual', e.target.value)}
                onBlur={() => f.tocar('actual')}
                error={f.error('actual')}
              />
              <CampoContrasena
                id="nueva"
                etiqueta="Nueva contraseña"
                autoComplete="new-password"
                enterKeyHint="next"
                conReglas
                value={f.valores.nueva}
                onChange={(e) => f.cambiar('nueva', e.target.value)}
                onBlur={() => f.tocar('nueva')}
                error={f.error('nueva')}
                ok={f.ok('nueva')}
              />
              <CampoContrasena
                id="confirmacion"
                etiqueta="Repite la nueva contraseña"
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
              <Link to="/recuperar" state={{ correo: usuario.correo }} className="enlace formulario__centrado">
                ¿No recuerdas la actual?
              </Link>
            </form>
          </>
        )}
      </div>
    </section>
  )
}
