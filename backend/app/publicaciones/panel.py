"""Panel: moderar publicaciones y reportes, y consultar la actividad de los usuarios y las acciones del equipo."""

from typing import Annotated

from fastapi import APIRouter, Query
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.identidad import auditoria
from app.identidad.modelos import Auditoria, Usuario
from app.identidad.rutas import Db
from app.identidad.rutas_admin import Admin
from app.publicaciones import esquemas, moderacion, servicio
from app.publicaciones.modelos import Actividad, Publicacion, Reporte

router = APIRouter(prefix="/api/v1/admin", tags=["panel: publicaciones"])


def _publicacion(db: Session, publicacion_id: str) -> Publicacion:
    return moderacion.publicacion(db, publicacion_id)


@router.get("/publicaciones")
def listar(db: Db, _: Admin, filtro: Annotated[esquemas.FiltroPanel, Query()]) -> esquemas.PaginaPanel:
    reportes = select(func.count(Reporte.id)).where(Reporte.publicacion_id == Publicacion.id).scalar_subquery()
    condiciones = []
    if filtro.situacion != "todas":
        condiciones.append(Publicacion.situacion == filtro.situacion)
    if filtro.q.strip():
        condiciones.append(Publicacion.titulo.ilike(f"%{servicio.como_texto(filtro.q.strip())}%", escape="\\"))
    total = db.scalar(select(func.count()).select_from(Publicacion).where(*condiciones))
    consulta = (
        select(Publicacion, reportes, Usuario)
        .join(Usuario, Usuario.id == Publicacion.vendedor_id)
        .where(*condiciones)
        .order_by(Publicacion.creada_en.desc(), Publicacion.id)
        .offset((filtro.pagina - 1) * filtro.por_pagina)
        .limit(filtro.por_pagina)
    )
    filas = list(db.execute(consulta))
    tarjetas = servicio.tarjetas(db, [p for p, _, _ in filas])
    items = [
        esquemas.PublicacionPanel(
            **t.model_dump(),
            situacion=p.situacion,
            reportes=n,
            vendedor=esquemas.Vendedor(id=u.id, nombre=u.nombre, ciudad=u.ciudad),
        )
        for t, (p, n, u) in zip(tarjetas, filas, strict=True)
    ]
    return esquemas.PaginaPanel(items=items, total=total, pagina=filtro.pagina, por_pagina=filtro.por_pagina)


@router.get("/publicaciones/{publicacion_id}")
def detalle(publicacion_id: str, db: Db, _: Admin) -> esquemas.DetallePanel:
    return moderacion.detalle(db, publicacion_id)


@router.patch("/publicaciones/{publicacion_id}")
def editar(publicacion_id: str, datos: esquemas.EdicionPanel, db: Db, admin: Admin) -> esquemas.DetallePanel:
    moderacion.editar(db, admin, publicacion_id, datos)
    return moderacion.detalle(db, publicacion_id)


@router.delete("/publicaciones/{publicacion_id}", status_code=204)
def eliminar(publicacion_id: str, db: Db, admin: Admin) -> None:
    moderacion.eliminar(db, admin, publicacion_id)


@router.get("/reportes")
def reportes(db: Db, _: Admin, filtro: Annotated[esquemas.FiltroReportes, Query()]) -> esquemas.PaginaReportes:
    return moderacion.listar_reportes(db, filtro)


@router.post("/reportes/{reporte_id}/resolucion", status_code=204)
def resolver(reporte_id: str, datos: esquemas.Resolucion, db: Db, admin: Admin) -> None:
    moderacion.resolver(db, admin, reporte_id, datos)


@router.post("/publicaciones/{publicacion_id}/ocultar", status_code=204)
def ocultar(publicacion_id: str, db: Db, admin: Admin) -> None:
    p = _publicacion(db, publicacion_id)
    if p.situacion != "oculta":
        p.situacion = "oculta"
        auditoria.anotar(db, admin.id, "ocultar_publicacion", p.id)
        db.commit()


@router.delete("/publicaciones/{publicacion_id}/ocultar", status_code=204)
def mostrar(publicacion_id: str, db: Db, admin: Admin) -> None:
    p = _publicacion(db, publicacion_id)
    if p.situacion == "oculta":
        p.situacion = "activa"
        auditoria.anotar(db, admin.id, "mostrar_publicacion", p.id)
        db.commit()


@router.get("/actividad")
def actividad(db: Db, _: Admin, filtro: Annotated[esquemas.FiltroActividad, Query()]) -> esquemas.PaginaActividad:
    total = db.scalar(select(func.count()).select_from(Actividad))
    filas = db.execute(
        select(Actividad, Usuario.nombre)
        .join(Usuario, Usuario.id == Actividad.usuario_id, isouter=True)
        .order_by(Actividad.creada_en.desc(), Actividad.id.desc())
        .offset((filtro.pagina - 1) * filtro.por_pagina)
        .limit(filtro.por_pagina)
    )
    items = [servicio.item_de(a, nombre) for a, nombre in filas]
    return esquemas.PaginaActividad(items=items, total=total, pagina=filtro.pagina, por_pagina=filtro.por_pagina)


@router.get("/auditoria")
def acciones_del_equipo(
    db: Db, _: Admin, filtro: Annotated[esquemas.FiltroActividad, Query()]
) -> esquemas.PaginaActividad:
    """Lo que hizo el equipo en el panel (ya existía la tabla): mismo formato que la actividad de usuarios."""
    total = db.scalar(select(func.count()).select_from(Auditoria))
    filas = db.execute(
        select(Auditoria, Usuario.nombre)
        .join(Usuario, Usuario.id == Auditoria.admin_id, isouter=True)
        .order_by(Auditoria.creada_en.desc(), Auditoria.id.desc())
        .offset((filtro.pagina - 1) * filtro.por_pagina)
        .limit(filtro.por_pagina)
    )
    items = [
        esquemas.ItemActividad(
            id=a.id, accion=a.accion, objeto_id=a.objeto_id, titulo="", creada_en=a.creada_en, usuario=n
        )
        for a, n in filas
    ]
    return esquemas.PaginaActividad(items=items, total=total, pagina=filtro.pagina, por_pagina=filtro.por_pagina)
