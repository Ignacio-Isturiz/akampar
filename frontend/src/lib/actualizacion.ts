/**
 * Mantiene al día lo que se administra desde el panel: vuelve a pedirlo al regresar a la app,
 * al recuperar conexión y, con la pantalla a la vista, cada cierto tiempo.
 */
import { App } from '@capacitor/app'
import { Capacitor } from '@capacitor/core'

export const CADA_MS = 45_000

/** En la app, el regreso del segundo plano lo avisa el sistema, además de los eventos del WebView. */
function alReanudar(aviso: () => void): () => void {
  if (!Capacitor.isNativePlatform()) return () => {}
  const escucha = App.addListener('resume', aviso)
  return () => void escucha.then((e) => e.remove())
}

export function mantenerAlDia(refrescar: () => void, cadaMs = CADA_MS): () => void {
  const siSeVe = () => {
    if (document.visibilityState === 'visible') refrescar()
  }
  const reloj = setInterval(siSeVe, cadaMs)
  document.addEventListener('visibilitychange', siSeVe)
  window.addEventListener('focus', siSeVe)
  window.addEventListener('online', siSeVe)
  const dejarDeReanudar = alReanudar(refrescar)
  return () => {
    clearInterval(reloj)
    document.removeEventListener('visibilitychange', siSeVe)
    window.removeEventListener('focus', siSeVe)
    window.removeEventListener('online', siSeVe)
    dejarDeReanudar()
  }
}
