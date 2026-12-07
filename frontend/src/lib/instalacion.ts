import { Capacitor } from '@capacitor/core'

/**
 * Instalación de la app web (PWA) y pantallas de bienvenida.
 *
 * Chrome y Edge (Android y computador) avisan con `beforeinstallprompt` que se puede instalar;
 * el diálogo nativo solo se abre con un toque del usuario. Safari (iPhone) no permite instalar
 * por código: ahí no se muestra nada. En la app de las tiendas (Capacitor) tampoco.
 */

type EventoInstalar = Event & {
  prompt: () => Promise<void>
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>
}

let pendiente: EventoInstalar | null = null
const oyentes = new Set<() => void>()
const avisar = () => oyentes.forEach((oyente) => oyente())

/** Se llama al arrancar, antes de pintar: el evento puede llegar enseguida. */
export function capturarInstalacion(ventana: Window = window): void {
  ventana.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault() // sin la barra automática del navegador: la app ofrece su propio botón
    pendiente = e as EventoInstalar
    avisar()
  })
  ventana.addEventListener('appinstalled', () => {
    pendiente = null
    avisar()
  })
}

export const sePuedeInstalar = () => pendiente !== null

export function alCambiarInstalacion(oyente: () => void): () => void {
  oyentes.add(oyente)
  return () => oyentes.delete(oyente)
}

/** Abre el diálogo nativo. Solo sirve una vez por evento, como exige el navegador. */
export async function instalar(): Promise<boolean> {
  const evento = pendiente
  if (!evento) return false
  pendiente = null
  avisar()
  await evento.prompt()
  return (await evento.userChoice).outcome === 'accepted'
}

/** Abierta como app: instalada desde el navegador o desde las tiendas. */
export function estaInstalada(ventana: Window = window): boolean {
  if (Capacitor.isNativePlatform()) return true
  const ios = (ventana.navigator as Navigator & { standalone?: boolean }).standalone === true
  return ios || ventana.matchMedia?.('(display-mode: standalone)').matches === true
}

/** La landing manda aquí con `?instalar=1`. */
export const pidioInstalar = (busqueda: string) => new URLSearchParams(busqueda).get('instalar') === '1'

const CLAVE_BIENVENIDA = 'akampar:bienvenida'

/** Las pantallas de bienvenida salen la primera vez que se abre la app instalada. */
export function debeVerBienvenida(ventana: Window = window): boolean {
  if (!estaInstalada(ventana)) return false
  try {
    return ventana.localStorage.getItem(CLAVE_BIENVENIDA) === null
  } catch {
    return false // sin almacenamiento no se puede recordar: mejor no repetirla en cada apertura
  }
}

export function marcarBienvenida(ventana: Window = window): void {
  try {
    ventana.localStorage.setItem(CLAVE_BIENVENIDA, '1')
  } catch {
    // modo privado: la bienvenida vuelve a salir la próxima vez, no pasa nada
  }
}

/**
 * Registra `public/sw.js` en la web publicada. Chrome lo exige para instalar la app como app de
 * verdad (WebAPK, sin barra del navegador). No se registra en la app de las tiendas ni en desarrollo.
 */
export function registrarServiceWorker(ventana: Window = window, produccion = import.meta.env.PROD): boolean {
  const sw = ventana.navigator.serviceWorker
  if (!produccion || !sw || Capacitor.isNativePlatform()) return false
  const registrar = () => {
    sw.register('/sw.js').catch(() => {
      // sin service worker la app funciona igual; solo no se podrá instalar ni abrir sin conexión
    })
  }
  if (ventana.document.readyState === 'complete') registrar()
  else ventana.addEventListener('load', registrar, { once: true })
  return true
}

/** Solo para pruebas. */
export function _reiniciar(): void {
  pendiente = null
  oyentes.clear()
}
