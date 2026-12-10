"""Casos de uso: registro, inicio de sesión, recuperación y gestión de la cuenta."""

from datetime import timedelta

from fastapi import BackgroundTasks
from sqlalchemy import delete, select
from sqlalchemy.orm import Session

from app.core import almacenamiento
from app.core import security as seg
from app.core.errors import ErrorApi
from app.identidad import correo, esquemas, limites, sesiones, social
from app.identidad.modelos import Identidad, Recuperacion, RegistroPendiente, Usuario, nuevo_id
from app.notificaciones.servicio import dar_bienvenida, notificar
from app.publicaciones.modelos import Foto, Publicacion

DURACION_CODIGO = timedelta(minutes=10)
DURACION_PENDIENTE = timedelta(days=1)
MAX_INTENTOS_CODIGO = 5
MAX_PENDIENTES_REVISADOS = 3


def _codigo_invalido() -> ErrorApi:
    return ErrorApi(400, "El código no es correcto o ya venció. Revisa el correo o pide uno nuevo.", "codigo_invalido")


def buscar_por_correo(db: Session, direccion: str) -> Usuario | None:
    return db.scalar(select(Usuario).where(Usuario.correo == direccion))


def _limitar_envio(db: Session, direccion: str, ip: str) -> None:
    limites.consumir(db, (limites.PETICION_IP, ip), (limites.ENVIO_SEGUIDO, direccion))
    correo.reservar(db)


def _renovar_codigo(db: Session, pendiente: RegistroPendiente, tareas: BackgroundTasks) -> None:
    codigo = seg.nuevo_codigo()
    pendiente.hash_codigo = seg.hash_codigo(codigo, pendiente.id)
    pendiente.codigo_vence_en = seg.ahora() + DURACION_CODIGO
    pendiente.intentos = 0
    db.commit()
    correo.programar(tareas, pendiente.correo, correo.mensaje_codigo(codigo, "confirmar tu correo"))


def registrar(db: Session, datos: esquemas.Registro, ip: str, tareas: BackgroundTasks) -> str:
    """Responde igual exista o no la cuenta. Cada intento tiene su propio identificador y código."""
    _limitar_envio(db, datos.correo, ip)
    hash_nuevo = seg.hash_contrasena(datos.contrasena)
    if buscar_por_correo(db, datos.correo):
        correo.programar(tareas, datos.correo, correo.CUENTA_EXISTENTE)
        return nuevo_id()
    db.execute(delete(RegistroPendiente).where(RegistroPendiente.creado_en < seg.ahora() - DURACION_PENDIENTE))
    pendiente = RegistroPendiente(
        id=nuevo_id(),
        correo=datos.correo,
        nombre=datos.nombre,
        telefono=datos.telefono,
        ciudad=datos.ciudad or "",
        hash_contrasena=hash_nuevo,
        # La fecha la pone el servidor: es la prueba de la autorización (Ley 1581).
        acepto_terminos_en=seg.ahora(),
    )
    db.add(pendiente)
    _renovar_codigo(db, pendiente, tareas)
    return pendiente.id


def reenviar_codigo(db: Session, datos: esquemas.Reenviar, ip: str, tareas: BackgroundTasks) -> None:
    _limitar_envio(db, datos.correo, ip)
    pendiente = db.get(RegistroPendiente, datos.registro_id)
    if pendiente and pendiente.correo == datos.correo:
        _renovar_codigo(db, pendiente, tareas)


def _codigo_vigente(fila: RegistroPendiente | None) -> bool:
    return bool(fila) and fila.intentos < MAX_INTENTOS_CODIGO and fila.codigo_vence_en > seg.ahora()


