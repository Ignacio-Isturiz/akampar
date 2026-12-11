import { Capacitor } from '@capacitor/core'

/**
 * Instalación de la app web (PWA) y pantallas de bienvenida.
 *
 * Chrome y Edge (Android y computador) avisan con `beforeinstallprompt` que se puede instalar;
 * el diálogo nativo solo se abre con un toque del usuario. Safari (iPhone) no permite instalar
 * por código: la franja de instalación solo dice cómo agregarla desde Compartir. En la app de las
 * tiendas (Capacitor) no se ofrece nada.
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
    olvidarBienvenida(ventana) // al desinstalar, el navegador conserva los datos: cada instalación empieza de cero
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

const esIOS = (navegador: Navigator) =>
  /iPhone|iPad|iPod/.test(navegador.userAgent) ||
  (/Macintosh/.test(navegador.userAgent) && navegador.maxTouchPoints > 1) // el iPad se presenta como Mac

/** Celular o tablet. */
export const esMovil = (navegador: Navigator = navigator) => esIOS(navegador) || /Android|Mobi/.test(navegador.userAgent)

/** iPhone o iPad en un navegador con «Compartir». Los navegadores dentro de otras apps no dicen «Safari». */
export const seAgregaDesdeCompartir = (navegador: Navigator = navigator) =>
  esIOS(navegador) && /Safari\//.test(navegador.userAgent) && !/GSA\//.test(navegador.userAgent) // GSA: app de Google

const CLAVE_FRANJA = 'akampar:franja-instalar'
const SIETE_DIAS = 7 * 24 * 60 * 60 * 1000
let cerradaEnEstaApertura = false // respaldo para cuando no hay almacenamiento

/** La franja de instalación se cerró hace menos de siete días. */
export function franjaPospuesta(): boolean {
  if (cerradaEnEstaApertura) return true
  try {
    return Date.now() - Number(localStorage.getItem(CLAVE_FRANJA)) < SIETE_DIAS
  } catch {
    return false
  }
}

export function posponerFranja(): void {
  cerradaEnEstaApertura = true
  try {
    localStorage.setItem(CLAVE_FRANJA, String(Date.now()))
  } catch {
    // modo privado: se recuerda solo mientras siga abierta
  }
  avisar()
}

const CLAVE_BIENVENIDA = 'akampar:bienvenida'
// Las pantallas de cuenta desmontan la app: sin esto, al volver de ellas la bienvenida saldría otra vez.
let completadaEnEstaApertura = false

/** Si ya se completó en esta instalación. Sin almacenamiento no se sabe: se da por vista. */
export function vioBienvenida(ventana: Window = window): boolean {
  try {
    return ventana.localStorage.getItem(CLAVE_BIENVENIDA) !== null
  } catch {
    return true
  }
}

/**
 * Las pantallas de bienvenida salen en cada instalación de la app, aunque ya se tenga cuenta, y se
 * repiten en cada apertura mientras no se haya iniciado sesión.
 */
export function debeVerBienvenida(conSesion: boolean, ventana: Window = window): boolean {
  return !completadaEnEstaApertura && estaInstalada(ventana) && (!conSesion || !vioBienvenida(ventana))
}

function olvidarBienvenida(ventana: Window): void {
  completadaEnEstaApertura = false
  try {
    ventana.localStorage.removeItem(CLAVE_BIENVENIDA)
  } catch {
    // sin almacenamiento no había nada que olvidar
  }
}

export function marcarBienvenida(ventana: Window = window): void {
  completadaEnEstaApertura = true
  try {
    ventana.localStorage.setItem(CLAVE_BIENVENIDA, '1')
  } catch {
    // modo privado: no queda recuerdo, no pasa nada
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
  completadaEnEstaApertura = false
  cerradaEnEstaApertura = false
  pendiente = null
  oyentes.clear()
}
