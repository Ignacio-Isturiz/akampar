import { useEffect, useRef, useState } from 'react'
import { Aviso, Logo } from '../components/Base'
import { Paisaje } from '../components/Iconos'
import { useEnvio } from '../hooks/useEnvio'
import { iniciarIngreso, verificarCodigo, type Administrador } from '../lib/api'

type Props = { onEntrar: (quien: Administrador) => void }

export function Ingresar({ onEntrar }: Readonly<Props>) {
  const [desafio, setDesafio] = useState('')
  const [correo, setCorreo] = useState('')

  return (
    <main className="acceso">
      <div className="tarjeta acceso__tarjeta">
        <div className="acceso__cabeza">
          <Logo />
          <Paisaje />
        </div>
        {desafio ? (
          <PasoCodigo correo={correo} desafio={desafio} onEntrar={onEntrar} onVolver={() => setDesafio('')} />
        ) : (
          <PasoClave correo={correo} onCorreo={setCorreo} onDesafio={setDesafio} />
        )}
      </div>
    </main>
  )
}

type ClaveProps = { correo: string; onCorreo: (v: string) => void; onDesafio: (id: string) => void }

function PasoClave({ correo, onCorreo, onDesafio }: Readonly<ClaveProps>) {
  const [contrasena, setContrasena] = useState('')
  const { ocupado, error, enviar } = useEnvio(async () => onDesafio(await iniciarIngreso(correo.trim(), contrasena)))
  return (
    <form onSubmit={enviar}>
      <h1>Ingresa al panel</h1>
      <p className="nota">Acceso exclusivo para el equipo de Akampar.</p>
      <label className="campo">
        Correo{' '}
        <input type="email" autoComplete="username" required value={correo} onChange={(e) => onCorreo(e.target.value)} />
      </label>
      <label className="campo">
        Contraseña{' '}
        <input
          type="password"
          autoComplete="current-password"
          required
          value={contrasena}
          onChange={(e) => setContrasena(e.target.value)}
        />
      </label>
      <Aviso>{error}</Aviso>
      <button type="submit" className="btn" disabled={ocupado}>
        {ocupado ? 'Comprobando…' : 'Continuar'}
      </button>
    </form>
  )
}

type CodigoProps = Props & { correo: string; desafio: string; onVolver: () => void }

function PasoCodigo({ correo, desafio, onEntrar, onVolver }: CodigoProps) {
  const [codigo, setCodigo] = useState('')
  const campo = useRef<HTMLInputElement>(null)
  useEffect(() => {
    campo.current?.focus()
  }, [])
  const { ocupado, error, enviar } = useEnvio(async () => onEntrar(await verificarCodigo(desafio, codigo)))
  return (
    <form onSubmit={enviar}>
      <h1>Revisa tu correo</h1>
      <p className="nota">
        Enviamos un código de 6 dígitos a <strong>{correo}</strong>. Vence en 10 minutos.
      </p>
      <label className="campo">
        Código{' '}
        <input
          className="campo__codigo"
          inputMode="numeric"
          autoComplete="one-time-code"
          pattern="[0-9]{6}"
          maxLength={6}
          required
          ref={campo}
          value={codigo}
          onChange={(e) => setCodigo(e.target.value.replace(/\D/g, ''))}
        />
      </label>
      <Aviso>{error}</Aviso>
      <button type="submit" className="btn" disabled={ocupado}>
        {ocupado ? 'Comprobando…' : 'Entrar'}
      </button>
      <button type="button" className="enlace" onClick={onVolver}>
        Volver y pedir otro código
      </button>
    </form>
  )
}
