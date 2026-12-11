import { useState, useSyncExternalStore } from 'react'
import { instalarApp } from '../instalar'

const CLAVE = 'akampar:aviso-instalar'
const SIETE_DIAS = 7 * 24 * 60 * 60 * 1000

function cerradoHacePoco() {
  try {
    return Date.now() - Number(localStorage.getItem(CLAVE)) < SIETE_DIAS
  } catch {
    return false
  }
}

function recordarCierre() {
  try {
    localStorage.setItem(CLAVE, String(Date.now()))
  } catch {
    // modo privado: volverá a salir en la siguiente visita
  }
}

/** En qué celular o tablet se está; `null` en computador y en navegadores dentro de otras apps. */
function equipo(): 'ios' | 'android' | null {
  const { userAgent, maxTouchPoints } = navigator
  const ios = /iPhone|iPad|iPod/.test(userAgent) || (/Macintosh/.test(userAgent) && maxTouchPoints > 1)
  if (ios) return /Safari\//.test(userAgent) && !/GSA\//.test(userAgent) ? 'ios' : null // GSA: app de Google
  return /Android/.test(userAgent) && !/; wv\)/.test(userAgent) ? 'android' : null
}

const sinCambios = () => () => {}

/** Aviso fijo abajo para quien visita la landing desde el celular: hace lo mismo que el botón «Instalar». */
export function AvisoInstalar() {
  // La página se prerenderiza sin aviso: el equipo solo se conoce en el navegador.
  const tipo = useSyncExternalStore(sinCambios, equipo, () => null)
  const [cerrado, setCerrado] = useState(false)

  if (!tipo || cerrado || cerradoHacePoco()) return null

  const cerrar = () => {
    recordarCierre()
    setCerrado(true)
  }

  return (
    <aside className="aviso-instalar" aria-label="Instalar Akampar">
      <p>
        <strong>Instala Akampar</strong>
        {tipo === 'ios' ? 'Abre la app, toca Compartir y «Agregar a inicio».' : 'Tenla a la mano en tu celular.'}
      </p>
      <button type="button" className="aviso-instalar__boton" onClick={() => void instalarApp()}>
        {tipo === 'ios' ? 'Abrir' : 'Instalar'}
      </button>
      <button type="button" className="aviso-instalar__cerrar" aria-label="Cerrar" onClick={cerrar}>
        ×
      </button>
    </aside>
  )
}
