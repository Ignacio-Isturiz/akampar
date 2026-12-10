"""Guardar la ubicación de un artículo, leerla en su forma pública y filtrar por cercanía."""

from math import cos, radians

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.errors import ErrorApi
from app.publicaciones.modelos import Publicacion
from app.ubicacion import esquemas, zona
from app.ubicacion.modelos import UbicacionPublicacion as Ubicacion


def exigir_en_colombia(lat: float, lon: float) -> None:
    if not zona.en_colombia(lat, lon):
        raise ErrorApi(422, "El punto debe estar en Colombia.", "fuera_de_colombia")


def guardar(db: Session, publicacion_id: str, datos: esquemas.UbicacionExacta) -> None:
    """Crea o cambia la ubicación de un artículo. Quien llama confirma."""
    exigir_en_colombia(datos.lat, datos.lon)
    urbano = datos.barrio is not None
    zona_lat, zona_lon = zona.publica(datos.lat, datos.lon, urbano)
    fila = db.get(Ubicacion, publicacion_id) or Ubicacion(publicacion_id=publicacion_id)
    fila.lat, fila.lon = datos.lat, datos.lon
    fila.zona_lat, fila.zona_lon, fila.radio_m = zona_lat, zona_lon, zona.radio_visible_m(urbano)
    fila.barrio, fila.municipio, fila.departamento = datos.barrio, datos.municipio, datos.departamento
    fila.aproximada = False
    db.add(fila)


def de(db: Session, publicacion_ids: list[str]) -> dict[str, Ubicacion]:
    consulta = select(Ubicacion).where(Ubicacion.publicacion_id.in_(publicacion_ids))
    return {fila.publicacion_id: fila for fila in db.scalars(consulta)}


def exacta(fila: Ubicacion | None) -> esquemas.UbicacionExacta | None:
    """Para su dueño. Las puestas por el sistema no cuentan: hay que marcar el punto."""
    if not fila or fila.aproximada:
        return None
    return esquemas.UbicacionExacta(
        lat=fila.lat, lon=fila.lon, barrio=fila.barrio, municipio=fila.municipio, departamento=fila.departamento
    )


def barrio(fila: Ubicacion | None) -> str | None:
    return fila.barrio if fila else None


def zona_publica(fila: Ubicacion | None) -> esquemas.Zona | None:
    if not fila or fila.aproximada:
        return None
    return esquemas.Zona(lat=fila.zona_lat, lon=fila.zona_lon, radio_m=fila.radio_m)


def ultima_de(db: Session, vendedor_id: str) -> esquemas.UbicacionExacta | None:
    """El último lugar que usó esta persona, para no volver a marcarlo."""
    consulta = (
        select(Ubicacion)
        .join(Publicacion, Publicacion.id == Ubicacion.publicacion_id)
        .where(Publicacion.vendedor_id == vendedor_id, Publicacion.situacion != "vendida", ~Ubicacion.aproximada)
        .order_by(Ubicacion.actualizada_en.desc())
        .limit(1)
    )
    return exacta(db.scalar(consulta))


# ----------------------------------- Cercanía -----------------------------------
# Aproximación plana: a esta escala (pocos kilómetros) el error es despreciable y es aritmética
# que entienden igual PostgreSQL y SQLite.


def _distancia_cuadrada(lat: float, lon: float):
    km_lon = zona.KM_POR_GRADO_LON * cos(radians(lat))
    norte = (Ubicacion.zona_lat - lat) * zona.KM_POR_GRADO_LAT
    este = (Ubicacion.zona_lon - lon) * km_lon
    return norte * norte + este * este


def a_menos_de(lat: float, lon: float, km: float):
    """Condición: la publicación está dentro del radio."""
    cerca = select(Ubicacion.publicacion_id).where(_distancia_cuadrada(lat, lon) <= km * km)
    return Publicacion.id.in_(cerca)


def orden_por_cercania(lat: float, lon: float):
    return (
        select(_distancia_cuadrada(lat, lon))
        .where(Ubicacion.publicacion_id == Publicacion.id)
        .correlate(Publicacion)
        .scalar_subquery()
    )