def verificar_correo(db: Session, datos: esquemas.VerificarCorreo, ip: str) -> sesiones.Credenciales:
    limites.consumir(db, (limites.PETICION_IP, ip))
    pendiente = db.get(RegistroPendiente, datos.registro_id, with_for_update=True)
    if not _codigo_vigente(pendiente):
        raise _codigo_invalido()
    if not seg.codigo_coincide(pendiente.hash_codigo, datos.codigo, pendiente.id):
        pendiente.intentos += 1
        db.commit()
        raise _codigo_invalido()
    if buscar_por_correo(db, pendiente.correo):
        raise _codigo_invalido()
    usuario = Usuario(
        correo=pendiente.correo,
        nombre=pendiente.nombre,
        telefono=pendiente.telefono,
        ciudad=pendiente.ciudad or None,
        hash_contrasena=pendiente.hash_contrasena,
        acepto_terminos_en=pendiente.acepto_terminos_en,
    )
    db.add(usuario)
    db.execute(delete(RegistroPendiente).where(RegistroPendiente.correo == pendiente.correo))
    db.flush()
    dar_bienvenida(db, usuario.id)
    return sesiones.abrir(db, usuario)


def _avisar_cambio_de_clave(db: Session, tareas: BackgroundTasks, usuario_id: str) -> None:
    """Se llama antes de cerrar las demás sesiones: así el aviso llega también a esos navegadores."""
    texto = "Si no fuiste tú, usa «¿Olvidaste tu contraseña?» y escríbenos."
    notificar(db, tareas, usuario_id, "cuenta", "Cambiaste tu contraseña", texto, "/perfil/ajustes")


def _pendiente_con_clave(db: Session, direccion: str, contrasena: str) -> RegistroPendiente | None:
    consulta = select(RegistroPendiente).where(RegistroPendiente.correo == direccion)
    recientes = db.scalars(consulta.order_by(RegistroPendiente.creado_en.desc()).limit(MAX_PENDIENTES_REVISADOS))
    return next((p for p in recientes if seg.verificar_contrasena(p.hash_contrasena, contrasena)), None)


def iniciar_sesion(db: Session, datos: esquemas.Login, ip: str, tareas: BackgroundTasks) -> sesiones.Credenciales:
    por_cuenta_ip = (limites.LOGIN_CUENTA_IP, f"{datos.correo}|{ip}")
    por_cuenta = (limites.LOGIN_CUENTA, datos.correo)
    limites.consumir(db, por_cuenta_ip, por_cuenta, (limites.LOGIN_IP, ip))
    usuario = buscar_por_correo(db, datos.correo)
    if seg.verificar_contrasena(usuario.hash_contrasena if usuario else None, datos.contrasena):
        limites.olvidar(db, por_cuenta_ip, por_cuenta)
        return sesiones.abrir(db, usuario)
    # Solo quien conoce la contraseña del registro sin confirmar recibe este aviso.
    pendiente = None if usuario else _pendiente_con_clave(db, datos.correo, datos.contrasena)
    if pendiente:
        _limitar_envio(db, datos.correo, ip)
        _renovar_codigo(db, pendiente, tareas)
        raise ErrorApi(403, "Confirma tu correo para continuar.", "correo_no_verificado", registroId=pendiente.id)
    raise ErrorApi(401, "Correo o contraseña incorrectos.", "credenciales_invalidas")


def solicitar_recuperacion(db: Session, direccion: str, ip: str, tareas: BackgroundTasks) -> None:
    _limitar_envio(db, direccion, ip)
    usuario = buscar_por_correo(db, direccion)
    if not usuario:
        return
    codigo = seg.nuevo_codigo()
    db.merge(
        Recuperacion(
            usuario_id=usuario.id,
            hash_codigo=seg.hash_codigo(codigo, usuario.id),
            hash_token=None,
            intentos=0,
            vence_en=seg.ahora() + DURACION_CODIGO,
        )
    )
    db.commit()
    correo.programar(tareas, direccion, correo.mensaje_codigo(codigo, "recuperar tu contraseña"))


def _recuperacion_vigente(fila: Recuperacion | None) -> bool:
    if not fila or not fila.hash_codigo:
        return False
    return fila.intentos < MAX_INTENTOS_CODIGO and fila.vence_en > seg.ahora()


