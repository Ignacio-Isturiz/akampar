import { useState, type SubmitEvent } from 'react'
import { mensajeDe } from '../lib/api'

/** Envío de formularios: bloquea el doble clic y muestra el error del servidor. */
export function useEnvio(accion: () => Promise<void>) {
  const [ocupado, setOcupado] = useState(false)
  const [error, setError] = useState('')
  const enviar = async (ev?: SubmitEvent) => {
    ev?.preventDefault()
    if (ocupado) return
    setOcupado(true)
    setError('')
    try {
      await accion()
    } catch (e) {
      setError(mensajeDe(e))
    } finally {
      setOcupado(false)
    }
  }
  return { ocupado, error, enviar }
}
