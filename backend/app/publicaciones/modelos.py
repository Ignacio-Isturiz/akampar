"""Tablas de publicaciones, sus fotos, los reportes y el registro de actividad."""

from datetime import datetime

from sqlalchemy import (
    JSON,
    BigInteger,
    CheckConstraint,
    ForeignKey,
    Index,
    String,
    Text,
    UniqueConstraint,
    delete,
    event,
    false,
    insert,
)
from sqlalchemy import inspect as inspeccionar
from sqlalchemy.orm import Mapped, mapped_column

from app.core.database import Base, FechaUTC
from app.core.security import ahora
from app.core.texto import a_slug, plano
from app.identidad.modelos import USUARIOS_ID, nuevo_id
from app.resenas.modelos import Resena

# Situación de una publicación. Nace en «revision»; el panel la aprueba o la rechaza (definitivo).
# «oculta» también la pone el panel. El dueño no puede revertir ni «rechazada» ni «oculta».
PUBLICACIONES_ID = "publicaciones.id"
SITUACIONES = ("revision", "activa", "pausada", "vendida", "oculta", "rechazada")


class Publicacion(Base):
    __tablename__ = "publicaciones"
    __table_args__ = (Index("ix_publicaciones_situacion_creada", "situacion", "creada_en"),)

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=nuevo_id)
    vendedor_id: Mapped[str] = mapped_column(ForeignKey(USUARIOS_ID, ondelete="CASCADE"), index=True)
    # Mientras existan publicaciones no se puede borrar su categoría (el panel lo impide).
    categoria_id: Mapped[str] = mapped_column(ForeignKey("categorias.id", ondelete="RESTRICT"), index=True)
    subcategoria_id: Mapped[str | None] = mapped_column(ForeignKey("categorias.id", ondelete="RESTRICT"), index=True)
    titulo: Mapped[str] = mapped_column(String(70))
    descripcion: Mapped[str] = mapped_column(String(600))
    estado: Mapped[str] = mapped_column(String(20))  # condición del artículo: «Buen estado», etc.
    precio: Mapped[int] = mapped_column(BigInteger)
    acepta_ofertas: Mapped[bool] = mapped_column(default=True, server_default=false())
    precio_minimo: Mapped[int] = mapped_column(BigInteger, default=0)
    ciudad: Mapped[str] = mapped_column(String(80), index=True)
    atributos: Mapped[dict[str, str]] = mapped_column(JSON, default=dict)
    color: Mapped[str | None] = mapped_column(String(20), index=True)
    # Texto sin tildes ni mayúsculas para buscar; lo calculan los eventos de abajo, nunca a mano.
    # `busqueda` lleva todo; `titulo_normal` solo título y ficha, que pesan más en la relevancia.
    busqueda: Mapped[str] = mapped_column(Text, default="")
    titulo_normal: Mapped[str] = mapped_column(String(600), default="")
    situacion: Mapped[str] = mapped_column(String(10), default="revision")
    # Lo escribe el panel al ocultarla o rechazarla; el vendedor lo ve en la app y le llega por correo.
    motivo_ocultacion: Mapped[str | None] = mapped_column(String(300))
    enviada_revision_en: Mapped[datetime | None] = mapped_column(FechaUTC)
    aprobada_en: Mapped[datetime | None] = mapped_column(FechaUTC)  # vacío: todavía no se ha aprobado nunca
    # Estaba en pausa cuando la editaron: al aprobar los cambios sigue en pausa.
    pausar_al_aprobar: Mapped[bool] = mapped_column(default=False, server_default=false())
    creada_en: Mapped[datetime] = mapped_column(FechaUTC, default=ahora)
    actualizada_en: Mapped[datetime] = mapped_column(FechaUTC, default=ahora, onupdate=ahora)


class ValorPublicacion(Base):
    """Un dato de la ficha (marca, talla…) en forma filtrable. Se rehace solo al cambiar la ficha."""

    __tablename__ = "valores_publicacion"
    __table_args__ = (Index("ix_valores_publicacion_clave_normal", "clave", "normal"),)

    publicacion_id: Mapped[str] = mapped_column(ForeignKey(PUBLICACIONES_ID, ondelete="CASCADE"), primary_key=True)
    # La clave del atributo en el catálogo: la misma en todas las categorías que lo usan («marca»).
    clave: Mapped[str] = mapped_column(String(64), primary_key=True)
    valor: Mapped[str] = mapped_column(String(80))  # tal como se muestra: «Trek»
    normal: Mapped[str] = mapped_column(String(80))  # para comparar: «trek»


def _textos_de_busqueda(p: Publicacion) -> None:
    ficha = " ".join((p.atributos or {}).values())
    p.titulo_normal = plano(f"{p.titulo} {ficha}")[:600]
    p.busqueda = plano(f"{p.titulo} {ficha} {p.color or ''} {p.descripcion}")


