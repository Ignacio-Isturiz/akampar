export function Paginacion({ pagina, total, onCambio }: Readonly<{ pagina: number; total: number; onCambio: (p: number) => void }>) {
  if (total <= 1 && pagina === 1) return null
  return (
    <nav className="paginas" aria-label="Páginas">
      <button type="button" className="btn btn--contorno" disabled={pagina <= 1} onClick={() => onCambio(pagina - 1)}>
        Anterior
      </button>
      <span>
        Página {pagina} de {total}
      </span>
      <button type="button" className="btn btn--contorno" disabled={pagina >= total} onClick={() => onCambio(pagina + 1)}>
        Siguiente
      </button>
    </nav>
  )
}
