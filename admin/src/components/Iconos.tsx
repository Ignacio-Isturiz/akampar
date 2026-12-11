import type { ReactNode } from 'react'

function Icono({ children }: Readonly<{ children: ReactNode }>) {
  return (
    <svg
      className="icono"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
      focusable={false}
    >
      {children}
    </svg>
  )
}

export const IconoCapas = () => (
  <Icono>
    <path d="m12 3 9 5-9 5-9-5Z" />
    <path d="m3 12.5 9 5 9-5" />
    <path d="m3 17 9 5 9-5" />
  </Icono>
)

export const IconoPersonas = () => (
  <Icono>
    <circle cx="9" cy="8" r="4" />
    <path d="M2.5 21a6.5 6.5 0 0 1 13 0M16 4.3a4 4 0 0 1 0 7.4M18 14.8a6.5 6.5 0 0 1 3.5 6.2" />
  </Icono>
)

export const IconoCuadros = () => (
  <Icono>
    <rect x="3" y="3" width="7.5" height="7.5" rx="2" />
    <rect x="13.5" y="3" width="7.5" height="7.5" rx="2" />
    <rect x="3" y="13.5" width="7.5" height="7.5" rx="2" />
    <rect x="13.5" y="13.5" width="7.5" height="7.5" rx="2" />
  </Icono>
)

export const IconoRamas = () => (
  <Icono>
    <path d="M6 3v12a3 3 0 0 0 3 3h3M6 8h6" />
    <rect x="12" y="5" width="9" height="6" rx="2" />
    <rect x="12" y="15" width="9" height="6" rx="2" />
  </Icono>
)

export const IconoPausa = () => (
  <Icono>
    <circle cx="12" cy="12" r="9" />
    <path d="M10 9v6M14 9v6" />
  </Icono>
)

export const IconoMas = () => (
  <Icono>
    <path d="M12 5v14M5 12h14" />
  </Icono>
)

export const IconoLupa = () => (
  <Icono>
    <circle cx="11" cy="11" r="7" />
    <path d="m20 20-4-4" />
  </Icono>
)

export const IconoLapiz = () => (
  <Icono>
    <path d="M4 20h4L19 9a2.8 2.8 0 0 0-4-4L4 16Z" />
    <path d="m14 6 4 4" />
  </Icono>
)

export const IconoBasura = () => (
  <Icono>
    <path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v5M14 11v5" />
  </Icono>
)

export const IconoBandera = () => (
  <Icono>
    <path d="M5 21V4M5 4h11l-2 4 2 4H5" />
  </Icono>
)

export const IconoPuntos = () => (
  <svg className="icono" viewBox="0 0 24 24" fill="currentColor" aria-hidden focusable={false}>
    {[6, 12, 18].flatMap((y) => [9, 15].map((x) => <circle key={`${x}-${y}`} cx={x} cy={y} r="1.7" />))}
  </svg>
)

const PINOS = [
  [196, 1],
  [224, 1.35],
  [256, 0.9],
  [284, 1.15],
]

/** Montañas y pinos del encabezado: solo decoración. */
export function Paisaje() {
  return (
    <svg className="paisaje" viewBox="0 0 320 90" preserveAspectRatio="xMaxYMax meet" aria-hidden focusable={false}>
      <path d="M0 90 62 34l30 26 48-48 42 46 30-24 36 30 24-18 48 44Z" fill="#cfe3d5" />
      <path d="m140 12-16 16 9-3 7 6 8-5 9 4Z" fill="#fff" />
      <path d="M40 90 112 44l40 28 46-36 74 54Z" fill="#9cc4aa" />
      {PINOS.map(([x, escala]) => (
        <path
          key={x}
          transform={`translate(${x} 90) scale(${escala})`}
          d="m0-40 9 13H4l9 12H7l10 13H2v2h-4v-2h-15l10-13h-6l9-12h-5Z"
          fill="#1f5c3a"
        />
      ))}
    </svg>
  )
}
