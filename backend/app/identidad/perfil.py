"""Perfil de la persona: sus datos visibles y su foto.

La foto sigue el mismo camino que las de las publicaciones: el cliente la sube directo al almacenamiento con
una URL firmada y aquí solo se comprueba que exista, que sea suya y que cumpla los límites. La foto anterior
se borra del almacenamiento después de confirmar el cambio.
"""

import re
from uuid import uuid4

from fastapi import BackgroundTasks
from sqlalchemy.orm import Session

from app.core import almacenamiento
from app.core.errors import ErrorApi
from app.identidad import auditoria, esquemas, limites
from app.identidad.modelos import Usuario
from app.notificaciones.servicio import notificar

CLAVE_FOTO = re.compile(r"^perfiles/(?P<usuario>[0-9a-f-]{36})/[0-9a-f]{32}\.(?:jpg|png|webp)$")


def url_foto(usuario: Usuario) -> str | None:
    return almacenamiento.url_publica(usuario.foto) if usuario.foto else None


def editar(db: Session, usuario: Usuario, datos: esquemas.EdicionPerfil) -> None:
    usuario.nombre = datos.nombre
    usuario.ciudad = datos.ciudad
    usuario.telefono = datos.telefono
    db.commit()


def guardar_celular(db: Session, usuario: Usuario, telefono: str) -> None:
    usuario.telefono = telefono
    db.commit()


def firmar_foto(db: Session, usuario: Usuario, datos: esquemas.FirmaFoto) -> esquemas.FotoFirmada:
    limites.consumir(db, (limites.FIRMA_FOTO, usuario.id))
    clave = f"perfiles/{usuario.id}/{uuid4().hex}.{almacenamiento.TIPOS[datos.tipo]}"
    return esquemas.FotoFirmada(clave=clave, **almacenamiento.firmar_subida(clave, datos.tipo, datos.tamano))


def _reemplazar(db: Session, usuario: Usuario, nueva: str | None) -> None:
    anterior = usuario.foto
    usuario.foto = nueva
    db.commit()
    if anterior and anterior != nueva:
        almacenamiento.borrar([anterior])


def cambiar_foto(db: Session, usuario: Usuario, clave: str) -> None:
    coincidencia = CLAVE_FOTO.match(clave)
    if not coincidencia or coincidencia["usuario"] != usuario.id:
        raise ErrorApi(422, "Esa foto no es válida.", "foto_invalida")
    if not almacenamiento.existe(clave):
        raise ErrorApi(422, "La foto no se subió bien. Vuelve a intentarlo.", "foto_no_subida")
    _reemplazar(db, usuario, clave)


def quitar_foto(db: Session, usuario: Usuario) -> None:
    _reemplazar(db, usuario, None)


def quitar_foto_por_moderacion(db: Session, admin: Usuario, usuario: Usuario, tareas: BackgroundTasks) -> None:
    """El equipo retira una foto de perfil inapropiada; queda en la auditoría."""
    if not usuario.foto:
        raise ErrorApi(404, "Esta persona no tiene foto de perfil.", "sin_foto")
    auditoria.anotar(db, admin.id, "quitar_foto_perfil", usuario.id)
    texto = "La retiramos porque no cumple las normas. Puedes subir otra."
    notificar(db, tareas, usuario.id, "moderacion", "Quitamos tu foto de perfil", texto, "/perfil/editar")
    _reemplazar(db, usuario, None)
