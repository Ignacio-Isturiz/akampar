/** «¿Dónde escuchaste de Akampar?»: respuesta anónima, sin sesión ni identificadores. */
import { Capacitor } from '@capacitor/core'
import { api } from './api'

export const CANALES = [
  ['instagram', 'Instagram'],
  ['tiktok', 'TikTok'],
  ['amigo', 'Un amigo o familiar'],
  ['google', 'Google'],
  ['otro', 'Otro'],
] as const

export type Canal = (typeof CANALES)[number][0]

export const enviarOrigen = (canal: Canal) =>
  api<void>('/api/v1/origen', { method: 'POST', body: JSON.stringify({ canal, plataforma: Capacitor.getPlatform() }) })
