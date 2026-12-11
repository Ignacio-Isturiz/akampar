import { Animado } from './Animado'
import { App } from '@capacitor/app'
import { useEffect } from 'react'
import { Link } from 'react-router'
import { useDocumentTitle } from '../hooks/useDocumentTitle'
import { useFormulario } from '../hooks/useFormulario'
import { cerrarConAtras } from '../lib/botonAtras'
import { guardarCelular } from '../lib/perfil'
import { useSesion } from '../lib/sesion'
import { formatearTelefono, soloDigitosTelefono, validarTelefono } from '../lib/validacion'
import { AvisoError, Campo } from './auth/Campos'
import { Logo } from './Logo'

/**
 * Sale al entrar con una cuenta sin celular (Google, Apple o anteriores). No se puede saltar, pero
 * siempre se puede cerrar sesión (y seguir mirando) o eliminar la cuenta.
 */
export function PedirCelular() {
  useDocumentTitle('Agrega tu celular · Akampar')
  const { abrir, cerrar } = useSesion()
  // «Atrás» de Android sale de la app: navegar por detrás no se vería.
  useEffect(() => cerrarConAtras(() => void App.exitApp()), [])
  const f = useFormulario<{ telefono: string }>({ telefono: '' }, (v) => ({ telefono: validarTelefono(v.telefono) }))
  const guardar = f.enviar(async (v) => abrir(await guardarCelular(soloDigitosTelefono(v.telefono))))

  return (
    <main className="pedir-celular">
      <form className="formulario" onSubmit={guardar} noValidate>
        <Logo />
        <h1>Agrega tu celular</h1>
        <p>Las cuentas de Akampar necesitan un celular. No se muestra en tu perfil ni a otras personas.</p>
        <Campo
          id="telefono"
          etiqueta="Celular"
          type="tel"
          inputMode="numeric"
          autoComplete="tel-national"
          enterKeyHint="done"
          placeholder="300 123 4567"
          prefijo="+57"
          value={f.valores.telefono}
          onChange={(e) => f.cambiar('telefono', formatearTelefono(e.target.value))}
          onBlur={() => f.tocar('telefono')}
          error={f.error('telefono')}
          ok={f.ok('telefono')}
        />
        <AvisoError mensaje={f.errorGeneral} />
        <button type="submit" className="btn auth__enviar" disabled={f.enviando} aria-busy={f.enviando}>
          <Animado>{f.enviando ? 'Guardando…' : 'Continuar'}</Animado>
        </button>
        <div className="pedir-celular__salidas">
          <button type="button" onClick={cerrar}>
            Cerrar sesión
          </button>
          <Link to="/perfil/eliminar-cuenta">Eliminar mi cuenta</Link>
        </div>
      </form>
    </main>
  )
}
