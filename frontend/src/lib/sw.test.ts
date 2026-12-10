/** Los avisos push que pinta `public/sw.js` (el resto del service worker es caché). */
import { describe, expect, it, vi } from 'vitest'
import codigo from '../../public/sw.js?raw'

const ORIGEN = 'https://app.akampar.com'

type Oyente = (evento: Record<string, unknown>) => void

function cargar(abiertas: unknown[] = []) {
  const oyentes: Record<string, Oyente> = {}
  const self = {
    location: { origin: ORIGEN },
    addEventListener: (tipo: string, oyente: Oyente) => {
      oyentes[tipo] = oyente
    },
    registration: { showNotification: vi.fn(async () => undefined) },
    clients: { matchAll: vi.fn(async () => abiertas), openWindow: vi.fn(async () => undefined) },
  }
  new Function('self', codigo)(self)
  /** Lanza el evento y espera lo que el service worker deje pendiente. */
  const lanzar = async (tipo: string, evento: Record<string, unknown>) => {
    let pendiente: Promise<unknown> | undefined
    oyentes[tipo]({ ...evento, waitUntil: (p: Promise<unknown>) => (pendiente = p) })
    await pendiente
  }
  return { self, lanzar }
}

const pestana = (url = `${ORIGEN}/`) => {
  const cliente = { url, postMessage: vi.fn(), focus: vi.fn() }
  cliente.focus.mockResolvedValue(cliente)
  return cliente
}

const toque = (url?: string) => ({ notification: { close: vi.fn(), data: url ? { url } : undefined } })

describe('push', () => {
  it('muestra el aviso y se lo cuenta a las pantallas abiertas', async () => {
    const abierta = pestana()
    const { self, lanzar } = cargar([abierta])
    await lanzar('push', { data: { json: () => ({ title: 'Aprobada', body: 'Ya se ve', url: '/publicacion/1' }) } })
    expect(self.registration.showNotification).toHaveBeenCalledWith('Aprobada', {
      body: 'Ya se ve',
      icon: '/icon-192.png',
      data: { url: '/publicacion/1' },
    })
    expect(abierta.postMessage).toHaveBeenCalledWith({ tipo: 'aviso' })
  })

  it('sin datos o sin JSON también muestra algo', async () => {
    const { self, lanzar } = cargar()
    await lanzar('push', { data: null })
    expect(self.registration.showNotification).toHaveBeenLastCalledWith('Akampar', expect.objectContaining({ body: '' }))
    const roto = () => {
      throw new Error('no es JSON')
    }
    await lanzar('push', { data: { json: roto, text: () => 'hola' } })
    expect(self.registration.showNotification).toHaveBeenLastCalledWith('Akampar', expect.objectContaining({ body: 'hola' }))
  })
})

describe('tocar el aviso', () => {
  it('le pide a la pestaña abierta ir a la pantalla indicada, sin recargarla', async () => {
    const abierta = pestana()
    const { self, lanzar } = cargar([abierta])
    await lanzar('notificationclick', toque('/perfil'))
    expect(abierta.focus).toHaveBeenCalled()
    expect(abierta.postMessage).toHaveBeenCalledWith({ tipo: 'abrir', ruta: '/perfil' })
    expect(self.clients.openWindow).not.toHaveBeenCalled()
  })

  it('sin pestaña abre una, y si no puede traer la abierta al frente, también', async () => {
    const sola = cargar()
    await sola.lanzar('notificationclick', toque())
    expect(sola.self.clients.openWindow).toHaveBeenCalledWith(`${ORIGEN}/notificaciones`)

    const rebelde = pestana()
    rebelde.focus.mockRejectedValue(new Error('sin permiso'))
    const con = cargar([rebelde])
    await con.lanzar('notificationclick', toque('/perfil'))
    expect(con.self.clients.openWindow).toHaveBeenCalledWith(`${ORIGEN}/perfil`)
  })

  it('nunca abre una dirección de fuera', async () => {
    const { self, lanzar } = cargar()
    await lanzar('notificationclick', toque('https://malo.example/robar'))
    expect(self.clients.openWindow).toHaveBeenCalledWith(`${ORIGEN}/`)
  })
})
