"""Revisión previa de publicaciones, notificaciones y suscripciones push.

Lo que ya estaba publicado queda aprobado y sigue como estaba.
"""

import sqlalchemy as sa
from alembic import op

revision = "0012"
down_revision = "0011"

_FECHA = sa.DateTime(timezone=True)


def upgrade() -> None:
    op.add_column("publicaciones", sa.Column("enviada_revision_en", _FECHA))
    op.add_column("publicaciones", sa.Column("aprobada_en", _FECHA))
    pausar = sa.Column("pausar_al_aprobar", sa.Boolean(), nullable=False, server_default=sa.false())
    op.add_column("publicaciones", pausar)
    op.execute("UPDATE publicaciones SET aprobada_en = creada_en")
    op.create_table(
        "notificaciones",
        sa.Column("id", sa.String(36), primary_key=True),
        sa.Column("usuario_id", sa.String(36), sa.ForeignKey("usuarios.id", ondelete="CASCADE"), nullable=False),
        sa.Column("tipo", sa.String(20), nullable=False),
        sa.Column("titulo", sa.String(100), nullable=False),
        sa.Column("texto", sa.String(500), nullable=False),
        sa.Column("destino", sa.String(200), nullable=False),
        sa.Column("creada_en", _FECHA, nullable=False),
        sa.Column("leida_en", _FECHA),
    )
    op.create_index("ix_notificaciones_usuario_creada", "notificaciones", ["usuario_id", "creada_en"])
    op.create_table(
        "suscripciones_push",
        sa.Column("id", sa.String(36), primary_key=True),
        sa.Column("usuario_id", sa.String(36), sa.ForeignKey("usuarios.id", ondelete="CASCADE"), nullable=False),
        sa.Column("sesion_id", sa.String(36), sa.ForeignKey("sesiones.id", ondelete="CASCADE"), nullable=False),
        sa.Column("endpoint", sa.String(1000), nullable=False, unique=True),
        sa.Column("p256dh", sa.String(200), nullable=False),
        sa.Column("auth", sa.String(100), nullable=False),
        sa.Column("creada_en", _FECHA, nullable=False),
    )
    op.create_index("ix_suscripciones_push_usuario_id", "suscripciones_push", ["usuario_id"])
    op.create_index("ix_suscripciones_push_sesion_id", "suscripciones_push", ["sesion_id"])


def downgrade() -> None:
    op.drop_table("suscripciones_push")
    op.drop_table("notificaciones")
    # Sin la revisión no existen estas situaciones: quedan ocultas para que nada sin aprobar se publique.
    op.execute("UPDATE publicaciones SET situacion = 'oculta' WHERE situacion IN ('revision', 'rechazada')")
    with op.batch_alter_table("publicaciones") as tabla:
        tabla.drop_column("pausar_al_aprobar")
        tabla.drop_column("aprobada_en")
        tabla.drop_column("enviada_revision_en")
