"""Casos de uso del panel sobre las cuentas: consultar, cambiar el rol, suspender, reactivar y eliminar."""

from sqlalchemy import func, or_, select, update
from sqlalchemy.orm import Session

from app.core import almacenamiento
from app.core.errors import ErrorApi
from app.core.security import ahora
from app.identidad import auditoria, cuentas, esquemas_admin, sesiones
from app.identidad.modelos import Sesion, Usuario


def _filtros(filtro: esquemas_admin.FiltroUsuarios) -> list:
    condiciones = []
    if texto := filtro.q.strip():
        campos = (Usuario.nombre, Usuario.correo, Usuario.telefono)
        # `autoescape`: «%» y «_» se buscan como texto, no como comodines.
        condiciones.append(or_(*(campo.icontains(texto, autoescape=True) for campo in campos)))
    if filtro.estado == "activos":
        condiciones.append(Usuario.suspendido_en.is_(None))
    if filtro.estado == "suspendidos":
        condiciones.append(Usuario.suspendido_en.is_not(None))
    if filtro.rol != "todos":
        condiciones.append(Usuario.rol == filtro.rol)
    return condiciones


def listar(db: Session, filtro: esquemas_admin.FiltroUsuarios) -> tuple[list[Usuario], int]:
    condiciones = _filtros(filtro)
    total = db.scalar(select(func.count()).select_from(Usuario).where(*condiciones))
    consulta = select(Usuario).where(*condiciones).order_by(Usuario.creado_en.desc(), Usuario.id)
    pagina = consulta.offset((filtro.pagina - 1) * filtro.por_pagina).limit(filtro.por_pagina)
    return list(db.scalars(pagina)), total


def obtener(db: Session, usuario_id: str) -> Usuario:
    usuario = db.get(Usuario, usuario_id)
    if not usuario:
        raise ErrorApi(404, "No encontramos ese usuario.", "usuario_no_existe")
    return usuario


def cambiar_rol(db: Session, admin: Usuario, usuario_id: str, rol: str) -> Usuario:
    usuario = obtener(db, usuario_id)
    # Nadie se quita el rol a sí mismo: así siempre queda al menos un administrador.
    if usuario.id == admin.id:
        raise ErrorApi(409, "No puedes cambiar tu propio rol.", "rol_propio")
    if usuario.rol == rol:
        return usuario
    if rol == "admin" and usuario.suspendido_en:
        raise ErrorApi(409, "Reactiva la cuenta antes de nombrarla administradora.", "suspendido")
    usuario.rol = rol
    if rol == "usuario":
        # Cierra sus sesiones del panel; las de la app siguen abiertas.
        db.execute(
            update(Sesion)
            .where(Sesion.usuario_id == usuario.id, Sesion.ambito == "admin", Sesion.revocada_en.is_(None))
            .values(revocada_en=ahora())
        )
    auditoria.anotar(db, admin.id, "nombrar_admin" if rol == "admin" else "quitar_admin", usuario.id)
    db.commit()
    return usuario


def suspender(db: Session, admin: Usuario, usuario_id: str, motivo: str) -> Usuario:
    usuario = obtener(db, usuario_id)
    if usuario.es_admin:
        raise ErrorApi(409, "No se puede suspender a un administrador.", "es_administrador")
    usuario.suspendido_en = ahora()
    usuario.motivo_suspension = motivo
    sesiones.revocar_todas(db, usuario.id)
    auditoria.anotar(db, admin.id, "suspender_usuario", usuario.id)
    db.commit()
    return usuario


def reactivar(db: Session, admin: Usuario, usuario_id: str) -> Usuario:
    usuario = obtener(db, usuario_id)
    usuario.suspendido_en = None
    usuario.motivo_suspension = None
    auditoria.anotar(db, admin.id, "reactivar_usuario", usuario.id)
    db.commit()
    return usuario


def eliminar(db: Session, admin: Usuario, usuario_id: str) -> None:
    """Mismo borrado que pide el usuario desde la app. No se puede deshacer."""
    usuario = obtener(db, usuario_id)
    if usuario.es_admin:
        raise ErrorApi(409, "No se puede eliminar a un administrador.", "es_administrador")
    auditoria.anotar(db, admin.id, "eliminar_usuario", usuario.id)
    claves = cuentas.borrar(db, usuario)
    db.commit()
    almacenamiento.borrar(claves)