def filas_de_valores(publicacion_id: str, atributos: dict[str, str]) -> list[dict]:
    return [
        {"publicacion_id": publicacion_id, "clave": a_slug(n)[:64], "valor": v[:80], "normal": plano(v)[:80]}
        for n, v in atributos.items()
        if plano(v)
    ]


def _rehacer_valores(conexion, p: Publicacion) -> None:
    conexion.execute(delete(ValorPublicacion).where(ValorPublicacion.publicacion_id == p.id))
    if filas := filas_de_valores(p.id, p.atributos or {}):
        conexion.execute(insert(ValorPublicacion), filas)


@event.listens_for(Publicacion, "before_insert")
@event.listens_for(Publicacion, "before_update")
def _al_guardar(_mapper, _conexion, p: Publicacion) -> None:
    _textos_de_busqueda(p)


@event.listens_for(Publicacion, "after_insert")
def _al_crear(_mapper, conexion, p: Publicacion) -> None:
    _rehacer_valores(conexion, p)


@event.listens_for(Publicacion, "after_update")
def _al_editar(_mapper, conexion, p: Publicacion) -> None:
    if inspeccionar(p).attrs.atributos.history.has_changes():
        _rehacer_valores(conexion, p)


class Foto(Base):
    __tablename__ = "fotos_publicacion"
    __table_args__ = (UniqueConstraint("publicacion_id", "orden"),)

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=nuevo_id)
    publicacion_id: Mapped[str] = mapped_column(ForeignKey(PUBLICACIONES_ID, ondelete="CASCADE"), index=True)
    orden: Mapped[int]  # 1 = principal; 0 = producto recortado para la tarjeta (fuera de la galería)
    clave: Mapped[str] = mapped_column(String(200), unique=True)


class Reporte(Base):
    """Un usuario avisa que una publicación, una persona o una reseña incumple las normas.

    Se reporta una cosa a la vez: `publicacion_id`, `reportado_id` o `resena_id`. Uno por persona y objeto.
    """

    __tablename__ = "reportes"
    __table_args__ = (
        UniqueConstraint("publicacion_id", "usuario_id"),
        UniqueConstraint("reportado_id", "usuario_id"),
        UniqueConstraint("resena_id", "usuario_id"),
        CheckConstraint(
            "(CASE WHEN publicacion_id IS NULL THEN 0 ELSE 1 END)"
            " + (CASE WHEN reportado_id IS NULL THEN 0 ELSE 1 END)"
            " + (CASE WHEN resena_id IS NULL THEN 0 ELSE 1 END) = 1",
            name="ck_reportes_objeto",
        ),
    )

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=nuevo_id)
    publicacion_id: Mapped[str | None] = mapped_column(ForeignKey(PUBLICACIONES_ID, ondelete="CASCADE"), index=True)
    reportado_id: Mapped[str | None] = mapped_column(ForeignKey(USUARIOS_ID, ondelete="CASCADE"), index=True)
    resena_id: Mapped[str | None] = mapped_column(ForeignKey(Resena.id, ondelete="CASCADE"), index=True)
    usuario_id: Mapped[str] = mapped_column(ForeignKey(USUARIOS_ID, ondelete="CASCADE"), index=True)
    motivo: Mapped[str] = mapped_column(String(20))
    detalle: Mapped[str | None] = mapped_column(String(300))
    # El chat desde el que se reportó a la persona: el equipo puede leerlo para decidir.
    conversacion_id: Mapped[str | None] = mapped_column(ForeignKey("conversaciones.id", ondelete="SET NULL"))
    creado_en: Mapped[datetime] = mapped_column(FechaUTC, default=ahora)
    # Lo llena el panel al revisarlo: «descartado», «oculta» o «suspendido».
    resuelto_en: Mapped[datetime | None] = mapped_column(FechaUTC)
    resolucion: Mapped[str | None] = mapped_column(String(20))
    resuelto_por: Mapped[str | None] = mapped_column(ForeignKey(USUARIOS_ID, ondelete="SET NULL"))


class Actividad(Base):
    """Qué hizo cada usuario con sus publicaciones. Sin textos de la persona: solo acción y objeto."""

    __tablename__ = "actividad"

    id: Mapped[int] = mapped_column(primary_key=True, autoincrement=True)
    usuario_id: Mapped[str | None] = mapped_column(ForeignKey(USUARIOS_ID, ondelete="CASCADE"), index=True)
    accion: Mapped[str] = mapped_column(String(30))
    publicacion_id: Mapped[str] = mapped_column(String(36), index=True)
    titulo: Mapped[str] = mapped_column(String(70))
    creada_en: Mapped[datetime] = mapped_column(FechaUTC, default=ahora, index=True)
