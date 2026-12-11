import { Capacitor } from '@capacitor/core'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import * as cliente from './api'
import * as push from './push'
import * as sesion from './sesionApi'

// «AQAB» en base64url son los bytes 1, 0, 1.
const CLAVE = 'AQAB'

let apiConSesion: ReturnType<typeof vi.spyOn>
let publica: string | null

type Falsa = ReturnType<typeof suscripcion>
const suscripcion = (bytes = [1, 0, 1]) => ({
  endpoint: 'https://fcm.googleapis.com/x',
  options: { applicationServerKey: new Uint8Array(bytes).buffer },
  toJSON: () => ({ endpoint: 'https://fcm.googleapis.com/x', keys: { p256dh: 'p', auth: 'a' } }),
  unsubscribe: vi.fn(async () => true),
})

/** Un navegador con push: `actual` es la suscripción que ya tenía. */
function navegador({ permiso = 'default' as NotificationPermission, respuesta = 'granted' as NotificationPermission, actual = null as Falsa | null, registrado = true } = {}) {
  const nueva = suscripcion()
  const pushManager = { getSubscription: vi.fn(async () => actual), subscribe: vi.fn(async () => nueva) }
  const serviceWorker = {
    getRegistration: vi.fn(async () => (registrado ? { pushManager } : undefined)),
    register: vi.fn(async () => undefined),
    ready: Promise.resolve({ pushManager }),
  }
  const requestPermission = vi.fn(async () => respuesta)
  vi.stubGlobal('navigator', { serviceWorker })
  vi.stubGlobal('PushManager', class {})
  vi.stubGlobal('Notification', { permission: permiso, requestPermission })
  return { pushManager, serviceWorker, requestPermission, nueva }
}

beforeEach(() => {
  localStorage.clear()
  publica = CLAVE
  vi.spyOn(cliente, 'api').mockImplementation(async () => ({ clave: publica }) as never)
  apiConSesion = vi.spyOn(sesion, 'apiConSesion').mockResolvedValue(undefined)
})

describe('sin soporte', () => {
  it('no ofrece ni hace nada en un navegador sin push', async () => {
    vi.stubGlobal('navigator', {})
    expect(push.pushDisponible()).toBe(false)
    expect(await push.estadoPush('u1')).toBe('no-disponible')
    await push.sincronizarPush('u1')
    await push.soltarPush()
    expect(apiConSesion).not.toHaveBeenCalled()
  })

  it('en la app de las tiendas tampoco', () => {
    navegador()
    vi.spyOn(Capacitor, 'isNativePlatform').mockReturnValue(true)
    expect(push.pushDisponible()).toBe(false)
  })
})

describe('estado', () => {
  it('apagado, bloqueado o sin claves en el servidor', async () => {
    navegador()
    expect(await push.estadoPush('u1')).toBe('apagado')
    navegador({ permiso: 'denied' })
    expect(await push.estadoPush('u1')).toBe('bloqueado')
    publica = null
    expect(await push.estadoPush('u1')).toBe('no-disponible')
  })
})

describe('activar', () => {
  it('pide permiso, suscribe, avisa al servidor y lo recuerda por persona', async () => {
    const { pushManager, serviceWorker } = navegador({ registrado: false })
    expect(await push.activarPush('u1')).toBe('activo')
    expect(serviceWorker.register).toHaveBeenCalledWith('/sw.js')
    expect(pushManager.subscribe).toHaveBeenCalledWith({ userVisibleOnly: true, applicationServerKey: new Uint8Array([1, 0, 1]) })
    expect(apiConSesion).toHaveBeenCalledWith('/api/v1/cuenta/push', {
      method: 'PUT',
      body: JSON.stringify({ endpoint: 'https://fcm.googleapis.com/x', keys: { p256dh: 'p', auth: 'a' } }),
    })
    navegador({ permiso: 'granted' })
    expect(await push.estadoPush('u1')).toBe('activo')
    expect(await push.estadoPush('otra')).toBe('apagado')
  })

  it.each([
    ['denied', 'bloqueado'],
    ['default', 'apagado'],
  ] as const)('si responde %s queda %s sin suscribir', async (respuesta, estado) => {
    const { pushManager } = navegador({ respuesta })
    expect(await push.activarPush('u1')).toBe(estado)
    expect(pushManager.subscribe).not.toHaveBeenCalled()
  })

  it('sin claves en el servidor no suscribe', async () => {
    const { pushManager } = navegador()
    publica = null
    expect(await push.activarPush('u1')).toBe('no-disponible')
    expect(pushManager.subscribe).not.toHaveBeenCalled()
  })

  it('reutiliza la suscripción vigente y cambia la de una clave vieja', async () => {
    const vigente = suscripcion()
    const con = navegador({ actual: vigente })
    await push.activarPush('u1')
    expect(con.pushManager.subscribe).not.toHaveBeenCalled()

    const vieja = suscripcion([9, 9, 9])
    const otra = navegador({ actual: vieja })
    await push.activarPush('u1')
    expect(vieja.unsubscribe).toHaveBeenCalled()
    expect(otra.pushManager.subscribe).toHaveBeenCalled()
  })
})

