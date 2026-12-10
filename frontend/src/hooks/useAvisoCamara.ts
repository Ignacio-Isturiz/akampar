import { Capacitor } from '@capacitor/core'
import { useEffect, useState, type RefObject } from 'react'

const AVISO = 'Si la cámara no abrió, actívala en Ajustes → Apps → Akampar → Permisos, o usa una foto de la galería.'

/**
 * En la app de Android, si se negó el permiso de cámara, el selector con `capture` se cierra sin decir
 * nada: solo llega `cancel`. Devuelve el texto que lo explica, o vacío.
 */
export function useAvisoCamara(entrada: RefObject<HTMLInputElement | null>): string {
  const [aviso, setAviso] = useState('')

  useEffect(() => {
    const campo = entrada.current
    if (!campo || Capacitor.getPlatform() !== 'android') return undefined
    const alCancelar = () => setAviso(AVISO)
    const alElegir = () => setAviso('')
    campo.addEventListener('cancel', alCancelar)
    campo.addEventListener('change', alElegir)
    return () => {
      campo.removeEventListener('cancel', alCancelar)
      campo.removeEventListener('change', alElegir)
    }
  }, [entrada])

  return aviso
}
