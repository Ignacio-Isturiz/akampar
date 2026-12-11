import { Capacitor, SystemBars, SystemBarsStyle, SystemBarType } from '@capacitor/core'
import { Suspense, useEffect } from 'react'
import { Link, Outlet, ScrollRestoration, useLocation, useMatches, useNavigate } from 'react-router'
import foto from '../../assets/img/auth-paramo.webp'
import foto960 from '../../assets/img/auth-paramo-960.webp'
import { EsqueletoFormulario } from '../Esqueletos'
import { IconArrowLeft, IconArrowRight } from '../Icons'
import { Logo } from '../Logo'

export type AuthHandle = { compacto?: boolean }

/**
 * Pantallas de cuenta a pantalla completa, sin la cabecera ni la navegación de la tienda.
 *
 * Web (≥ 900px): una tarjeta que ocupa casi toda la ventana (sin scroll de página) con la
 * foto del páramo en un panel redondeado y el formulario al lado. Al pasar de «Iniciar
 * sesión» a «Crear cuenta», el panel de la foto se desliza al otro lado (estirándose un poco
 * en el camino) y el formulario ocupa el hueco que deja.
 * Móvil: una franja de foto arriba (con volver y el logo) y el formulario, que es lo que
 * predomina, en una hoja que sube sobre ella; fuera del login la franja es más baja
 * (`handle.compacto`).
 */
export function AuthLayout() {
  const navigate = useNavigate()
  const location = useLocation()
  const pasoCorreo = new URLSearchParams(location.search).has('correo')
  // Franja baja de foto en los pasos con formulario (para que este predomine en móvil)
  const compacto = useMatches().some((m) => (m.handle as AuthHandle | undefined)?.compacto) || pasoCorreo
  const registro = location.pathname === '/registro'
  const ingresar = location.pathname === '/ingresar'

  // En la app, la foto queda bajo la barra de estado: hora y batería en claro mientras se
  // está aquí; al salir se devuelve el estilo por defecto.
  useEffect(() => {
    if (!Capacitor.isNativePlatform()) return
    const barra = { bar: SystemBarType.StatusBar }
    void SystemBars.setStyle({ ...barra, style: SystemBarsStyle.Dark })
    return () => void SystemBars.setStyle({ ...barra, style: SystemBarsStyle.Default })
  }, [])
  const volverA = new URLSearchParams(location.search).get('volver')
  const conVolver = (ruta: string) => (volverA ? `${ruta}?volver=${encodeURIComponent(volverA)}` : ruta)

  // Si se llegó directo (enlace, app recién abierta) no hay a dónde volver: ir al inicio.
  const volver = () => {
    if (location.key !== 'default') void navigate(-1)
    else if (pasoCorreo)
      void navigate(location.pathname, { replace: true }) // de «correo» a las opciones
    else void navigate('/')
  }

  return (
    <div
      className={`auth${compacto ? ' auth--compacto' : ''}${registro ? ' auth--registro' : ''}${ingresar ? ' auth--ingresar' : ''}`}
    >
      <a className="saltar" href="#auth-contenido">
        Saltar al formulario
      </a>

      <div className="auth__tarjeta">
        <div className="auth__foto">
          <img
            src={foto}
            srcSet={`${foto960} 960w, ${foto} 1920w`}
            sizes="(min-width: 900px) 560px, 100vw"
            alt=""
            decoding="async"
            fetchPriority="high"
          />
          {/* Volver y logo van sobre la foto (en web viajan con ella al deslizarse). */}
          <div className="auth__foto-barra">
            <button type="button" className="auth__volver-foto" onClick={volver} aria-label="Volver">
              <IconArrowLeft />
            </button>
            <Link to="/" className="auth__logo auth__logo--barra" aria-label="Akampar, ir al inicio">
              <Logo tono="claro" />
            </Link>
          </div>
          {/* Móvil: logo centrado sobre el fundido de la foto a blanco */}
          <Link to="/" className="auth__logo auth__logo--centro" aria-label="Akampar, ir al inicio">
            <Logo />
          </Link>
          <div key={registro ? 'r' : 'i'} className="auth__lema">
            <p className="auth__lema-titulo">
              {registro
                ? 'Tu próxima aventura empieza con buen equipo.'
                : 'Todo el equipo para tu próxima aventura.'}
            </p>
            <p className="auth__lema-texto">Compra, vende y negocia artículos deportivos y outdoor cerca de ti.</p>
            <div className="auth__cambio">
              {registro ? (
                <>
                  <span>¿Ya tienes cuenta?</span>
                  <Link to={conVolver('/ingresar')} replace className="btn auth__cambio-btn">
                    <IconArrowLeft /> Iniciar sesión
                  </Link>
                </>
              ) : (
                <>
                  <span>¿Nuevo en Akampar?</span>
                  <Link to={conVolver('/registro')} replace className="btn auth__cambio-btn">
                    Crear cuenta <IconArrowRight />
                  </Link>
                </>
              )}
            </div>
          </div>
        </div>

        <main id="auth-contenido" className="auth__panel">
          <div key={location.pathname} className="auth__contenido">
            <Suspense fallback={<EsqueletoFormulario />}>
              <Outlet />
            </Suspense>
          </div>
        </main>
      </div>
      <ScrollRestoration />
    </div>
  )
}
