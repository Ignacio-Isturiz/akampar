"""Revisión previa: nada se publica sin que un administrador lo apruebe.

Una publicación nueva, o una aprobada a la que le cambian el contenido, queda «en revisión» y nadie
la ve. El rechazo es definitivo. El vendedor se entera por correo, notificación y push.
"""

from datetime import datetime

from fastapi import BackgroundTasks
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.catalogo.modelos import Categoria
from app.core import almacenamiento
from app.core.errors import ErrorApi
from app.core.security import ahora
from app.identidad import auditoria, avisos
from app.identidad.modelos import Usuario
from app.notificaciones.servicio import notificar
from app.publicaciones import esquemas, servicio
from app.publicaciones.modelos import Foto, Publicacion


def pendientes(db: Session, pagina: int, por_pagina: int) -> esquemas.PaginaRevision:
    """La cola, de la que más lleva esperando a la más reciente."""
    donde = (Publicacion.situacion == "revision", Usuario.suspendido_en.is_(None))
    consulta = (
        select(Publicacion, Usuario)
        .join(Usuario, Usuario.id == Publicacion.vendedor_id)
        .where(*donde)
        .order_by(Publicacion.enviada_revision_en, Publicacion.id)
        .offset((pagina - 1) * por_pagina)
        .limit(por_pagina)
    )
    return esquemas.PaginaRevision(
        items=[_pendiente(db, p, u) for p, u in db.execute(consulta)],
        total=db.scalar(
            select(func.count())
            .select_from(Publicacion)
            .join(Usuario, Usuario.id == Publicacion.vendedor_id)
            .where(*donde)
        ),
        pagina=pagina,
        por_pagina=por_pagina,
    )


def _nombre_categoria(db: Session, p: Publicacion) -> str:
    ids = [c for c in (p.categoria_id, p.subcategoria_id) if c]
    return " › ".join(db.get(Categoria, c).nombre for c in ids)


def _pendiente(db: Session, p: Publicacion, vendedor: Usuario) -> esquemas.PendienteRevision:
    filas = db.execute(select(Foto.orden, Foto.clave).where(Foto.publicacion_id == p.id).order_by(Foto.orden))
    urls = [(orden, almacenamiento.url_publica(clave)) for orden, clave in filas]
    return esquemas.PendienteRevision(
        id=p.id,
        titulo=p.titulo,
        descripcion=p.descripcion,
        estado=p.estado,
        precio=p.precio,
        ciudad=p.ciudad,
        categoria=_nombre_categoria(db, p),
        ficha=[*p.atributos.items(), *([("Color", p.color)] if p.color else [])],
        fotos=[url for orden, url in urls if orden],
        recorte=next((url for orden, url in urls if not orden), None),
        vendedor=servicio.vendedor_de(vendedor),
        enviada_en=p.enviada_revision_en or p.creada_en,
        es_edicion=p.aprobada_en is not None,
        version=p.actualizada_en,
    )


def vista(db: Session, publicacion_id: str) -> esquemas.PendienteRevision:
    """Todo lo de una publicación, esté como esté, para mirarla desde el panel."""
    p = db.get(Publicacion, publicacion_id)
    if not p:
        raise ErrorApi(404, "No encontramos esa publicación.", "no_existe")
    return _pendiente(db, p, db.get(Usuario, p.vendedor_id))


def _en_revision(db: Session, publicacion_id: str, version: datetime) -> Publicacion:
    p = db.get(Publicacion, publicacion_id, with_for_update=True)
    if not p:
        raise ErrorApi(404, "No encontramos esa publicación.", "no_existe")
    if p.situacion != "revision":
        raise ErrorApi(409, "Esta publicación ya no está en revisión.", "ya_revisada")
    # El vendedor pudo cambiarla mientras se miraba: se decide sobre lo que de verdad se vio.
    if p.actualizada_en != version:
        raise ErrorApi(409, "El vendedor la cambió mientras la revisabas. Vuelve a mirarla.", "cambio")
    return p


def aprobar(db: Session, admin: Usuario, publicacion_id: str, version: datetime, tareas: BackgroundTasks) -> None:
    p = _en_revision(db, publicacion_id, version)
    p.situacion = "pausada" if p.pausar_al_aprobar else "activa"
    p.pausar_al_aprobar = False
    p.aprobada_en = ahora()
    auditoria.anotar(db, admin.id, "aprobar_publicacion", p.id)
    estado = "quedó en pausa, como la tenías" if p.situacion == "pausada" else "ya está publicada"
    texto = f"Revisamos «{p.titulo}» y cumple las normas: {estado}."
    destino = f"/publicacion/{p.id}" if p.situacion == "activa" else "/perfil"
    notificar(db, tareas, p.vendedor_id, "aprobada", "Aprobamos tu publicación", texto, destino)
    avisos.publicacion_aprobada(db, tareas, db.get(Usuario, p.vendedor_id).correo, p.titulo, estado)
    db.commit()


def rechazar(
    db: Session, admin: Usuario, publicacion_id: str, version: datetime, motivo: str, tareas: BackgroundTasks
) -> None:
    p = _en_revision(db, publicacion_id, version)
    p.situacion = "rechazada"
    p.motivo_ocultacion = motivo
    auditoria.anotar(db, admin.id, "rechazar_publicacion", p.id)
    texto = f"«{p.titulo}» no se publicará. Motivo: {motivo}"
    notificar(db, tareas, p.vendedor_id, "rechazada", "Rechazamos tu publicación", texto, "/perfil")
    avisos.publicacion_rechazada(db, tareas, db.get(Usuario, p.vendedor_id).correo, p.titulo, motivo)
    db.commit()
