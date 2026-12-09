import { App } from '@capacitor/app'
import { Capacitor } from '@capacitor/core'
import type { router as Router } from '../router'

/** Ventanas abiertas encima de la pantalla (visor de fotos…): «atrás» cierra primero la de arriba. */
const cerradores: (() => void)[] = []

/** Registra una ventana para que «atrás» la cierre. Devuelve la función que la quita del registro. */
export function cerrarConAtras(cerrar: () => void): () => void {
  cerradores.push(cerrar)
  return () => {
    const i = cerradores.lastIndexOf(cerrar)
    if (i >= 0) cerradores.splice(i, 1)
  }
}

/**
 * Botón «atrás» de Android en la app nativa: cierra la ventana abierta si la hay; si no, navega
 * por el historial del router y solo cierra la app desde la primera pantalla (en web el navegador
 * ya lo gestiona).
 */
export function registrarBotonAtras(router: typeof Router) {
  if (!Capacitor.isNativePlatform()) return
  void App.addListener('backButton', ({ canGoBack }) => {
    const ventana = cerradores.at(-1)
    if (ventana) ventana()
    else if (canGoBack) void router.navigate(-1)
    else void App.exitApp()
  })
}
