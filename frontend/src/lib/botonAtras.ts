import { App } from '@capacitor/app'
import { Capacitor } from '@capacitor/core'
import type { router as Router } from '../router'

/**
 * Botón «atrás» de Android en la app nativa: navega por el historial del router y solo
 * cierra la app desde la primera pantalla (en web el navegador ya lo gestiona).
 */
export function registrarBotonAtras(router: typeof Router) {
  if (!Capacitor.isNativePlatform()) return
  void App.addListener('backButton', ({ canGoBack }) => {
    if (canGoBack) void router.navigate(-1)
    else void App.exitApp()
  })
}
