type LogoProps = {
  /** "claro" sobre fotos o fondos oscuros, "bosque" sobre fondos claros */
  tono?: 'claro' | 'bosque'
  className?: string
}

/** Logotipo: cumbre sobre la "A" y nombre en cursiva (peso 800). */
export function Logo({ tono = 'bosque', className = '' }: Readonly<LogoProps>) {
  return (
    <span className={`logo logo--${tono} ${className}`}>
      <svg className="logo__cumbre" viewBox="0 0 40 16" aria-hidden focusable={false}>
        <path d="M2 15 15 2.5l5.5 5.3L24 4.6 38 15Z" fill="currentColor" />
        <path d="m15 2.5-3.2 4.6 3.2-1.2 2.7 1.6Z" fill="var(--logo-nieve, #fff)" />
      </svg>
      <span className="logo__texto">Akampar</span>
    </span>
  )
}
