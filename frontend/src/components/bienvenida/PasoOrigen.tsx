import { CANALES, enviarOrigen, type Canal } from '../../lib/origen'

/** Opcional: la app no la necesita para funcionar y Apple no admite exigirla. */
export function PasoOrigen({ alSeguir }: Readonly<{ alSeguir: () => void }>) {
  const responder = (canal: Canal) => {
    // Si no hay conexión se pierde la respuesta: no vale la pena detener a nadie por ella.
    enviarOrigen(canal).catch(() => {})
    alSeguir()
  }
  return (
    <>
      <div className="bienvenida__paso">
        <h2>¿Dónde escuchaste de Akampar?</h2>
        <p>Es anónimo y nos ayuda a llegar a más deportistas.</p>
        <ul className="bienvenida__opciones">
          {CANALES.map(([canal, nombre]) => (
            <li key={canal}>
              <button type="button" onClick={() => responder(canal)}>
                {nombre}
              </button>
            </li>
          ))}
        </ul>
      </div>
      <div className="bienvenida__abajo">
        <button type="button" className="bienvenida__saltar" onClick={alSeguir}>
          Omitir
        </button>
      </div>
    </>
  )
}
