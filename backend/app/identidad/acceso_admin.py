"""Ingreso al panel: contraseña y, siempre, un código enviado al correo."""

from fastapi import BackgroundTasks
from sqlalchemy import delete
from sqlalchemy.orm import Session

from app.core import security as seg
from app.core.errors import ErrorApi
from app.identidad import auditoria, correo, cuentas, esquemas_admin, limites, sesiones
from app.identidad.modelos import DesafioAdmin, Usuario, nuevo_id


def es_admin_activo(usuario: Usuario | None) -> bool:
    return bool(usuario) and usuario.es_admin and not usuario.suspendido_en


def iniciar(db: Session, datos: esquemas_admin.LoginAdmin, ip: str, tareas: BackgroundTasks) -> str:
    por_cuenta_ip = (limites.LOGIN_CUENTA_IP, f"admin|{datos.correo}|{ip}")
    por_cuenta = (limites.LOGIN_CUENTA, f"admin|{datos.correo}")
    limites.consumir(db, por_cuenta_ip, por_cuenta, (limites.LOGIN_IP, ip))
    usuario = cuentas.buscar_por_correo(db, datos.correo)
    clave_ok = seg.verificar_contrasena(usuario.hash_contrasena if usuario else None, datos.contrasena)
    # Mismo mensaje para clave errada y para cuentas sin permiso: no revela quién administra.
    if not clave_ok or not es_admin_activo(usuario):
        raise ErrorApi(401, "Correo o contraseña incorrectos.", "credenciales_invalidas")
    limites.olvidar(db, por_cuenta_ip, por_cuenta)
    limites.consumir(db, (limites.ENVIO_SEGUIDO, f"admin|{usuario.correo}"))
    correo.reservar(db)
    codigo, desafio_id = seg.nuevo_codigo(), nuevo_id()
    db.execute(delete(DesafioAdmin).where(DesafioAdmin.usuario_id == usuario.id))
    db.add(
        DesafioAdmin(
            id=desafio_id,
            usuario_id=usuario.id,
            hash_codigo=seg.hash_codigo(codigo, desafio_id),
            vence_en=seg.ahora() + cuentas.DURACION_CODIGO,
        )
    )
    db.commit()
    correo.programar(tareas, usuario.correo, correo.mensaje_codigo(codigo, "entrar al panel de administración"))
    return desafio_id


def _vigente(desafio: DesafioAdmin | None) -> bool:
    if not desafio:
        return False
    return desafio.intentos < cuentas.MAX_INTENTOS_CODIGO and desafio.vence_en > seg.ahora()


def _codigo_invalido() -> ErrorApi:
    return ErrorApi(400, "El código no es correcto o ya venció. Vuelve a ingresar.", "codigo_invalido")


def verificar(db: Session, datos: esquemas_admin.CodigoAdmin, ip: str) -> sesiones.Credenciales:
    limites.consumir(db, (limites.PETICION_IP, ip))
    desafio = db.get(DesafioAdmin, datos.desafio_id, with_for_update=True)
    if not _vigente(desafio):
        raise _codigo_invalido()
    if not seg.codigo_coincide(desafio.hash_codigo, datos.codigo, desafio.id):
        desafio.intentos += 1
        db.commit()
        raise _codigo_invalido()
    usuario = db.get(Usuario, desafio.usuario_id)
    if not es_admin_activo(usuario):
        raise _codigo_invalido()
    db.delete(desafio)
    auditoria.anotar(db, usuario.id, "ingreso", usuario.id)
    return sesiones.abrir(db, usuario, "admin")
