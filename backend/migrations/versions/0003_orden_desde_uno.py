"""El orden del catálogo pasa a ser una posición desde 1, sin repetidos entre hermanos."""

from collections import Counter

import sqlalchemy as sa
from alembic import op

revision = "0003"
down_revision = "0002"


def _renumerar(nombre: str, grupo: str) -> None:
    tabla = sa.table(nombre, *(sa.column(c) for c in ("id", grupo, "nombre", "orden")))
    conexion = op.get_bind()
    # Mismo criterio con el que ya se mostraban: los empates quedan en orden alfabético.
    consulta = sa.select(tabla.c.id, tabla.c[grupo]).order_by(tabla.c.orden, tabla.c.nombre)
    usados: Counter = Counter()
    for fila_id, padre in conexion.execute(consulta).all():
        usados[padre] += 1
        conexion.execute(tabla.update().where(tabla.c.id == fila_id).values(orden=usados[padre]))


def upgrade() -> None:
    _renumerar("categorias", "padre_id")
    _renumerar("atributos", "categoria_id")


def downgrade() -> None:
    """Las posiciones desde 1 también son válidas en la versión anterior."""
