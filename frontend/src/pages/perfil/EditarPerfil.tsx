import { Animado } from '../../components/Animado'
import { useRef, useState, type ChangeEvent } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router'
import { AvisoError, Campo, CampoCiudad } from '../../components/auth/Campos'
import { Avatar } from '../../components/Avatar'
import { IconArrowLeft, IconCamera, IconPlus, IconTrash } from '../../components/Icons'
import { nombreCiudad } from '../../data/ciudades'
import { useAvisoCamara } from '../../hooks/useAvisoCamara'
import { useDocumentTitle } from '../../hooks/useDocumentTitle'
import { useFormulario, type Errores } from '../../hooks/useFormulario'
import { useTactil } from '../../hooks/useTactil'
import { cambiarFotoPerfil, editarPerfil, mensajeDeFoto, quitarFotoPerfil } from '../../lib/perfil'
import { useSesion } from '../../lib/sesion'
import type { Usuario } from '../../lib/auth'
import { destinoSeguro, formatearTelefono, soloDigitosTelefono, validarNombre, validarTelefono } from '../../lib/validacion'
import { IrAIngresar } from '../cuenta/MiCuenta'

type Valores = { nombre: string; ciudad: string; ciudadTexto: string; telefono: string }

const validar = (v: Valores): Errores<Valores> => ({
  nombre: validarNombre(v.nombre),
  ciudad: v.ciudad || !v.ciudadTexto.trim() ? undefined : 'Elige una ciudad de la lista (o usa la tuya).',
  telefono: validarTelefono(v.telefono),
})

/** Editar perfil: foto (se guarda al elegirla), nombre, ciudad y celular. El correo no cambia. */
export function EditarPerfil() {
  useDocumentTitle('Editar perfil · Akampar')
  const { usuario } = useSesion()
  if (!usuario) return <IrAIngresar />
  return (
    <section className="contenedor cuenta" aria-labelledby="editar-perfil-titulo">
      <Link to="/perfil" className="cuenta__volver">
        <IconArrowLeft /> Mi perfil
      </Link>
      <FotoPerfil usuario={usuario} />
      <DatosPerfil usuario={usuario} />
    </section>
  )
}

const TEXTO_FOTO = { subiendo: 'Subiendo tu foto…', quitando: 'Quitando tu foto…' }

function FotoPerfil({ usuario }: Readonly<{ usuario: Usuario }>) {
  const { abrir } = useSesion()
  const tactil = useTactil()
  const galeria = useRef<HTMLInputElement>(null)
  const camara = useRef<HTMLInputElement>(null)
  const sinCamara = useAvisoCamara(camara)
  const [ocupado, setOcupado] = useState<'subiendo' | 'quitando' | null>(null)
  const [aviso, setAviso] = useState('')
  const [error, setError] = useState('')

  const ejecutar = async (estado: 'subiendo' | 'quitando', accion: () => Promise<Usuario>, listo: string) => {
    setOcupado(estado)
    setError('')
    setAviso('')
    try {
      abrir(await accion())
      setAviso(listo)
    } catch (error_) {
      setError(mensajeDeFoto(error_))
    } finally {
      setOcupado(null)
    }
  }

  const elegir = (e: ChangeEvent<HTMLInputElement>) => {
    const archivo = e.target.files?.[0]
    e.target.value = '' // permite volver a elegir la misma foto
    if (archivo) void ejecutar('subiendo', () => cambiarFotoPerfil(archivo), 'Foto de perfil actualizada.')
  }

  return (
    <div className="cuenta__tarjeta editar-perfil__foto">
      <span className="editar-perfil__avatar" aria-busy={ocupado !== null}>
        <Avatar nombre={usuario.nombre} foto={usuario.foto} />
        {ocupado && <span className="girando editar-perfil__girando" aria-hidden />}
      </span>
      <div className="editar-perfil__texto">
        <h1 id="editar-perfil-titulo">Editar perfil</h1>
        <p>Tu foto y tu nombre se ven junto a tus publicaciones. Usa una foto tuya, sin datos de contacto.</p>
        <div className="editar-perfil__botones">
          {tactil && (
            <button type="button" className="btn btn--contorno" disabled={ocupado !== null} onClick={() => camara.current?.click()}>
              <IconCamera /> Tomar foto
            </button>
          )}
          <button type="button" className="btn btn--contorno" disabled={ocupado !== null} onClick={() => galeria.current?.click()}>
            <IconPlus /> {usuario.foto ? 'Cambiar foto' : 'Elegir foto'}
          </button>
          {usuario.foto && (
            <button
              type="button"
              className="btn btn--contorno editar-perfil__quitar"
              disabled={ocupado !== null}
              onClick={() => void ejecutar('quitando', quitarFotoPerfil, 'Quitamos tu foto de perfil.')}
            >
              <IconTrash /> Quitar
            </button>
          )}
        </div>
        {/* Selectores del sistema, sin permisos amplios: la cámara va aparte con `capture` (cámara frontal). */}
        <input ref={galeria} type="file" accept="image/*" hidden onChange={elegir} data-testid="entrada-galeria" />
        <input ref={camara} type="file" accept="image/*" capture="user" hidden onChange={elegir} data-testid="entrada-camara" />
        <p className="editar-perfil__estado">
          <output>
            <Animado>{(ocupado && TEXTO_FOTO[ocupado]) || aviso || sinCamara}</Animado>
          </output>
        </p>
        <AvisoError mensaje={error || null} />
      </div>
    </div>
  )
}