describe('sincronizar, desactivar y soltar', () => {
  it('al volver a entrar se reasocia solo si ya los había activado', async () => {
    navegador({ permiso: 'granted' })
    await push.sincronizarPush('u1')
    expect(apiConSesion).not.toHaveBeenCalled()
    localStorage.setItem('akampar:push:u1', '1')
    await push.sincronizarPush('u1')
    expect(apiConSesion).toHaveBeenCalledTimes(1)
    publica = null
    await push.sincronizarPush('u1')
    expect(apiConSesion).toHaveBeenCalledTimes(1)
  })

  it('desactivar borra en el servidor, en el navegador y el recuerdo', async () => {
    const actual = suscripcion()
    navegador({ permiso: 'granted', actual })
    localStorage.setItem('akampar:push:u1', '1')
    expect(await push.desactivarPush('u1')).toBe('apagado')
    expect(apiConSesion).toHaveBeenCalledWith('/api/v1/cuenta/push', { method: 'DELETE', body: JSON.stringify({ endpoint: actual.endpoint }) })
    expect(actual.unsubscribe).toHaveBeenCalled()
    expect(localStorage.getItem('akampar:push:u1')).toBeNull()
  })

  it('si el servidor no responde al desactivar, el navegador igual deja de recibir', async () => {
    const actual = suscripcion()
    navegador({ permiso: 'granted', actual })
    localStorage.setItem('akampar:push:u1', '1')
    apiConSesion.mockRejectedValue(new Error('sin red'))
    expect(await push.desactivarPush('u1')).toBe('apagado')
    expect(actual.unsubscribe).toHaveBeenCalled()
    expect(localStorage.getItem('akampar:push:u1')).toBeNull()
  })

  it('sin suscripción, desactivar no llama al servidor', async () => {
    navegador({ registrado: false })
    await push.desactivarPush('u1')
    expect(apiConSesion).not.toHaveBeenCalled()
  })

  it('al cerrar sesión suelta el navegador pero recuerda la preferencia', async () => {
    const actual = suscripcion()
    navegador({ actual })
    localStorage.setItem('akampar:push:u1', '1')
    await push.soltarPush()
    expect(actual.unsubscribe).toHaveBeenCalled()
    expect(localStorage.getItem('akampar:push:u1')).toBe('1')
  })

  it('sin almacenamiento sigue funcionando', async () => {
    navegador({ permiso: 'granted' })
    vi.stubGlobal('localStorage', {
      getItem: () => {
        throw new Error('bloqueado')
      },
      setItem: () => {
        throw new Error('bloqueado')
      },
      removeItem: () => {
        throw new Error('bloqueado')
      },
    })
    expect(await push.activarPush('u1')).toBe('activo')
    expect(await push.estadoPush('u1')).toBe('apagado')
    await expect(push.desactivarPush('u1')).resolves.toBe('apagado')
  })
})

describe('motivoDeFalloPush', () => {
  it('distingue el servicio de avisos del navegador de un fallo de conexión', () => {
    expect(push.motivoDeFalloPush(new DOMException('push service error', 'AbortError'))).toContain('Brave')
    expect(push.motivoDeFalloPush(new Error('sin red'))).toContain('conexión')
  })
})
