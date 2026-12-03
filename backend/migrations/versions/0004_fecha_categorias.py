"""Fecha de creación de las categorías, que el panel muestra en la ficha."""

from datetime import UTC, datetime

import sqlalchemy as sa
from alembic import op

revision = "0004"
down_revision = "0003"


def upgrade() -> None:
    op.add_column("categorias", sa.Column("creada_en", sa.DateTime(timezone=True), nullable=True))
    # No se guardaba antes: las existentes toman el momento en que se añade el dato.
    tabla = sa.table("categorias", sa.column("creada_en", sa.DateTime(timezone=True)))
    op.execute(tabla.update().values(creada_en=datetime.now(UTC)))


def downgrade() -> None:
    op.drop_column("categorias", "creada_en")
