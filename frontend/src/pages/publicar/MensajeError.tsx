export function MensajeError({ id, texto }: Readonly<{ id: string; texto?: string }>) {
  return (
    <p id={id} className="publicar__error" role="alert" hidden={!texto}>
      {texto}
    </p>
  )
}
