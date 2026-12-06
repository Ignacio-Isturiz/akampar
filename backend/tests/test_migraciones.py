"""Las migraciones crean las mismas tablas y columnas que los modelos y cargan el catálogo."""

from alembic import command
from alembic.autogenerate import compare_metadata
from alembic.config import Config
from alembic.migration import MigrationContext
from sqlalchemy import create_engine
from sqlalchemy.orm import Session

from app.catalogo import servicio
from app.core.database import Base

ESTRUCTURA = ("add_table", "remove_table", "add_column", "remove_column")


def test_migrar_y_cargar_el_catalogo(tmp_path, monkeypatch):
    url = f"sqlite:///{(tmp_path / 'migrada.db').as_posix()}"
    monkeypatch.setenv("DATABASE_URL", url)
    configuracion = Config("alembic.ini")
    command.upgrade(configuracion, "head")
    motor = create_engine(url)
    with motor.connect() as conexion:
        diferencias = compare_metadata(MigrationContext.configure(conexion), Base.metadata)
    assert [d for d in diferencias if isinstance(d, tuple) and d[0] in ESTRUCTURA] == []
    with Session(motor) as db:
        arbol = servicio.arbol(db, solo_activos=True)
    assert [c.slug for c in arbol] == [
        "futbol", "tiro-deportivo", "ciclismo", "running", "gimnasio", "acuaticos",
        "montana-y-camping", "raqueta", "patinaje", "combate", "invierno",
    ]  # fmt: skip
    assert all(c.subcategorias and c.atributos[0].nombre == "Marca" for c in arbol)
    nombres = {c.slug: [s.nombre for s in c.subcategorias] for c in arbol}
    assert nombres["ciclismo"][:2] == ["Bicicletas", "Cascos y protección"]
    assert "Kayaks" in nombres["acuaticos"]
    # Las categorías de la primera carga que ya no son principales quedan ocultas, no borradas.
    with Session(motor) as db:
        ocultas = servicio.arbol(db, solo_activos=False)
    assert {c.slug for c in ocultas if not c.activa} == {"camping", "pesca", "senderismo", "escalada"}
    for hermanos in (arbol, *(c.subcategorias for c in arbol), *(c.atributos for c in arbol)):
        assert [h.orden for h in hermanos] == list(range(1, len(hermanos) + 1))
    motor.dispose()
