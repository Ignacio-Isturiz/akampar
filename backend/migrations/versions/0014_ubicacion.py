"""Ubicación de las publicaciones y puntos de encuentro.

Las publicaciones anteriores solo tienen ciudad: si es una conocida se ubican en su centro, marcadas
como aproximadas (se buscan desde allí, sin mostrar distancia) hasta que quien vende marque el punto.
"""

import unicodedata

import sqlalchemy as sa
from alembic import op

revision = "0014"
down_revision = "0013"

_FECHA = sa.DateTime(timezone=True)

# Centros de las ciudades que ofrece la app (`frontend/src/data/ciudades.ts`).
CENTROS = {
    "bogota": (4.6097, -74.0817),
    "medellin": (6.2442, -75.5812),
    "cali": (3.4516, -76.5320),
    "barranquilla": (10.9685, -74.7813),
    "cartagena": (10.3910, -75.4794),
    "bucaramanga": (7.1193, -73.1227),
    "cucuta": (7.8939, -72.5078),
    "pereira": (4.8133, -75.6961),
    "manizales": (5.0689, -75.5174),
    "armenia": (4.5339, -75.6811),
    "ibague": (4.4389, -75.2322),
    "santa marta": (11.2408, -74.1990),
    "villavicencio": (4.1420, -73.6266),
    "pasto": (1.2136, -77.2811),
    "neiva": (2.9273, -75.2819),
    "tunja": (5.5353, -73.3678),
    "popayan": (2.4448, -76.6147),
    "monteria": (8.7479, -75.8814),
    "valledupar": (10.4631, -73.2532),
    "sincelejo": (9.3047, -75.3978),
    "riohacha": (11.5444, -72.9072),
    "florencia": (1.6144, -75.6062),
    "yopal": (5.3378, -72.3959),
    "quibdo": (5.6947, -76.6611),
    "san andres": (12.5847, -81.7006),
    "leticia": (-4.2153, -69.9406),
    "mocoa": (1.1521, -76.6466),
    "arauca": (7.0847, -70.7591),
    "chia": (4.8631, -74.0539),
    "zipaquira": (5.0221, -74.0048),
    "soacha": (4.5794, -74.2168),
    "envigado": (6.1759, -75.5917),
    "rionegro": (6.1551, -75.3737),
    "bello": (6.3373, -75.5579),
    "palmira": (3.5394, -76.3036),
    "san gil": (6.5551, -73.1335),
}


def _plano(texto: str) -> str:
    sin_tildes = unicodedata.normalize("NFD", texto).encode("ascii", "ignore").decode()
    return " ".join(sin_tildes.lower().split())


def _referencia(nombre: str, tabla: str, al_borrar: str, **opciones) -> sa.Column:
    opciones.setdefault("nullable", False)
    return sa.Column(nombre, sa.String(36), sa.ForeignKey(f"{tabla}.id", ondelete=al_borrar), **opciones)


def upgrade() -> None:
    ubicaciones = op.create_table(
        "ubicaciones_publicacion",
        _referencia("publicacion_id", "publicaciones", "CASCADE", primary_key=True),
        sa.Column("lat", sa.Float, nullable=False),
        sa.Column("lon", sa.Float, nullable=False),
        sa.Column("zona_lat", sa.Float, nullable=False),
        sa.Column("zona_lon", sa.Float, nullable=False),
        sa.Column("radio_m", sa.Integer, nullable=False),
        sa.Column("barrio", sa.String(80)),
        sa.Column("municipio", sa.String(80), nullable=False),
        sa.Column("departamento", sa.String(80)),
        sa.Column("aproximada", sa.Boolean, nullable=False),
        sa.Column("actualizada_en", _FECHA, nullable=False),
    )
    op.create_index("ix_ubicaciones_publicacion_zona", "ubicaciones_publicacion", ["zona_lat", "zona_lon"])
    op.create_table(
        "encuentros",
        sa.Column("id", sa.String(36), primary_key=True),
        _referencia("conversacion_id", "conversaciones", "CASCADE"),
        _referencia("oferta_id", "ofertas", "SET NULL", nullable=True),
        _referencia("autor_id", "usuarios", "CASCADE"),
        sa.Column("nombre", sa.String(120), nullable=False),
        sa.Column("lat", sa.Float, nullable=False),
        sa.Column("lon", sa.Float, nullable=False),
        sa.Column("cuando", _FECHA, nullable=False),
        sa.Column("estado", sa.String(12), nullable=False),
        sa.Column("creado_en", _FECHA, nullable=False),
    )
    op.create_index("ix_encuentros_conversacion_id", "encuentros", ["conversacion_id"])
    op.create_index("ix_encuentros_autor_id", "encuentros", ["autor_id"])
    _ubicar_las_anteriores(ubicaciones)


def _ubicar_las_anteriores(ubicaciones: sa.Table) -> None:
    publicaciones = sa.table("publicaciones", sa.column("id", sa.String), sa.column("ciudad", sa.String))
    ahora = sa.func.current_timestamp()
    for publicacion_id, ciudad in op.get_bind().execute(sa.select(publicaciones.c.id, publicaciones.c.ciudad)).all():
        if centro := CENTROS.get(_plano(ciudad or "")):
            op.execute(
                ubicaciones.insert().values(
                    publicacion_id=publicacion_id,
                    lat=centro[0],
                    lon=centro[1],
                    zona_lat=centro[0],
                    zona_lon=centro[1],
                    radio_m=2121,
                    municipio=ciudad,
                    aproximada=True,
                    actualizada_en=ahora,
                )
            )


def downgrade() -> None:
    op.drop_table("encuentros")
    op.drop_table("ubicaciones_publicacion")
