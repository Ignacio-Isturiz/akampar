"""Foto de perfil: la clave del archivo en el almacenamiento, visible junto al vendedor."""

import sqlalchemy as sa
from alembic import op

revision = "0009"
down_revision = "0008"


def upgrade() -> None:
    op.add_column("usuarios", sa.Column("foto", sa.String(200)))


def downgrade() -> None:
    with op.batch_alter_table("usuarios") as tabla:
        tabla.drop_column("foto")
