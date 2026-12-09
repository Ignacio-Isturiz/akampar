import { Capacitor } from '@capacitor/core'
import { Share } from '@capacitor/share'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { compartir, enlacePublicacion } from './compartir'

vi.mock('@capacitor/core', () => ({ Capacitor: { isNativePlatform: vi.fn() } }))
vi.mock('@capacitor/share', () => ({ Share: { canShare: vi.fn(), share: vi.fn() } }))

const escribir = vi.fn()

beforeEach(() => {
  vi.mocked(Capacitor.isNativePlatform).mockReturnValue(false)
  vi.mocked(Share.canShare).mockReset()
  vi.mocked(Share.share).mockReset()
  escribir.mockReset().mockResolvedValue(undefined)
  Object.defineProperty(navigator, 'clipboard', { value: { writeText: escribir }, configurable: true })
})

describe('enlacePublicacion', () => {
  it('en web usa el origen actual', () => {
    expect(enlacePublicacion('a b')).toBe(`${window.location.origin}/publicacion/a%20b`)
  })

  it('en el teléfono usa la app web pública, no https://localhost', () => {
    vi.mocked(Capacitor.isNativePlatform).mockReturnValue(true)
    expect(enlacePublicacion('p1')).toBe('https://akampar.vercel.app/publicacion/p1')
  })
})

describe('compartir', () => {
  it('abre la hoja nativa cuando existe', async () => {
    vi.mocked(Share.canShare).mockResolvedValue({ value: true })
    vi.mocked(Share.share).mockResolvedValue({})
    expect(await compartir('Mouse', 'https://x/p1')).toBe('compartido')
    expect(Share.share).toHaveBeenCalledWith(expect.objectContaining({ title: 'Mouse', url: 'https://x/p1' }))
    expect(escribir).not.toHaveBeenCalled()
  })

  it('si la persona cierra la hoja no copia nada', async () => {
    vi.mocked(Share.canShare).mockResolvedValue({ value: true })
    vi.mocked(Share.share).mockRejectedValue(new Error('Share canceled'))
    expect(await compartir('Mouse', 'https://x/p1')).toBe('cancelado')
    expect(escribir).not.toHaveBeenCalled()
  })

  it('sin hoja de compartir copia el enlace', async () => {
    vi.mocked(Share.canShare).mockResolvedValue({ value: false })
    expect(await compartir('Mouse', 'https://x/p1')).toBe('copiado')
    expect(escribir).toHaveBeenCalledWith('https://x/p1')
  })

  it('si la hoja falla por otra razón, también copia', async () => {
    vi.mocked(Share.canShare).mockResolvedValue({ value: true })
    vi.mocked(Share.share).mockRejectedValue(new Error('no disponible'))
    expect(await compartir('Mouse', 'https://x/p1')).toBe('copiado')
  })

  it('avisa si tampoco puede copiar', async () => {
    vi.mocked(Share.canShare).mockResolvedValue({ value: false })
    escribir.mockRejectedValue(new Error('sin permiso'))
    expect(await compartir('Mouse', 'https://x/p1')).toBe('fallo')
  })
})