def verificar_recuperacion(db: Session, datos: esquemas.CodigoRecuperacion, ip: str) -> str:
    limites.consumir(db, (limites.PETICION_IP, ip), (limites.CODIGO_CORREO, datos.correo))
    usuario = buscar_por_correo(db, datos.correo)
    fila = db.get(Recuperacion, usuario.id, with_for_update=True) if usuario else None
    if not _recuperacion_vigente(fila):
        raise _codigo_invalido()
    if not seg.codigo_coincide(fila.hash_codigo, datos.codigo, usuario.id):
        fila.intentos += 1
        db.commit()
        raise _codigo_invalido()
    token = seg.nuevo_token()
    fila.hash_codigo, fila.hash_token = None, seg.hash_token(token)
    fila.vence_en = seg.ahora() + DURACION_CODIGO
    db.commit()
    return token


def restablecer(db: Session, datos: esquemas.NuevaContrasena, ip: str, tareas: BackgroundTasks) -> None:
    limites.consumir(db, (limites.PETICION_IP, ip))
    consulta = select(Recuperacion).where(Recuperacion.hash_token == seg.hash_token(datos.token)).with_for_update()
    fila = db.scalar(consulta)
    if not fila or fila.vence_en < seg.ahora():
        raise ErrorApi(400, "La recuperación venció. Pide un código nuevo.", "token_invalido")
    usuario = db.get(Usuario, fila.usuario_id)
    usuario.hash_contrasena = seg.hash_contrasena(datos.contrasena)
    _avisar_cambio_de_clave(db, tareas, usuario.id)
    sesiones.revocar_todas(db, usuario.id)
    db.delete(fila)
    db.commit()
    limites.olvidar(db, (limites.LOGIN_CUENTA, usuario.correo))


def _exigir_contrasena(db: Session, usuario: Usuario, contrasena: str, mensaje: str) -> None:
    regla = (limites.LOGIN_CUENTA_IP, f"cuenta|{usuario.id}")
    limites.consumir(db, regla)
    if not seg.verificar_contrasena(usuario.hash_contrasena, contrasena):
        raise ErrorApi(400, mensaje, "contrasena_incorrecta")
    limites.olvidar(db, regla)


def cambiar_contrasena(
    db: Session, usuario: Usuario, sesion_id: str, datos: esquemas.CambioContrasena, tareas: BackgroundTasks
) -> None:
    _exigir_contrasena(db, usuario, datos.actual, "La contraseña actual no es correcta.")
    usuario.hash_contrasena = seg.hash_contrasena(datos.nueva)
    _avisar_cambio_de_clave(db, tareas, usuario.id)
    sesiones.revocar_todas(db, usuario.id, excepto=sesion_id)
    db.commit()


def eliminar(db: Session, usuario: Usuario, contrasena: str | None) -> None:
    """Borrado pedido por el propio usuario: confirma con su contraseña."""
    if usuario.hash_contrasena:
        _exigir_contrasena(db, usuario, contrasena or "", "La contraseña no es correcta.")
    claves = borrar(db, usuario)
    db.commit()
    almacenamiento.borrar(claves)


def borrar(db: Session, usuario: Usuario) -> list[str]:
    """Borrado real: las tablas dependientes caen en cascada. No confirma la transacción.

    Devuelve las claves de sus fotos (publicaciones y perfil): quien confirme debe pasarlas a `almacenamiento.borrar`.
    """
    claves = list(
        db.scalars(
            select(Foto.clave)
            .join(Publicacion, Publicacion.id == Foto.publicacion_id)
            .where(Publicacion.vendedor_id == usuario.id)
        )
    )
    if usuario.foto:
        claves.append(usuario.foto)
    for identidad in db.scalars(select(Identidad).where(Identidad.usuario_id == usuario.id)):
        social.revocar(identidad)
    db.execute(delete(RegistroPendiente).where(RegistroPendiente.correo == usuario.correo))
    db.execute(delete(Usuario).where(Usuario.id == usuario.id))
    return claves
