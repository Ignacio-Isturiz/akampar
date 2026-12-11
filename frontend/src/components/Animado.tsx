/**
 * Texto de espera con puntos que saltan: lo que termina en «…» se ve vivo. Cualquier otro texto
 * sale tal cual, así que se puede envolver una etiqueta que cambia («Enviar» → «Enviando…»).
 */
export function Animado({ children }: Readonly<{ children: string }>) {
  if (!children.endsWith('…')) return <>{children}</>
  return (
    <span className="animado">
      {children.slice(0, -1)}
      {/* El lector de pantalla oye los puntos suspensivos de siempre. */}
      <span className="sr-only">…</span>
      <span className="animado__puntos" aria-hidden>
        <i />
        <i />
        <i />
      </span>
    </span>
  )
}
