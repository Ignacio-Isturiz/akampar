"""Auditoría del panel en términos que se entienden: con el nombre de lo afectado y filtrable por tema."""

from sqlalchemy import func, literal, select
from sqlalchemy.orm import Session

from app.catalogo.modelos import Atributo, Categoria
from app.identidad.modelos import Auditoria, Usuario
from app.publicaciones import esquemas
from app.publicaciones.modelos import Publicacion, Reporte
from app.resenas.modelos import Resena

_CUENTAS = (
    "crear_soporte",
    "nombrar_admin",
    "quitar_admin",
    "nombrar_admin_consola",
    "quitar_admin_consola",
    "suspender_usuario",
    "reactivar_usuario",
    "eliminar_usuario",
    "quitar_foto_perfil",
)
_PUBLICACIONES = (
    "aprobar_publicacion",
    "rechazar_publicacion",
    "ocultar_publicacion",
    "mostrar_publicacion",
    "editar_publicacion",
    "eliminar_publicacion",
)
_REPORTES = ("reporte_descartado", "reporte_oculta", "reporte_suspendido", "ver_conversacion")
_RESENAS = ("ocultar_resena",)
_CATEGORIAS = ("crear_categoria", "editar_categoria", "eliminar_categoria")
_ATRIBUTOS = ("crear_atributo", "editar_atributo", "eliminar_atributo")

TEMAS: dict[str, tuple[str, ...]] = {
    "cuentas": _CUENTAS,
    "publicaciones": _PUBLICACIONES,
    "reportes": _REPORTES + _RESENAS,
    "categorias": _CATEGORIAS + _ATRIBUTOS,
    "accesos": ("ingreso",),
}

# De qué tabla sale el nombre de lo afectado, según la acción.
_FUENTES = (
    (_CUENTAS, select(Usuario.id, Usuario.nombre), Usuario.id),
    (_PUBLICACIONES, select(Publicacion.id, Publicacion.titulo), Publicacion.id),
    (
        _REPORTES,
        # Un reporte se nombra por la publicación o, si es contra una persona, por su nombre.
        select(Reporte.id, func.coalesce(Publicacion.titulo, Usuario.nombre, literal("Reseña")))
        .join(Publicacion, Publicacion.id == Reporte.publicacion_id, isouter=True)
        .join(Usuario, Usuario.id == Reporte.reportado_id, isouter=True),
        Reporte.id,
    ),
    (_RESENAS, select(Resena.id, literal("Reseña")), Resena.id),
    (_CATEGORIAS, select(Categoria.id, Categoria.nombre), Categoria.id),
    (_ATRIBUTOS, select(Atributo.id, Atributo.nombre), Atributo.id),
)


def _nombres(db: Session, filas: list[Auditoria]) -> dict[str, str]:
    """Nombre de cada objeto de la página; si ya se borró, el que quedó anotado al borrarlo."""
    nombres: dict[str, str] = {}
    for acciones, consulta, columna in _FUENTES:
        ids = {a.objeto_id for a in filas if a.accion in acciones}
        if ids:
            nombres.update(db.execute(consulta.where(columna.in_(ids))).all())
    borrados = {a.objeto_id for a in filas} - nombres.keys()
    if borrados:
        anotados = select(Auditoria.objeto_id, Auditoria.detalle).where(
            Auditoria.objeto_id.in_(borrados), Auditoria.detalle.is_not(None)
        )
        nombres.update(db.execute(anotados).all())
    return nombres


def listar(db: Session, filtro: esquemas.FiltroAuditoria) -> esquemas.PaginaActividad:
    condiciones = [] if filtro.tema == "todo" else [Auditoria.accion.in_(TEMAS[filtro.tema])]
    total = db.scalar(select(func.count()).select_from(Auditoria).where(*condiciones))
    filas = db.execute(
        select(Auditoria, Usuario.nombre)
        .join(Usuario, Usuario.id == Auditoria.admin_id, isouter=True)
        .where(*condiciones)
        .order_by(Auditoria.creada_en.desc(), Auditoria.id.desc())
        .offset((filtro.pagina - 1) * filtro.por_pagina)
        .limit(filtro.por_pagina)
    ).all()
    nombres = _nombres(db, [a for a, _ in filas])
    items = [
        esquemas.ItemActividad(
            id=a.id,
            accion=a.accion,
            objeto_id=a.objeto_id,
            titulo=nombres.get(a.objeto_id, ""),
            creada_en=a.creada_en,
            usuario=autor,
        )
        for a, autor in filas
    ]
    return esquemas.PaginaActividad(items=items, total=total, pagina=filtro.pagina, por_pagina=filtro.por_pagina)
