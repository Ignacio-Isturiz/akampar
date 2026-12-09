"""Reportes de usuarios y motivo al ocultar una publicación.

Un reporte apunta a una publicación o a una persona (nunca a los dos). El motivo de ocultación lo
escribe el panel y se le muestra al vendedor.
"""

import sqlalchemy as sa
from alembic import op

revision = "0011"
down_revision = "0010"


def upgrade() -> None:
    op.add_column("publicaciones", sa.Column("motivo_ocultacion", sa.String(300)))
    with op.batch_alter_table("reportes") as tabla:
        tabla.alter_column("publicacion_id", existing_type=sa.String(36), nullable=True)
        tabla.add_column(sa.Column("reportado_id", sa.String(36)))
        tabla.create_foreign_key("fk_reportes_reportado", "usuarios", ["reportado_id"], ["id"], ondelete="CASCADE")
        tabla.create_unique_constraint("uq_reportes_reportado_usuario", ["reportado_id", "usuario_id"])
        tabla.create_check_constraint("ck_reportes_objeto", "(publicacion_id IS NULL) <> (reportado_id IS NULL)")
    op.create_index("ix_reportes_reportado_id", "reportes", ["reportado_id"])


def downgrade() -> None:
    op.execute("DELETE FROM reportes WHERE reportado_id IS NOT NULL")
    op.drop_index("ix_reportes_reportado_id", "reportes")
    with op.batch_alter_table("reportes") as tabla:
        tabla.drop_constraint("ck_reportes_objeto", type_="check")
        tabla.drop_constraint("uq_reportes_reportado_usuario", type_="unique")
        tabla.drop_constraint("fk_reportes_reportado", type_="foreignkey")
        tabla.drop_column("reportado_id")
        tabla.alter_column("publicacion_id", existing_type=sa.String(36), nullable=False)
    with op.batch_alter_table("publicaciones") as tabla:
        tabla.drop_column("motivo_ocultacion")
