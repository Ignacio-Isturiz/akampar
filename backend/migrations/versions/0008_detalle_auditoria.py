"""Auditoría: guarda el nombre de lo que se elimina, para que el registro se siga entendiendo."""

import sqlalchemy as sa
from alembic import op

revision = "0008"
down_revision = "0007"


def upgrade() -> None:
    op.add_column("auditoria", sa.Column("detalle", sa.String(70)))


def downgrade() -> None:
    with op.batch_alter_table("auditoria") as tabla:
        tabla.drop_column("detalle")
