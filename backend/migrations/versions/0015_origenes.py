"""Respuestas anónimas a «¿Dónde escuchaste de Akampar?»."""

import sqlalchemy as sa
from alembic import op

revision = "0015"
down_revision = "0014"


def upgrade() -> None:
    op.create_table(
        "origenes",
        sa.Column("id", sa.String(36), primary_key=True),
        sa.Column("canal", sa.String(12), nullable=False),
        sa.Column("plataforma", sa.String(8), nullable=False),
        sa.Column("creado_en", sa.DateTime(timezone=True), nullable=False),
    )
    op.create_index("ix_origenes_canal", "origenes", ["canal"])


def downgrade() -> None:
    op.drop_table("origenes")
