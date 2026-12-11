import { Capacitor } from '@capacitor/core'
import { Share } from '@capacitor/share'
import { sinBarraFinal } from './url'

/** App web pública: en el teléfono el origen es `https://localhost`, que no sirve para compartir. */
const APP_URL = sinBarraFinal(import.meta.env.VITE_APP_URL ?? 'https://akampar.vercel.app')

/** Enlace público de una publicación, válido fuera de la app. */
export function enlacePublicacion(id: string): string {
  const base = Capacitor.isNativePlatform() ? APP_URL : window.location.origin
  return `${base}/publicacion/${encodeURIComponent(id)}`
}

export type Resultado = 'compartido' | 'copiado' | 'cancelado' | 'fallo'

const cancelado = (e: unknown) => /cancel|abort/i.test(e instanceof Error ? `${e.name} ${e.message}` : String(e))

/**
 * Hoja nativa de compartir (Android/iOS y navegadores que la tienen).
 * Si no existe, copia el enlace al portapapeles.
 */
export async function compartir(titulo: string, url: string): Promise<Resultado> {
  try {
    if ((await Share.canShare()).value) {
      await Share.share({ title: titulo, text: titulo, url, dialogTitle: 'Compartir publicación' })
      return 'compartido'
    }
  } catch (e) {
    if (cancelado(e)) return 'cancelado'
  }
  try {
    await navigator.clipboard.writeText(url)
    return 'copiado'
  } catch {
    return 'fallo'
  }
}
