import { APP_URL } from './config'

type NavegadorConInstalar = Navigator & { install?: (url?: string, idManifiesto?: string) => Promise<unknown> }

/**
 * Botón «Instalar»: sin guías ni preguntas.
 * 1. Si el navegador trae la Web Install API (Chrome/Edge recientes), instala la app desde aquí mismo.
 * 2. Si no, abre la app con `?instalar=1`, que ofrece el diálogo nativo de instalación con un toque.
 *    En iPhone, Safari no deja instalar por código: la app se abre y se añade desde Compartir.
 */
export async function instalarApp(navegador: NavegadorConInstalar = navigator, ir = (url: string) => location.assign(url)) {
  const destino = `${APP_URL}/`
  if (typeof navegador.install === 'function') {
    try {
      await navegador.install(destino, destino)
      return
    } catch {
      // el usuario canceló o el navegador no lo permitió desde otro dominio: seguimos con el plan B
    }
  }
  ir(`${APP_URL}/?instalar=1`)
}
