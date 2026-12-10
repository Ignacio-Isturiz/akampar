"""Reseñas entre comprador y vendedor, fecha de cada venta confirmada y reportes de reseñas."""

import sqlalchemy as sa
from alembic import op

revision = "0016"
down_revision = "0015"

UNO_DE_TRES = (
    "(CASE WHEN publicacion_id IS NULL THEN 0 ELSE 1 END)"
    " + (CASE WHEN reportado_id IS NULL THEN 0 ELSE 1 END)"
    " + (CASE WHEN resena_id IS NULL THEN 0 ELSE 1 END) = 1"
)


def upgrade() -> None:
    op.add_column("ofertas", sa.Column("completada_en", sa.DateTime(timezone=True)))
    # Las ventas ya confirmadas no guardaron la fecha: el fin del acuerdo es la más cercana.
    op.execute("UPDATE ofertas SET completada_en = vence_en WHERE estado = 'completada'")
    op.create_table(
        "resenas",
        sa.Column("id", sa.String(36), primary_key=True),
        sa.Column("oferta_id", sa.String(36), sa.ForeignKey("ofertas.id", ondelete="CASCADE"), nullable=False),
        sa.Column("autor_id", sa.String(36), sa.ForeignKey("usuarios.id", ondelete="CASCADE"), nullable=False),
        sa.Column("calificado_id", sa.String(36), sa.ForeignKey("usuarios.id", ondelete="CASCADE"), nullable=False),
        sa.Column("medios", sa.Integer(), nullable=False),
        sa.Column("texto", sa.String(300)),
        sa.Column("creada_en", sa.DateTime(timezone=True), nullable=False),
        sa.Column("oculta_en", sa.DateTime(timezone=True)),
        sa.UniqueConstraint("oferta_id", "autor_id", name="uq_resenas_oferta_autor"),
        sa.CheckConstraint("medios BETWEEN 0 AND 10", name="ck_resenas_medios"),
    )
    op.create_index("ix_resenas_autor_id", "resenas", ["autor_id"])
    op.create_index("ix_resenas_calificado_id", "resenas", ["calificado_id"])
    with op.batch_alter_table("reportes") as tabla:
        tabla.drop_constraint("ck_reportes_objeto", type_="check")
        tabla.add_column(sa.Column("resena_id", sa.String(36)))
        tabla.create_foreign_key("fk_reportes_resena", "resenas", ["resena_id"], ["id"], ondelete="CASCADE")
        tabla.create_unique_constraint("uq_reportes_resena_usuario", ["resena_id", "usuario_id"])
        tabla.create_check_constraint("ck_reportes_objeto", UNO_DE_TRES)
    op.create_index("ix_reportes_resena_id", "reportes", ["resena_id"])


def downgrade() -> None:
    op.execute("DELETE FROM reportes WHERE resena_id IS NOT NULL")
    op.drop_index("ix_reportes_resena_id", "reportes")
    with op.batch_alter_table("reportes") as tabla:
        tabla.drop_constraint("ck_reportes_objeto", type_="check")
        tabla.drop_constraint("uq_reportes_resena_usuario", type_="unique")
        tabla.drop_constraint("fk_reportes_resena", type_="foreignkey")
        tabla.drop_column("resena_id")
        tabla.create_check_constraint("ck_reportes_objeto", "(publicacion_id IS NULL) <> (reportado_id IS NULL)")
    op.drop_table("resenas")
    with op.batch_alter_table("ofertas") as tabla:
        tabla.drop_column("completada_en")
