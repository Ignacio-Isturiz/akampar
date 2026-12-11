import { Animado } from '../Animado'
import { Component, lazy, Suspense, type ReactNode } from 'react'
import type { PropsMapa } from './Mapa'

const Mapa = lazy(() => import('./Mapa'))

/** Sin conexión el mapa no se descarga: la pantalla sigue, con el aviso en su lugar. */
class SinMapa extends Component<{ children: ReactNode }, { fallo: boolean }> {
  state = { fallo: false }
  static readonly getDerivedStateFromError = () => ({ fallo: true })
  render() {
    return this.state.fallo ? <p className="mapa mapa--vacio">No pudimos cargar el mapa. Revisa tu conexión.</p> : this.props.children
  }
}

export function MapaDiferido(props: Readonly<PropsMapa>) {
  return (
    <SinMapa>
      <Suspense fallback={<p className="mapa mapa--vacio"><Animado>Cargando mapa…</Animado></p>}>
        <Mapa {...props} />
      </Suspense>
    </SinMapa>
  )
}