function DatosPerfil({ usuario }: Readonly<{ usuario: Usuario }>) {
  const { abrir } = useSesion()
  const navigate = useNavigate()
  const volver = useSearchParams()[0].get('volver')
  const f = useFormulario<Valores>(
    {
      nombre: usuario.nombre,
      ciudad: usuario.ciudad ?? '',
      ciudadTexto: nombreCiudad(usuario.ciudad) ?? '',
      telefono: formatearTelefono(usuario.telefono ?? ''),
    },
    validar,
  )

  const guardar = f.enviar(async (v) => {
    abrir(await editarPerfil({ nombre: v.nombre, ciudad: v.ciudad || null, telefono: soloDigitosTelefono(v.telefono) }))
    void navigate(volver ? destinoSeguro(volver) : '/perfil', { replace: true })
  })

  return (
    <form className="cuenta__tarjeta cuenta__formulario formulario" onSubmit={guardar} noValidate aria-label="Tus datos">
      <h2 className="cuenta__seccion">Tus datos</h2>
      {!usuario.telefono && <p><output>Para comprar, vender y chatear, agrega tu número de celular.</output></p>}
      <Campo
        id="nombre"
        etiqueta="Nombre"
        autoComplete="name"
        autoCapitalize="words"
        enterKeyHint="next"
        maxLength={60}
        value={f.valores.nombre}
        onChange={(e) => f.cambiar('nombre', e.target.value)}
        onBlur={() => f.tocar('nombre')}
        error={f.error('nombre')}
        ok={f.ok('nombre')}
        ayuda="Es el nombre que ven los compradores."
      />
      <CampoCiudad
        id="ciudad"
        etiqueta="Ciudad (opcional)"
        texto={f.valores.ciudadTexto}
        valor={f.valores.ciudad}
        onCambio={(texto, valor) => {
          f.cambiar('ciudadTexto', texto)
          f.cambiar('ciudad', valor)
        }}
        onSalir={() => f.tocar('ciudad')}
        error={f.error('ciudad')}
        ayuda="Tus próximas publicaciones aparecerán en esta ciudad."
      />
      <Campo
        id="telefono"
        etiqueta="Celular"
        type="tel"
        inputMode="numeric"
        autoComplete="tel-national"
        enterKeyHint="done"
        placeholder="300 123 4567"
        prefijo="+57"
        value={f.valores.telefono}
        onChange={(e) => f.cambiar('telefono', formatearTelefono(e.target.value))}
        onBlur={() => f.tocar('telefono')}
        error={f.error('telefono')}
        ok={f.ok('telefono')}
        ayuda="No se muestra en tu perfil."
      />
      <Campo id="correo" etiqueta="Correo" type="email" value={usuario.correo} readOnly disabled ayuda="Es con lo que ingresas; no se puede cambiar." />
      <AvisoError mensaje={f.errorGeneral} />
      <button type="submit" className="btn auth__enviar" disabled={f.enviando} aria-busy={f.enviando}>
        {f.enviando && <span className="girando girando--claro" aria-hidden />}
        <Animado>{f.enviando ? 'Guardando…' : 'Guardar cambios'}</Animado>
      </button>
    </form>
  )
}
