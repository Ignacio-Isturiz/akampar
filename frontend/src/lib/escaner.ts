/** Leer el QR de entrega: escáner del sistema en la app y lector propio en la web. */
import { Capacitor } from '@capacitor/core'

/** Código con el que el plugin avisa que la persona cerró el escáner. */
const CANCELADO = 'OS-PLUG-BARC-0006'

export const escanerNativo = () => Capacitor.isNativePlatform()

async function exigirCamara(): Promise<void> {
  const flujo = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } })
  flujo.getTracks().forEach((pista) => pista.stop())
}

const fueCancelado = (e: unknown) =>
  (e as { code?: string } | null)?.code === CANCELADO || /cancel/i.test(String((e as Error | null)?.message ?? ''))

/** En la app: el texto del QR, o null si la persona cierra el escáner. Lanza si no hay cámara o permiso. */
export async function escanearEnApp(): Promise<string | null> {
  // En Android se pide antes el permiso: sale en el idioma del teléfono y, si se niega, no aparece el
  // aviso en inglés que trae la librería del escáner.
  if (Capacitor.getPlatform() === 'android') await exigirCamara()
  // El lector pesa: se descarga solo al escanear, no al abrir el chat.
  const { CapacitorBarcodeScanner, CapacitorBarcodeScannerAndroidScanningLibrary, CapacitorBarcodeScannerTypeHint } =
    await import('@capacitor/barcode-scanner')
  try {
    const { ScanResult } = await CapacitorBarcodeScanner.scanBarcode({
      hint: CapacitorBarcodeScannerTypeHint.QR_CODE,
      scanInstructions: 'Apunta al código del vendedor',
      // ZXing lee en el teléfono, sin el servicio de ML Kit.
      android: { scanningLibrary: CapacitorBarcodeScannerAndroidScanningLibrary.ZXING },
    })
    return ScanResult
  } catch (e) {
    if (fueCancelado(e)) return null
    throw e
  }
}

/**
 * En la web: muestra la cámara dentro del elemento `id` hasta leer un QR. Devuelve cómo apagarla,
 * también si todavía está arrancando.
 */
export function leerEnWeb(id: string, alLeer: (texto: string) => void, alFallar: () => void): () => void {
  let cerrado = false
  const arranque = import('html5-qrcode').then(async ({ Html5Qrcode, Html5QrcodeSupportedFormats }) => {
    if (cerrado) return null
    const lector = new Html5Qrcode(id, { verbose: false, formatsToSupport: [Html5QrcodeSupportedFormats.QR_CODE] })
    await lector.start(
      { facingMode: 'environment' },
      { fps: 10 },
      (texto) => {
        if (cerrado) return
        apagar()
        alLeer(texto)
      },
      () => {}, // cada cuadro sin QR: no es un error
    )
    return lector
  })
  const apagar = () => {
    cerrado = true
    arranque.then((lector) => lector?.stop()).catch(() => {})
  }
  arranque.catch(() => {
    if (!cerrado) alFallar()
  })
  return apagar
}
