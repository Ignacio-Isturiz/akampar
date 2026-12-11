import { App } from '@capacitor/app'
import { Capacitor } from '@capacitor/core'
import { useEffect, useId, useState, useSyncExternalStore, type CSSProperties } from 'react'
import { useLocation, useNavigate } from 'react-router'
import { alCambiarInstalacion, estaInstalada, pidioInstalar, seAgregaDesdeCompartir, sePuedeInstalar } from '../../lib/instalacion'
import { useZona } from '../../lib/zona'
import { HojaModal } from '../HojaModal'
import { ElegirZona } from './ElegirZona'

/** Pantallas donde se mira lo que hay cerca. Legales, cuenta y registro nunca se tapan. */
const DONDE = /^\/($|buscar|categoria\/|coleccion\/)/

type Caja = { top: number; left: number; width: number; height: number }

/** El selector de zona que se ve en la cabecera (cambia entre móvil y escritorio). */
function medirSelector(): Caja | null {
  const cajas = [...document.querySelectorAll('.cabecera__zona, .buscador__zona')].map((e) => e.getBoundingClientRect())
  const visible = cajas.find((c) => c.width > 0)
  return visible ? { top: visible.top - 4, left: visible.left - 4, width: visible.width + 8, height: visible.height + 8 } : null
}

/**
 * Sin zona no se puede mostrar lo cercano: se ilumina el selector y se pide elegirla. Basta con
 * escribirla o marcarla en el mapa, así que el permiso de ubicación sigue siendo opcional.
 */
export function GuiaZona() {
  const { pathname, search } = useLocation()
  const instalable = useSyncExternalStore(alCambiarInstalacion, sePuedeInstalar)
  // Quien llega a instalar ve primero esa oferta: la guía la taparía.
  const ofreciendo = pidioInstalar(search) && (instalable || seAgregaDesdeCompartir()) && !estaInstalada()
  const { propia } = useZona()
  if (propia || ofreciendo || !DONDE.test(pathname)) return null
  return <Recorrido enInicio={pathname === '/'} />
}

function Recorrido({ enInicio }: Readonly<{ enInicio: boolean }>) {
  const ids = useId()
  const navegar = useNavigate()
  const [eligiendo, setEligiendo] = useState(false)
  const [caja, setCaja] = useState(medirSelector)

  useEffect(() => {
    const medir = () => setCaja(medirSelector())
    medir()
    window.addEventListener('resize', medir)
    return () => window.removeEventListener('resize', medir)
  }, [])

  if (eligiendo) return <ElegirZona alCerrar={() => setEligiendo(false)} />

  // No se puede descartar; «atrás» de Android hace lo de siempre (volver o salir).
  const atras = () => {
    if (!Capacitor.isNativePlatform()) return
    if (enInicio) void App.exitApp()
    else void navegar(-1)
  }

  return (
    <HojaModal
      tituloId={`${ids}-titulo`}
      descripcionId={`${ids}-texto`}
      alCerrar={atras}
      alTocarFuera={() => undefined}
      clase={caja ? 'guia-zona guia-zona--iluminada' : 'guia-zona'}
      estilo={caja ? ({ '--guia-y': `${caja.top + caja.height + 14}px` } as CSSProperties) : undefined}
      fondo={caja && <span className="guia-zona__foco" style={caja} aria-hidden />}
    >
      <div className="guia-zona__texto">
        <h2 id={`${ids}-titulo`}>¿Dónde estás?</h2>
        <p id={`${ids}-texto`}>
          Pon tu ubicación para ver lo que hay cerca de ti. Puedes usar la del teléfono, escribirla o marcarla en el mapa.
        </p>
        <button type="button" className="btn" data-foco onClick={() => setEligiendo(true)}>
          Poner mi ubicación
        </button>
      </div>
    </HojaModal>
  )
}
