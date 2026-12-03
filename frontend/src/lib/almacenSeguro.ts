import { Capacitor } from '@capacitor/core'
import { SecureStoragePlugin } from 'capacitor-secure-storage-plugin'

/**
 * Token de renovación en la app nativa: Keychain (iOS) o almacenamiento cifrado con Keystore
 * (Android). En web no se usa: allí va en una cookie HttpOnly que JavaScript no puede leer.
 */
const CLAVE = 'akampar.renovacion'

export const esApp = () => Capacitor.isNativePlatform()

export async function leerTokenRenovacion(): Promise<string | null> {
  try {
    return (await SecureStoragePlugin.get({ key: CLAVE })).value
  } catch {
    return null // el plugin lanza si la clave no existe
  }
}

export async function guardarTokenRenovacion(token: string): Promise<void> {
  await SecureStoragePlugin.set({ key: CLAVE, value: token })
}

export async function borrarTokenRenovacion(): Promise<void> {
  try {
    await SecureStoragePlugin.remove({ key: CLAVE })
  } catch {
    // Ya no estaba.
  }
}
