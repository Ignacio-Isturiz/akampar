// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { escanearEnApp, escanerNativo, leerEnWeb } from './escaner'

const { scanBarcode, plataforma, start, stop } = vi.hoisted(() => ({
  scanBarcode: vi.fn(),
  plataforma: vi.fn(),
  start: vi.fn(),
  stop: vi.fn(),
}))
vi.mock('@capacitor/barcode-scanner', () => ({
  CapacitorBarcodeScanner: { scanBarcode },
  CapacitorBarcodeScannerTypeHint: { QR_CODE: 0 },
  CapacitorBarcodeScannerAndroidScanningLibrary: { ZXING: 'zxing' },
}))
vi.mock('@capacitor/core', () => ({
  Capacitor: { getPlatform: plataforma, isNativePlatform: () => plataforma() !== 'web' },
}))
vi.mock('html5-qrcode', () => ({
  Html5Qrcode: class {
    start = start
    stop = stop
  },
  Html5QrcodeSupportedFormats: { QR_CODE: 0 },
}))

const parar = vi.fn()
const getUserMedia = vi.fn()

beforeEach(() => {
  for (const f of [scanBarcode, plataforma, start, stop, parar, getUserMedia]) f.mockReset()
  scanBarcode.mockResolvedValue({ ScanResult: 'leido' })
  start.mockResolvedValue(undefined)
  stop.mockResolvedValue(undefined)
  getUserMedia.mockResolvedValue({ getTracks: () => [{ stop: parar }] })
  vi.stubGlobal('navigator', { mediaDevices: { getUserMedia } })
})

describe('escáner de la app', () => {
  it('en Android pide la cámara primero y la suelta antes de abrir el escáner', async () => {
    plataforma.mockReturnValue('android')
    expect(escanerNativo()).toBe(true)
    expect(await escanearEnApp()).toBe('leido')
    expect(parar).toHaveBeenCalledOnce()
    expect(scanBarcode).toHaveBeenCalledWith(expect.objectContaining({ hint: 0 }))
  })

  it('en Android sin permiso no abre el escáner', async () => {
    plataforma.mockReturnValue('android')
    getUserMedia.mockRejectedValue(new Error('NotAllowedError'))
    await expect(escanearEnApp()).rejects.toThrow('NotAllowedError')
    expect(scanBarcode).not.toHaveBeenCalled()
  })

  it('en iOS el escáner pide su propio permiso', async () => {
    plataforma.mockReturnValue('ios')
    expect(await escanearEnApp()).toBe('leido')
    expect(getUserMedia).not.toHaveBeenCalled()
  })

  it('cerrar el escáner no es un fallo; lo demás sí', async () => {
    plataforma.mockReturnValue('ios')
    scanBarcode.mockRejectedValueOnce({ code: 'OS-PLUG-BARC-0006' })
    expect(await escanearEnApp()).toBeNull()
    scanBarcode.mockRejectedValueOnce(new Error('sin cámara'))
    await expect(escanearEnApp()).rejects.toThrow('sin cámara')
  })
})

describe('lector de la web', () => {
  const leyendo = () => vi.waitFor(() => expect(start).toHaveBeenCalled())

  it('entrega el primer QR y apaga la cámara', async () => {
    plataforma.mockReturnValue('web')
    expect(escanerNativo()).toBe(false)
    const alLeer = vi.fn()
    leerEnWeb('visor', alLeer, vi.fn())
    await leyendo()
    const alDetectar = start.mock.calls[0][2] as (t: string) => void
    alDetectar('uno')
    alDetectar('dos')
    expect(alLeer).toHaveBeenCalledExactlyOnceWith('uno')
    await vi.waitFor(() => expect(stop).toHaveBeenCalledOnce())
  })

  it('cerrar mientras arranca también apaga la cámara', async () => {
    let listo: () => void = () => {}
    start.mockImplementation(() => new Promise<void>((r) => (listo = r)))
    const apagar = leerEnWeb('visor', vi.fn(), vi.fn())
    await leyendo()
    apagar()
    listo()
    await vi.waitFor(() => expect(stop).toHaveBeenCalledOnce())
  })

  it('avisa si no se puede usar la cámara', async () => {
    start.mockRejectedValue(new Error('NotAllowedError'))
    const alFallar = vi.fn()
    leerEnWeb('visor', vi.fn(), alFallar)
    await vi.waitFor(() => expect(alFallar).toHaveBeenCalledOnce())
  })
})
