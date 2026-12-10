"""Tablas de ubicación: dónde está cada artículo y los encuentros propuestos en el chat.

El punto exacto vive aparte de `publicaciones` para que ninguna respuesta pública lo incluya por descuido.
"""

from datetime import datetime

from sqlalchemy import ForeignKey, Index, String, event, update
from sqlalchemy import inspect as inspeccionar
from sqlalchemy.orm import Mapped, mapped_column

from app.core.database import Base, FechaUTC
from app.core.security import ahora
from app.identidad.modelos import nuevo_id
from app.publicaciones.modelos import Publicacion


class UbicacionPublicacion(Base):
    __tablename__ = "ubicaciones_publicacion"
    __table_args__ = (Index("ix_ubicaciones_publicacion_zona", "zona_lat", "zona_lon"),)

    publicacion_id: Mapped[str] = mapped_column(ForeignKey("publicaciones.id", ondelete="CASCADE"), primary_key=True)
    # Exactas: solo las ve quien publicó.
    lat: Mapped[float]
    lon: Mapped[float]
    # Públicas: el centro del cuadro de la cuadrícula y el radio del círculo que se dibuja.
    zona_lat: Mapped[float]
    zona_lon: Mapped[float]
    radio_m: Mapped[int]
    barrio: Mapped[str | None] = mapped_column(String(80))
    municipio: Mapped[str] = mapped_column(String(80))
    departamento: Mapped[str | None] = mapped_column(String(80))
    # Publicaciones anteriores: se puso el centro de su ciudad y no se muestra distancia.
    aproximada: Mapped[bool] = mapped_column(default=False)
    actualizada_en: Mapped[datetime] = mapped_column(FechaUTC, default=ahora, onupdate=ahora)


class Encuentro(Base):
    """Un lugar y una hora propuestos para entregar en persona."""

    __tablename__ = "encuentros"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=nuevo_id)
    conversacion_id: Mapped[str] = mapped_column(ForeignKey("conversaciones.id", ondelete="CASCADE"), index=True)
    # El acuerdo al que pertenece; vacío en publicaciones que no aceptan ofertas.
    oferta_id: Mapped[str | None] = mapped_column(ForeignKey("ofertas.id", ondelete="SET NULL"))
    autor_id: Mapped[str] = mapped_column(ForeignKey("usuarios.id", ondelete="CASCADE"), index=True)
    nombre: Mapped[str] = mapped_column(String(120))
    lat: Mapped[float]
    lon: Mapped[float]
    cuando: Mapped[datetime] = mapped_column(FechaUTC)
    estado: Mapped[str] = mapped_column(String(12), default="propuesto")  # propuesto, aceptado, reemplazado
    creado_en: Mapped[datetime] = mapped_column(FechaUTC, default=ahora)


@event.listens_for(Publicacion, "after_update")
def _al_vender(_mapper, conexion, p: Publicacion) -> None:
    """Vendido, el punto exacto ya no se necesita: queda solo la zona pública."""
    if p.situacion == "vendida" and inspeccionar(p).attrs.situacion.history.has_changes():
        tabla = UbicacionPublicacion
        conexion.execute(
            update(tabla).where(tabla.publicacion_id == p.id).values(lat=tabla.zona_lat, lon=tabla.zona_lon)
        )
