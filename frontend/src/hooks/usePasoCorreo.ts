import { useCallback } from 'react'
import { useSearchParams } from 'react-router'

/**
 * En móvil, «Ingresar» y «Registro» son dos pasos: primero las opciones (Google, Apple o
 * correo) y luego el formulario con el correo. El paso vive en la URL (`?correo=1`) para que
 * el botón «atrás» (también el de Android) vuelva a las opciones. En web ambos van juntos y
 * este paso no se usa.
 */
export function usePasoCorreo() {
  const [params, setParams] = useSearchParams()
  const enCorreo = params.has('correo')

  const irACorreo = useCallback(() => {
    setParams((p) => {
      const siguiente = new URLSearchParams(p)
      siguiente.set('correo', '1')
      return siguiente
    })
  }, [setParams])

  return { enCorreo, irACorreo }
}
