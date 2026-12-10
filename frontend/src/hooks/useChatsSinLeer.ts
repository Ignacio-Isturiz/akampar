import { useEffect, useState } from 'react'
import { mantenerAlDia } from '../lib/actualizacion'
import { alLlegarAviso } from '../lib/avisos'
import { alCambiarChats, chatsSinLeer } from '../lib/chat'
import { useSesion } from '../lib/sesion'

/** Cuántos chats tienen algo nuevo; 0 sin sesión o sin conexión. */
export function useChatsSinLeer(): number {
  const id = useSesion().usuario?.id
  const [estado, setEstado] = useState({ de: '', total: 0 })

  useEffect(() => {
    if (!id) return undefined
    let vigente = true
    const refrescar = () =>
      void chatsSinLeer().then(
        (total) => vigente && setEstado({ de: id, total }),
        () => {},
      )
    refrescar()
    const dejar = [mantenerAlDia(refrescar), alCambiarChats(refrescar), alLlegarAviso(refrescar)]
    return () => {
      vigente = false
      dejar.forEach((soltar) => soltar())
    }
  }, [id])

  return id && estado.de === id ? estado.total : 0
}
