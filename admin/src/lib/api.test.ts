import { beforeEach, describe, expect, it, vi } from 'vitest'

const json = (cuerpo: unknown, status = 200) =>
  new Response(JSON.stringify(cuerpo), { status, headers: { 'Content-Type': 'application/json' } })
const SESION = { usuario: { id: '1', nombre: 'Jefa', correo: 'jefa@correo.com' }, token: 't1' }

let fetch: ReturnType<typeof vi.fn>
let api: typeof import('./api')

beforeEach(async () => {
  vi.resetModules()
  vi.useRealTimers()
  fetch = vi.fn()
  vi.stubGlobal('fetch', fetch)
  api = await import('./api')
})

const llamada = (i: number) => fetch.mock.calls[i] as [string, RequestInit]
const cabecera = (i: number, nombre: string) => new Headers(llamada(i)[1].headers).get(nombre)

describe('ingreso', () => {
  it('pide el desafío y luego guarda el token solo en memoria', async () => {
    fetch.mockResolvedValueOnce(json({ desafioId: 'd1' }, 202)).mockResolvedValueOnce(json(SESION))
    expect(await api.iniciarIngreso('jefa@correo.com', 'x')).toBe('d1')
    expect((await api.verificarCodigo('d1', '123456')).nombre).toBe('Jefa')
    fetch.mockResolvedValueOnce(json([]))
    await api.conSesion('/usuarios')
    expect(llamada(2)[0]).toBe('/api/v1/admin/usuarios')
    expect(cabecera(2, 'Authorization')).toBe('Bearer t1')
    expect(localStorage).toHaveLength(0)
  })

  it('muestra el mensaje del servidor', async () => {
    fetch.mockResolvedValueOnce(json({ detail: 'Correo o contraseña incorrectos.' }, 401))
    await expect(api.iniciarIngreso('a@b.co', 'x')).rejects.toThrow('Correo o contraseña incorrectos.')
  })

  it('explica los fallos sin detalle o sin red', async () => {
    fetch.mockResolvedValueOnce(new Response('<html>', { status: 502 }))
    const error = await api.iniciarIngreso('a@b.co', 'x').catch((e: unknown) => e)
    expect(api.mensajeDe(error)).toContain('No pudimos completar')
    expect(api.mensajeDe(new TypeError('red'))).toContain('No hay conexión')
  })
})

describe('sesión', () => {
  it('renueva con la cabecera anti-CSRF y comparte la respuesta', async () => {
    fetch.mockResolvedValue(json(SESION))
    await Promise.all([api.renovar(), api.renovar()])
    expect(fetch).toHaveBeenCalledTimes(1)
    expect(cabecera(0, 'X-Akampar-Cliente')).toBe('web')
  })

  it('devuelve null si terminó y lanza si el servidor falla', async () => {
    fetch.mockResolvedValueOnce(json({}, 401))
    expect(await api.renovar()).toBeNull()
    fetch.mockResolvedValueOnce(json({}, 500))
    await expect(api.renovar()).rejects.toThrow()
    fetch.mockRejectedValueOnce(new TypeError('red'))
    await expect(api.renovar()).rejects.toThrow('red')
  })

  it('reintenta cuando otra pestaña está renovando', async () => {
    vi.useFakeTimers()
    fetch.mockResolvedValueOnce(json({}, 409)).mockResolvedValueOnce(json(SESION))
    const pendiente = api.renovar()
    await vi.advanceTimersByTimeAsync(900)
    expect((await pendiente)?.id).toBe('1')
  })

  it('ante un 401 renueva una vez y repite', async () => {
    fetch
      .mockResolvedValueOnce(json(SESION))
      .mockResolvedValueOnce(json({}, 401))
      .mockResolvedValueOnce(json({ ...SESION, token: 't2' }))
      .mockResolvedValueOnce(json({ total: 0 }))
    expect(await api.conSesion('/usuarios')).toEqual({ total: 0 })
    expect(cabecera(3, 'Authorization')).toBe('Bearer t2')
  })

  it('avisa cuando ya no hay sesión', async () => {
    const aviso = vi.fn()
    const dejar = api.escucharExpiracion(aviso)
    fetch.mockResolvedValueOnce(json({}, 401))
    await expect(api.conSesion('/usuarios')).rejects.toThrow('Tu sesión terminó')
    fetch.mockResolvedValueOnce(json(SESION)).mockResolvedValueOnce(json({}, 401))
    fetch.mockResolvedValueOnce(json(SESION)).mockResolvedValueOnce(json({}, 401))
    await expect(api.conSesion('/usuarios')).rejects.toThrow('Tu sesión terminó')
    expect(aviso).toHaveBeenCalledTimes(2)
    dejar()
  })

  it('no confunde otros errores con una sesión vencida', async () => {
    fetch.mockResolvedValueOnce(json(SESION)).mockResolvedValueOnce(json({ detail: 'Repetido' }, 409))
    await expect(api.conSesion('/x')).rejects.toThrow('Repetido')
  })

  it('al salir olvida el token', async () => {
    fetch.mockResolvedValueOnce(json(SESION))
    await api.renovar()
    fetch.mockResolvedValueOnce(new Response(null, { status: 204 }))
    await api.salir()
    fetch.mockResolvedValueOnce(json({}, 401))
    await expect(api.conSesion('/usuarios')).rejects.toThrow()
    expect(llamada(2)[0]).toBe('/api/v1/admin/auth/renovar')
  })
})
